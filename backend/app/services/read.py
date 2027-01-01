from collections import defaultdict
from itertools import batched

from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select

from app.database import now
from app.database.schema import (
    audit,
    cameras,
    events,
    evidence,
    history,
    incidents,
    revisions,
    rooms,
    samples,
    sync,
    users,
    zones,
)
from app.services.access import authorize, profile


def scoped(stmt, user, column):
    return stmt.where(column == user["site"]) if user["site"] else stmt


camera_query = select(cameras, rooms.c.site, rooms.c.name.label("area")).join(rooms)


def camera(db, user, identity):
    row = db.execute(camera_query.where(cameras.c.id == identity)).mappings().first()
    if not row:
        raise HTTPException(404)
    authorize(user, row["site"])
    return dict(row)


def camera_rows(db, user, runtime):
    result = []
    for r in db.execute(scoped(camera_query, user, rooms.c.site).order_by(cameras.c.id)).mappings():
        row = dict(r)
        if "manage" not in user["actions"]:
            row.pop("source")
        if r["enabled"] and "operate" in user["actions"]:
            row.update(stream=f"/api/cameras/{r['id']}/frame", transport="frames")
        result.append({**row, **runtime.status(r)})
    return result


zone_query = (
    select(
        zones.c.id,
        zones.c.camera,
        revisions.c.config,
        revisions.c.revision,
        revisions.c.id.label("revision_id"),
    )
    .join(revisions)
    .where(zones.c.current == revisions.c.revision, zones.c.deleted.is_(False))
)


def zone_rows(db, ids):
    return [
        {**r["config"], "id": r["id"], "camera": r["camera"], "revision": r["revision"]}
        for r in db.execute(zone_query.where(zones.c.camera.in_(ids))).mappings()
    ]


incident_query = select(
    incidents,
    events.c.time,
    events.c.classification,
    events.c.score,
    events.c.track,
    events.c.test,
    events.c.camera_name.label("cameraName"),
    revisions.c.config,
    revisions.c.revision,
    zones.c.camera,
    zones.c.id.label("zoneId"),
    rooms.c.site,
).select_from(incidents.join(events).join(revisions).join(zones).join(cameras).join(rooms))


def incident(db, user, identity):
    row = db.execute(incident_query.where(incidents.c.id == identity)).mappings().first()
    if not row:
        raise HTTPException(404)
    authorize(user, row["site"])
    return dict(row)


def incident_rows(db, user, stmt=incident_query):
    rows = [dict(r) for r in db.execute(scoped(stmt, user, rooms.c.site)).mappings()]
    entries = defaultdict(list)
    for batch in batched(rows, 500):
        for h in db.execute(
            select(history)
            .where(history.c.incident.in_([i["id"] for i in batch]))
            .order_by(history.c.seq)
        ).mappings():
            entries[h["incident"]].append(dict(h))
    for row in rows:
        row["history"] = entries[row["id"]]
        row["zone"] = row["config"]["name"]
    return rows


def accounts(db, user):
    stmt = select(users)
    if "manage" not in user["actions"]:
        stmt = stmt.where(users.c.enabled.is_(True), users.c.role != "Auditor")
        if user["site"]:
            stmt = stmt.where((users.c.site == user["site"]) | users.c.site.is_(None))
    return [
        {**profile(u), "email": u["email"] if "manage" in user["actions"] else ""}
        for u in db.execute(stmt).mappings()
    ]


def evidence_rows(db, user, incident_ids=None):
    stmt = select(
        evidence.c.id,
        evidence.c.incident,
        evidence.c.type,
        evidence.c.time,
        evidence.c.integrity,
        zones.c.camera,
    ).select_from(
        evidence.join(incidents).join(events).join(revisions).join(zones).join(cameras).join(rooms)
    )
    if incident_ids is not None:
        stmt = stmt.where(evidence.c.incident.in_(incident_ids))
    stmt = scoped(stmt, user, rooms.c.site).order_by(evidence.c.time.desc(), evidence.c.id)
    return [dict(r) for r in db.execute(stmt).mappings()]


def history_page(db, user, limit, before, after_id):
    stmt = incident_query.order_by(events.c.time.desc(), incidents.c.id)
    if before is not None:
        stmt = stmt.where(
            or_(
                events.c.time < before,
                and_(events.c.time == before, incidents.c.id > after_id),
            )
        )
    rows = incident_rows(db, user, stmt.limit(limit + 1))
    page = rows[:limit]
    return dict(
        incidents=page,
        evidence=evidence_rows(db, user, [row["id"] for row in page]) if page else [],
        more=len(rows) > limit,
    )


def audit_page(db, user, limit, before, query, site, evidence_id):
    stmt = scoped(select(audit), user, audit.c.site)
    if before is not None:
        stmt = stmt.where(audit.c.seq < before)
    if site:
        stmt = stmt.where((audit.c.site == site) | audit.c.site.is_(None))
    if query:
        stmt = stmt.where((audit.c.actor + audit.c.text).icontains(query, autoescape=True))
    if evidence_id:
        stmt = stmt.where(audit.c.text.endswith(" " + evidence_id, autoescape=True))
    rows = db.execute(stmt.order_by(audit.c.seq.desc()).limit(limit + 1)).mappings().all()
    return dict(entries=rows[:limit], before=rows[limit - 1]["seq"] if len(rows) > limit else None)


def audit_rows(db, user):
    return (
        [
            dict(r)
            for r in db.execute(
                scoped(select(audit), user, audit.c.site).order_by(audit.c.seq.desc()).limit(1000)
            ).mappings()
        ]
        if "audit" in user["actions"]
        else []
    )


def health(db, runtime, user):
    source = events.join(revisions).join(zones).join(cameras).join(rooms)
    last_event = select(func.max(events.c.time)).select_from(source)
    last_sync = select(func.max(sync.c.time)).select_from(source.join(sync))
    return {
        **runtime.health(),
        "database": True,
        "backend": True,
        "lastEvent": db.scalar(scoped(last_event, user, rooms.c.site)),
        "lastSync": db.scalar(scoped(last_sync, user, rooms.c.site)),
    }


def overview(db, user, runtime, paged=False):
    sources = camera_rows(db, user, runtime)
    ids = [r["id"] for r in sources]
    observations = (
        select(samples)
        .where(samples.c.camera.in_(ids))
        .order_by(samples.c.time.desc())
        .limit(20000)
    )
    # All changes to incidents and media metadata append a site audit entry in the
    # same transaction. Count also detects commits that arrive out of sequence.
    version = None
    if paged:
        count = db.scalar(scoped(select(func.count()).select_from(audit), user, audit.c.site))
        version = f"{user['id']}:{user['site']}:{count}"
    return dict(
        historyVersion=version,
        cameras=sources,
        zones=zone_rows(db, ids),
        incidents=[]
        if paged
        else incident_rows(db, user, incident_query.order_by(events.c.time.desc(), incidents.c.id)),
        users=accounts(db, user),
        audit=[] if paged else audit_rows(db, user),
        evidence=[] if paged else evidence_rows(db, user),
        availability=[dict(r) for r in db.execute(observations).mappings()],
        sync=now(),
        health=health(db, runtime, user),
    )
