import hashlib

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import Connection, select, update

from app.database import log, now, one
from app.database.schema import events, evidence, history, incidents, media, rooms, users, zones
from app.schemas import Severity, Status, Update
from app.schemas.responses import Evidence, Incident
from app.services import read
from app.services.access import authorize, connection, operate, review

router = APIRouter(prefix="/api", tags=["Investigation"])
DB = Depends(connection)


@router.get("/incidents", response_model=list[Incident], response_model_exclude_none=True)
def listing(
    db: Connection = DB,
    user=Depends(review),
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    status: Status | None = None,
    site: str | None = None,
    camera: str | None = None,
    severity: Severity | None = None,
    oldest: bool = False,
):
    stmt = read.incident_query
    for col, v in [
        (incidents.c.status, status),
        (incidents.c.severity, severity),
        (zones.c.camera, camera),
        (rooms.c.site, site),
    ]:
        if v:
            stmt = stmt.where(col == v)
    return read.incident_rows(
        db,
        user,
        stmt.order_by(events.c.time if oldest else events.c.time.desc(), incidents.c.id)
        .offset(offset)
        .limit(limit),
    )


@router.get("/incidents/{identity}", response_model=Incident, response_model_exclude_none=True)
def show(identity: str, db: Connection = DB, user=Depends(review)):
    read.incident(db, user, identity)
    return read.incident_rows(db, user, read.incident_query.where(incidents.c.id == identity))[0]


@router.patch("/incidents/{identity}", status_code=204)
def change(identity: str, body: Update, db: Connection = DB, user=Depends(operate)):
    row = read.incident(db, user, identity)
    current = row["status"]
    if current in ("Resolved", "False Positive") or row["version"] != body.version:
        raise HTTPException(409)
    status = body.status
    assignee = (body.assignee or None) if "assignee" in body.model_fields_set else row["assignee"]
    text = body.note.strip()
    kind = "Note"
    t = now()
    changes: dict = dict(version=body.version + 1)
    if status != current:
        allowed = {
            "New": ["Acknowledged", "Investigating"],
            "Acknowledged": ["Investigating", "Resolved", "False Positive"],
            "Investigating": ["Resolved", "False Positive"],
        }
        if status not in allowed[current] or assignee != row["assignee"]:
            raise HTTPException(422)
        kind = "Status"
        text = status + (" · " + text if text and text != status else "")
        changes.update(
            status=status,
            ack=row["ack"] or t,
            resolved=t if status in ("Resolved", "False Positive") else None,
        )
    elif assignee != row["assignee"]:
        kind = "Assignment"
        text = "Unassigned"
        if assignee:
            person = one(db, users, assignee)
            if not person["enabled"] or person["role"] == "Auditor":
                raise HTTPException(422)
            authorize(person, row["site"])
            text = "Assigned to " + person["name"] + " · " + assignee
        changes["assignee"] = assignee
    elif not text:
        raise HTTPException(422)
    result = db.execute(
        update(incidents)
        .where(incidents.c.id == identity, incidents.c.version == body.version)
        .values(**changes)
    )
    if result.rowcount != 1:
        raise HTTPException(409)
    db.execute(
        history.insert().values(
            incident=identity,
            author=user["id"],
            actor=user["name"],
            text=text,
            kind=kind,
            time=t,
            assignee=assignee,
        )
    )
    log(
        db,
        user["name"],
        identity + " · " + ("Investigation note added" if kind == "Note" else text[:240]),
        row["site"],
    )


@router.get("/evidence", response_model=list[Evidence], response_model_exclude_none=True)
def files(db: Connection = DB, user=Depends(review)):
    return read.evidence_rows(db, user)


@router.get(
    "/evidence/{identity}/content",
    response_class=Response,
    responses={200: {"content": {"image/webp": {}, "video/webm": {}}}},
)
def content(identity: str, download: bool = False, db: Connection = DB, user=Depends(review)):
    if download and "download" not in user["actions"]:
        raise HTTPException(403)
    item = one(db, evidence, identity)
    i = read.incident(db, user, item["incident"])
    blob = db.scalar(select(media.c.content).where(media.c.id == identity))
    state = (
        "Unavailable"
        if not blob
        else "Verified"
        if hashlib.sha256(blob).hexdigest() == item["digest"]
        else "Verification failed"
    )
    db.execute(update(evidence).where(evidence.c.id == identity).values(integrity=state))
    if state != "Verified":
        log(db, user["name"], state + " · " + identity, i["site"])
        db.commit()
        raise HTTPException(410 if not blob else 409)
    log(db, user["name"], ("Downloaded " if download else "Previewed ") + identity, i["site"])
    mime = "image/webp" if item["type"] == "Image" else "video/webm"
    return Response(
        blob,
        media_type=mime,
        headers={
            "X-Integrity": state,
            "Content-Disposition": "attachment" if download else "inline",
        },
    )
