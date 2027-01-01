"""Durable local inbox and idempotent materialization of incident transactions."""

import hashlib
import json
import sqlite3
from contextlib import closing

from sqlalchemy import delete, select, update

from app.database import log, now, one, uid
from app.database.schema import (
    cameras,
    events,
    evidence,
    history,
    incidents,
    media,
    notifications,
    revisions,
    rooms,
    settings,
    sync,
    zones,
)


class Inbox:
    def __init__(self, path):
        self.path = path
        with closing(sqlite3.connect(path)) as db:
            db.execute(
                "CREATE TABLE IF NOT EXISTS inbox (id TEXT PRIMARY KEY, payload TEXT NOT NULL, snapshot BLOB)"
            )

    def push(self, event, snapshot):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute(
                "INSERT OR IGNORE INTO inbox VALUES(?,?,?)",
                (event["id"], json.dumps(event), snapshot),
            )

    def size(self):
        with closing(sqlite3.connect(self.path)) as db:
            return db.execute("SELECT count(*) FROM inbox").fetchone()[0]

    def flush(self, engine):
        with closing(sqlite3.connect(self.path)) as db:
            batch = db.execute(
                "SELECT payload,snapshot FROM inbox ORDER BY rowid LIMIT 8"
            ).fetchall()
            for payload, snapshot in batch:
                item = json.loads(payload)
                with engine.begin() as conn:
                    record(conn, item, snapshot)
                # A crash between these commits is safe. Event IDs survive re-delivery.
                with db:
                    db.execute("DELETE FROM inbox WHERE id=?", (item["id"],))


def store_media(db, identity, incident, time, kind, content):
    db.execute(
        evidence.insert().values(
            id=identity,
            incident=incident,
            time=time,
            type=kind,
            integrity="Verification pending" if content else "Unavailable",
            digest=hashlib.sha256(content).hexdigest() if content else None,
        )
    )
    if content:
        db.execute(media.insert().values(id=identity, content=content))


def record(db, event, snapshot):
    if "parent" in event:
        if not db.scalar(select(evidence.c.id).where(evidence.c.id == event["id"])):
            parent = db.execute(
                select(incidents.c.id, events.c.time, rooms.c.site)
                .select_from(
                    incidents.join(events).join(revisions).join(zones).join(cameras).join(rooms)
                )
                .where(events.c.id == event["parent"])
            ).one()
            store_media(db, event["id"], parent.id, parent.time, "Video", snapshot)
            log(
                db,
                "Capture",
                "Video " + ("saved " if snapshot else "unavailable ") + event["id"],
                parent.site,
            )
        return
    if db.scalar(select(events.c.id).where(events.c.id == event["id"])):
        return
    rev = one(db, revisions, event["revision_id"])
    camera = one(db, cameras, one(db, zones, rev["zone"])["camera"])
    site = one(db, rooms, camera["room"])["site"]
    db.execute(events.insert().values(**event))
    identity = uid("INC")
    stamp = event["time"]
    db.execute(
        incidents.insert().values(
            id=identity,
            event=event["id"],
            version=1,
            status="New",
            severity=rev["config"]["severity"],
        )
    )
    text = event["classification"] + " · Human review required"
    db.execute(
        history.insert().values(
            incident=identity, time=stamp, actor="Detection engine", kind="Detection", text=text
        )
    )
    store_media(db, uid("IMG"), identity, stamp, "Image", snapshot)
    db.execute(notifications.insert().values(incident=identity, site=site, time=stamp, kind="New"))
    db.execute(sync.insert().values(event=event["id"], time=now()))
    log(db, "Detection engine", identity + " · " + text, site)


def housekeeping(db):
    policy = one(db, settings, "policy")["value"]
    if minutes := policy["escalateMinutes"]:
        already = select(notifications.c.incident).where(notifications.c.kind == "Escalation")
        stmt = (
            select(incidents.c.id, notifications.c.site)
            .join(notifications)
            .where(
                incidents.c.status == "New",
                notifications.c.time < now() - minutes * 60000,
                incidents.c.id.not_in(already),
            )
        )
        for identity, site in db.execute(stmt).all():
            changed = db.execute(
                update(incidents)
                .where(incidents.c.id == identity, incidents.c.status == "New")
                .values(severity="Critical")
            )
            if not changed.rowcount:
                continue
            db.execute(
                notifications.insert().values(
                    incident=identity, site=site, time=now(), kind="Escalation"
                )
            )
            log(db, "Monitoring", identity + " · Unacknowledged incident escalated", site)
    # Opt-in only. Keep metadata and digest, never purge media from an open investigation.
    if days := policy["retentionDays"]:
        stmt = (
            select(evidence.c.id, rooms.c.site)
            .select_from(
                evidence.join(incidents)
                .join(events)
                .join(revisions)
                .join(zones)
                .join(cameras)
                .join(rooms)
            )
            .where(
                incidents.c.resolved < now() - days * 86400000,
                evidence.c.integrity != "Unavailable",
            )
            .limit(100)
        )
        for identity, site in db.execute(stmt).all():
            db.execute(delete(media).where(media.c.id == identity))
            db.execute(
                update(evidence).where(evidence.c.id == identity).values(integrity="Unavailable")
            )
            log(db, "Retention", "Expired media " + identity, site)
