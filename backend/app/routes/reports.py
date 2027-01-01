import csv
import io
from collections import Counter
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import Connection, select

from app.database import log, now, uid
from app.database.schema import audit, events, incidents, reports, rooms, samples, zones
from app.schemas import Name, Severity, Status
from app.services import read
from app.services.access import authorize, connection, review

router = APIRouter(prefix="/api", tags=["Reporting"])


class Filters(BaseModel):
    site: Name | None = None
    start: int = Field(default=0, ge=0)
    end: int = Field(default=4102444800000, gt=0)
    camera: Name | None = None
    zone: Name | None = None
    severity: Severity | None = None
    status: Status | None = None
    incident: Name | None = None


class Export(Filters):
    kind: Literal[
        "Incident",
        "Daily monitoring",
        "Weekly incidents",
        "Monthly security",
        "Camera health",
        "Perimeter activity",
        "Evidence inventory",
        "Officer activity",
        "Audit log",
        "Shift handover",
    ] = "Incident"
    format: Literal["csv", "print"] = "csv"


def filtered(db, user, f):
    if f.start >= f.end:
        raise HTTPException(422)
    stmt = read.incident_query.where(events.c.time >= f.start, events.c.time < f.end)
    for field, value in (
        (rooms.c.site, f.site),
        (zones.c.camera, f.camera),
        (zones.c.id, f.zone),
        (incidents.c.severity, f.severity),
        (incidents.c.status, f.status),
        (incidents.c.id, f.incident),
    ):
        if value:
            stmt = stmt.where(field == value)
    return read.incident_rows(db, user, stmt.order_by(events.c.time.desc()))


@router.get("/analytics")
def totals(f: Filters = Depends(), db: Connection = Depends(connection), user=Depends(review)):
    rows = filtered(db, user, f)
    return {
        "count": len(rows),
        "severity": Counter(i["severity"] for i in rows),
        "status": Counter(i["status"] for i in rows),
        "zones": Counter(i["zoneId"] for i in rows),
    }


def iso(ms):
    return datetime.fromtimestamp(ms / 1000, UTC).isoformat() if ms else ""


