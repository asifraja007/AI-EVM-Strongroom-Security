from collections import defaultdict

from fastapi import HTTPException
from sqlalchemy import func, select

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
    if rows:
        for h in db.execute(
            select(history)
            .where(history.c.incident.in_([i["id"] for i in rows]))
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


def evidence_rows(db, user):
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
    return [
        dict(r)
        for r in db.execute(
            scoped(stmt, user, rooms.c.site).order_by(evidence.c.time.desc())
        ).mappings()
    ]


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


def health(db, runtime):
    return {
        **runtime.health(),
        "database": True,
        "backend": True,
        "lastEvent": db.scalar(select(func.max(events.c.time))),
        "lastSync": db.scalar(select(func.max(sync.c.time))),
    }


def overview(db, user, runtime):
    sources = camera_rows(db, user, runtime)
    ids = [r["id"] for r in sources]
    observations = (
        select(samples)
        .where(samples.c.camera.in_(ids))
        .order_by(samples.c.time.desc())
        .limit(20000)
    )
    return dict(
        cameras=sources,
        zones=zone_rows(db, ids),
        incidents=incident_rows(db, user, incident_query.order_by(events.c.time.desc())),
        users=accounts(db, user),
        audit=audit_rows(db, user),
        evidence=evidence_rows(db, user),
        availability=[dict(r) for r in db.execute(observations).mappings()],
        sync=now(),
        health=health(db, runtime),
    )
