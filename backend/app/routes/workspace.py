import json

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import Connection, delete, select, update

from app.database import log, now, one, uid
from app.database.schema import (
    cameras,
    notifications,
    permissions,
    resets,
    revisions,
    roles,
    rooms,
    sessions,
    settings,
    sites,
    users,
    zones,
)
from app.schemas import Account, Camera, Policy, Zone
from app.schemas.responses import AuditPage, Channel, Entry, Health, HistoryPage, Profile, Snapshot
from app.services import read
from app.services.access import audit_access, connection, manage, operate, review

router = APIRouter(prefix="/api", tags=["Workspace"])
DB = Depends(connection)


@router.get("/dashboard/overview", response_model=Snapshot, response_model_exclude_none=True)
def dashboard(request: Request, db: Connection = DB, user=Depends(review), paged: bool = False):
    return read.overview(db, user, request.app.state.runtime, paged=paged)


@router.get("/dashboard/history", response_model=HistoryPage, response_model_exclude_none=True)
def history_page(
    db: Connection = DB,
    user=Depends(review),
    limit: int = Query(100, ge=1, le=200),
    before: int | None = Query(None, ge=0, le=2**63 - 1),
    after_id: str | None = Query(None, min_length=1, max_length=80),
):
    if (before is None) != (after_id is None):
        raise HTTPException(422, "Supply both cursor fields")
    return read.history_page(db, user, limit, before, after_id)


@router.get("/audit-logs/page", response_model=AuditPage, response_model_exclude_none=True)
def audit_page(
    db: Connection = DB,
    user=Depends(audit_access),
    limit: int = Query(50, ge=1, le=200),
    before: int | None = Query(None, gt=0, le=2**31 - 1),
    q: str = Query("", max_length=200),
    site: str | None = Query(None, max_length=120),
    evidence_id: str | None = Query(None, min_length=1, max_length=80),
):
    return read.audit_page(db, user, limit, before, q, site, evidence_id)


@router.get("/system/health", response_model=Health, response_model_exclude_none=True)
def status(request: Request, db: Connection = DB, user=Depends(review)):
    return read.health(db, request.app.state.runtime, user)


@router.get("/audit-logs", response_model=list[Entry], response_model_exclude_none=True)
def logs(db: Connection = DB, user=Depends(audit_access)):
    return read.audit_rows(db, user)


@router.get("/notifications")
def alerts(db: Connection = DB, user=Depends(review)):
    stmt = read.scoped(select(notifications), user, notifications.c.site)
    return [
        dict(r) for r in db.execute(stmt.order_by(notifications.c.seq.desc()).limit(100)).mappings()
    ]


@router.get("/settings")
def policy(db: Connection = DB, user=Depends(manage)):
    return one(db, settings, "policy")["value"]


@router.patch("/settings")
def save_policy(body: Policy, db: Connection = DB, user=Depends(manage)):
    db.execute(update(settings).where(settings.c.id == "policy").values(value=body.model_dump()))
    log(
        db,
        user["name"],
        f"Policy changed · {body.retentionDays} days retention · {body.escalateMinutes} min escalation",
    )
    return body


@router.get("/roles")
def matrix(db: Connection = DB, user=Depends(review)):
    return {
        role: list(db.scalars(select(permissions.c.action).where(permissions.c.role == role)))
        for role in db.scalars(select(roles.c.id))
    }


@router.get("/users", response_model=list[Profile], response_model_exclude_none=True)
def accounts(db: Connection = DB, user=Depends(manage)):
    return read.accounts(db, user)


def check_account(db, body):
    if body.site:
        one(db, sites, body.site)
        if body.role == "Administrator":
            raise HTTPException(422)


@router.post("/users", status_code=201)
def create_account(body: Account, db: Connection = DB, user=Depends(manage)):
    check_account(db, body)
    identity = uid("U")
    db.execute(users.insert().values(**body.model_dump(), id=identity))
    log(db, user["name"], "Account created · " + identity, body.site)
    return {"id": identity}


@router.patch("/users/{identity}", status_code=204)
def edit_account(identity: str, body: Account, db: Connection = DB, user=Depends(manage)):
    if identity == user["id"]:
        raise HTTPException(403)
    current = one(db, users, identity)
    check_account(db, body)
    changes = body.model_dump()
    if current["email"] != body.email:
        changes["password"] = None
    db.execute(update(users).where(users.c.id == identity).values(**changes))
    for table in (sessions, resets):
        db.execute(delete(table).where(table.c.user_id == identity))
    log(
        db,
        user["name"],
        f"Account updated · {identity} · {body.role} · enabled={body.enabled}",
        body.site,
    )


@router.get("/cameras", response_model=list[Channel], response_model_exclude_none=True)
def list_cameras(request: Request, db: Connection = DB, user=Depends(review)):
    return read.camera_rows(db, user, request.app.state.runtime)


@router.get("/sources")
def sources(request: Request, user=Depends(manage)):
    return [{"id": name, "kind": v["kind"]} for name, v in request.app.state.cfg.sources.items()]