def table(db, user, f, rows):
    if f.kind == "Audit log":
        if "audit" not in user["actions"]:
            raise HTTPException(403)
        stmt = read.scoped(select(audit), user, audit.c.site).where(
            audit.c.time >= f.start, audit.c.time < f.end
        )
        if f.site:
            stmt = stmt.where(audit.c.site == f.site)
        return [
            ["Time UTC", "Actor", "Action"],
            *[[iso(r.time), r.actor, r.text] for r in db.execute(stmt.order_by(audit.c.seq))],
        ]
    if f.kind == "Camera health":
        ids = [
            r.id
            for r in db.execute(read.scoped(read.camera_query, user, rooms.c.site))
            if (not f.site or r.site == f.site) and (not f.camera or r.id == f.camera)
        ]
        stmt = select(samples).where(
            samples.c.camera.in_(ids), samples.c.time >= f.start, samples.c.time < f.end
        )
        return [
            ["Time UTC", "Camera", "Sampled status"],
            *[[iso(r.time), r.camera, r.state] for r in db.execute(stmt.order_by(samples.c.time))],
        ]
    if f.kind == "Officer activity":
        return [
            ["Incident", "Time UTC", "Officer", "Activity"],
            *[
                [i["id"], iso(h["time"]), h["actor"], h["text"]]
                for i in rows
                for h in i["history"]
                if h["author"]
            ],
        ]
    if f.kind in ("Perimeter activity", "Daily monitoring", "Weekly incidents", "Monthly security"):
        groups: dict[str, Counter[str]] = {}
        for row in rows:
            dt = datetime.fromtimestamp(row["time"] / 1000, UTC)
            name = {
                "Daily monitoring": dt.strftime("%Y-%m-%d"),
                "Weekly incidents": dt.strftime("%G-W%V"),
                "Monthly security": dt.strftime("%Y-%m"),
                "Perimeter activity": row["zoneId"] + " · " + row["zone"],
            }[f.kind]
            counts = groups.setdefault(name, Counter())
            counts["total"] += 1
            counts["critical"] += int(row["severity"] == "Critical")
            counts["open"] += int(not row["resolved"])
            counts["false"] += int(row["status"] == "False Positive")
            counts["test"] += int(row["test"])
        return [
            [
                "Zone" if f.kind == "Perimeter activity" else "Period UTC",
                "Incidents",
                "Critical",
                "Open",
                "False positives",
                "Test records",
            ],
            *[
                [name, c["total"], c["critical"], c["open"], c["false"], c["test"]]
                for name, c in groups.items()
            ],
        ]
    included = {r["id"] for r in rows}
    files = [e for e in read.evidence_rows(db, user) if e["incident"] in included]
    if f.kind == "Evidence inventory":
        return [
            ["Incident", "Evidence", "Media", "Last check"],
            *[[e["incident"], e["id"], e["type"], e["integrity"]] for e in files],
        ]
    data = [
        [
            "Incident",
            "Site",
            "Camera",
            "Zone",
            "Revision",
            "Detected UTC",
            "Classification",
            "Severity",
            "Status",
            "Officer ID",
            "Acknowledged UTC",
            "Closed UTC",
            "Source",
            "Evidence IDs",
            "Activity",
        ]
    ]
    for i in rows:
        if f.kind == "Shift handover" and i["resolved"]:
            continue
        data.append(
            [
                i["id"],
                i["site"],
                i["camera"],
                i["zone"],
                i["revision"],
                iso(i["time"]),
                i["classification"],
                i["severity"],
                i["status"],
                i["assignee"] or "",
                iso(i["ack"]),
                iso(i["resolved"]),
                "Controlled test" if i["test"] else "Camera",
                ", ".join(e["id"] for e in files if e["incident"] == i["id"]),
                " | ".join(
                    iso(h["time"]) + " " + h["actor"] + " · " + h["text"] for h in i["history"]
                ),
            ]
        )
    return data


def safe(value):
    text = str(value)
    return "'" + text if text.lstrip().startswith(("=", "-", "+", "@")) else text


@router.post("/reports")
def export(f: Export, db: Connection = Depends(connection), user=Depends(review)):
    if f.site:
        authorize(user, f.site)
    stamp = now()
    identity = uid("R")
    if f.kind in ("Audit log", "Camera health") and (
        f.status or f.severity or f.zone or f.incident or (f.kind == "Audit log" and f.camera)
    ):
        raise HTTPException(422, "Clear incident filters before exporting this report")
    rows = filtered(db, user, f)
    data = table(db, user, f, rows)
    scope = f.site or user["site"]
    filters = f.model_dump(exclude_none=True)
    db.execute(
        reports.insert().values(
            id=identity, time=stamp, author=user["id"], site=scope, filters=filters
        )
    )
    log(db, user["name"], f"Generated {f.kind} · {f.format} · {identity}", scope)
    title = [
        "MATKAVACH",
        "MD0902",
        f.kind,
        identity,
        scope or "All sites",
        iso(stamp),
        user["name"],
        iso(f.start) + " – " + iso(f.end),
        str(filters),
    ]
    if f.format == "print":
        return {"metadata": title, "rows": data}
    buf = io.StringIO()
    writer = csv.writer(buf, quoting=csv.QUOTE_ALL)
    for row in [title, *data]:
        writer.writerow([safe(x) for x in row])
    return Response(
        buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{identity}.csv"'},
    )


@router.get("/reports")
def exports(db: Connection = Depends(connection), user=Depends(review)):
    stmt = read.scoped(select(reports), user, reports.c.site)
    if "audit" not in user["actions"]:
        stmt = stmt.where(reports.c.author == user["id"])
    return [dict(r) for r in db.execute(stmt.order_by(reports.c.time.desc()).limit(100)).mappings()]