def save_camera(db, request, body, user, identity=None):
    if (
        body.site == "All sites"
        or (body.source and body.source not in request.app.state.cfg.sources)
        or (body.enabled and (not body.source or body.state == "Maintenance"))
    ):
        raise HTTPException(422)
    if identity:
        old = read.camera(db, user, identity)
        if (
            old["site"] != body.site
            or old["area"] != body.area
            or (old["source"] and old["source"] != body.source)
        ):
            raise HTTPException(409, "Register moved equipment separately")
    if not db.scalar(select(sites.c.id).where(sites.c.id == body.site)):
        db.execute(sites.insert().values(id=body.site))
    room = db.scalar(select(rooms.c.id).where(rooms.c.site == body.site, rooms.c.name == body.area))
    if not room:
        room = uid("SR")
        db.execute(rooms.insert().values(id=room, site=body.site, name=body.area))
    values = dict(
        name=body.name,
        room=room,
        source=body.source,
        enabled=body.enabled,
        maintenance=body.state == "Maintenance",
        location=body.location,
    )
    if identity:
        db.execute(update(cameras).where(cameras.c.id == identity).values(**values))
    else:
        identity = uid("CAM")
        db.execute(cameras.insert().values(id=identity, **values))
    log(db, user["name"], f"Camera {identity} · enabled={body.enabled}", body.site)
    return {"id": identity}


@router.post("/cameras", status_code=201)
def create_camera(body: Camera, request: Request, db: Connection = DB, user=Depends(manage)):
    return save_camera(db, request, body, user)


@router.patch("/cameras/{identity}")
def edit_camera(
    identity: str, body: Camera, request: Request, db: Connection = DB, user=Depends(manage)
):
    return save_camera(db, request, body, user, identity)


@router.post("/cameras/{identity}/test")
def test_camera(identity: str, request: Request, db: Connection = DB, user=Depends(manage)):
    return {
        "online": request.app.state.runtime.status(read.camera(db, user, identity))["state"]
        == "Online"
    }


@router.get(
    "/cameras/{identity}/frame",
    responses={200: {"content": {"image/jpeg": {}}}},
    response_class=Response,
)
def frame(
    identity: str,
    request: Request,
    preview: bool = False,
    db: Connection = DB,
    user=Depends(operate),
):
    item = read.camera(db, user, identity)
    packet = request.app.state.runtime.frame(item, preview)
    if not packet:
        raise HTTPException(503)
    content, info = packet
    return Response(
        content,
        media_type="image/jpeg",
        headers={"X-Frame": json.dumps(info, separators=(",", ":"))},
    )


@router.get("/zones", response_model=list[Zone], response_model_exclude_none=True)
def list_zones(db: Connection = DB, user=Depends(review)):
    ids = db.execute(read.scoped(read.camera_query, user, rooms.c.site)).scalars().all()
    return read.zone_rows(db, ids)


def record_zone(db, user, body, identity=None):
    item = read.camera(db, user, body.camera)
    if identity:
        if identity != body.id:
            raise HTTPException(422)
        current = one(db, zones, identity)
        version = current["current"] + 1
        if (
            current["camera"] != body.camera
            or current["deleted"]
            or (body.revision is not None and body.revision != current["current"])
        ):
            raise HTTPException(409)
        if (
            db.execute(
                update(zones)
                .where(
                    zones.c.id == identity,
                    zones.c.current == current["current"],
                    zones.c.deleted.is_(False),
                )
                .values(current=version)
            ).rowcount
            != 1
        ):
            raise HTTPException(409)
    else:
        version = 1
        db.execute(
            zones.insert().values(id=body.id, camera=body.camera, current=version, deleted=False)
        )
    config = body.model_dump(mode="json", exclude={"id", "camera", "revision"})
    db.execute(
        revisions.insert().values(
            id=uid("REV"),
            zone=body.id,
            revision=version,
            time=now(),
            author=user["id"],
            config=config,
        )
    )
    log(db, user["name"], f"Zone {body.id} · revision {version}", item["site"])
    return {"id": body.id, "revision": version}


@router.post("/zones", status_code=201)
def create_zone(body: Zone, db: Connection = DB, user=Depends(operate)):
    return record_zone(db, user, body)


@router.patch("/zones/{identity}")
def edit_zone(identity: str, body: Zone, db: Connection = DB, user=Depends(operate)):
    return record_zone(db, user, body, identity)


@router.get("/zones/{identity}/revisions")
def zone_history(identity: str, db: Connection = DB, user=Depends(review)):
    read.camera(db, user, one(db, zones, identity)["camera"])
    return [
        dict(r)
        for r in db.execute(
            select(revisions).where(revisions.c.zone == identity).order_by(revisions.c.revision)
        ).mappings()
    ]


@router.delete("/zones/{identity}", status_code=204)
def remove_zone(identity: str, db: Connection = DB, user=Depends(operate)):
    item = read.camera(db, user, one(db, zones, identity)["camera"])
    db.execute(update(zones).where(zones.c.id == identity).values(deleted=True))
    log(db, user["name"], "Zone archived · " + identity, item["site"])
