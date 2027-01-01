import secrets
import time
from pathlib import Path

import pytest
from alembic.command import upgrade
from alembic.config import Config
from app.config import Settings
from app.database.schema import media, sessions
from app.main import create_app
from app.provision import create
from app.routes import auth
from app.schemas import Account
from fastapi.testclient import TestClient
from sqlalchemy import delete, update

HEADERS = {"Origin": "http://127.0.0.1:5173", "X-Matkavach": "1"}
ROOT = Path(__file__).resolve().parents[2]
CLIP = ROOT / "frontend/public/images/crossing.webm"
CAMERA = dict(name="Test channel", site="Laboratory", area="Room", source="exercise", enabled=True)
ZONE = dict(
    id="Z-1",
    name="Gate",
    kind="Line",
    points=[[0.5, 0], [0.5, 1]],
    severity="Critical",
    enabled=True,
)


@pytest.fixture
def setup(tmp_path):
    cfg = Settings(
        root=tmp_path,
        production=False,
        db_url="",
        origins=[HEADERS["Origin"]],
        sources={"exercise": {"kind": "file", "preserveOriginal": True, "input": str(CLIP)}},
    )
    migration = Config(str(ROOT / "alembic.ini"))
    migration.attributes["url"] = cfg.db_url
    upgrade(migration, "head")
    password = secrets.token_urlsafe(20)
    people = {}
    for name, role, site in [
        ("admin", "Administrator", None),
        ("officer", "Security Officer", "Laboratory"),
        ("auditor", "Auditor", None),
        ("other", "Security Officer", "Annex"),
    ]:
        account = Account(
            name=name, email=f"{name}@example.test", role=role, enabled=True, site=site
        )
        people[name] = create(cfg, account, password)
    auth.attempts.clear()
    return cfg, password, people


def login(c, password, name="admin"):
    r = c.post("/api/auth/login", json={"email": f"{name}@example.test", "password": password})
    assert r.status_code == 200, r.text
    assert "HttpOnly" in r.headers["set-cookie"]


def overview(c):
    r = c.get("/api/dashboard/overview")
    assert r.status_code == 200, r.text
    return r.json()


def test_workflow_restart(setup):
    cfg, password, people = setup
    with TestClient(create_app(cfg), headers=HEADERS) as c:
        login(c, password)
        assert c.get("/health").json()["worker"]
        assert not overview(c)["incidents"]
        assert c.post("/api/cameras", json={**CAMERA, "source": "not-approved"}).status_code == 422
        cam = c.post("/api/cameras", json=CAMERA).json()["id"]
        assert str(CLIP) not in c.get("/api/cameras").text
        login(c, password, "officer")
        assert c.post("/api/cameras", json=CAMERA).status_code == 403
        zone = dict(**ZONE, camera=cam)
        assert (
            c.post("/api/zones", json={**zone, "points": [[0.1, 0.1], [0.1, 0.1]]}).status_code
            == 422
        )
        with c.websocket_connect("/ws/alerts", headers=HEADERS) as ws:
            assert c.post("/api/zones", json=zone).status_code == 201
            deadline = time.monotonic() + 18
            while time.monotonic() < deadline and not overview(c)["incidents"]:
                time.sleep(0.3)
            data = overview(c)
            assert len(data["incidents"]) == 1, data["cameras"]
            incident = data["incidents"][0]
            assert ws.receive_json()["id"] == incident["id"]
        assert incident["test"] and incident["revision"] == 1
        frame = c.get(f"/api/cameras/{cam}/frame")
        assert frame.content[:2] == b"\xff\xd8" and "X-Frame" in frame.headers
        assert (
            c.patch(
                "/api/zones/Z-1", json={**zone, "name": "Updated", "enabled": False}
            ).status_code
            == 200
        )
        assert c.get("/api/incidents?limit=1").json()[0]["zone"] == "Gate"
        path = "/api/incidents/" + incident["id"]
        image_id = next(e["id"] for e in data["evidence"] if e["type"] == "Image")
        video_id = next(e["id"] for e in overview(c)["evidence"] if e["type"] == "Video")
        assert c.get("/api/evidence/" + video_id + "/content").content == CLIP.read_bytes()
        file = "/api/evidence/" + image_id + "/content"
        assert c.get(file).headers["x-integrity"] == "Verified"
        assert c.get(file + "?download=1").status_code == 403
        for v, (status, assignee, note) in enumerate(
            [
                ("Acknowledged", None, ""),
                ("Acknowledged", people["officer"], ""),
                ("Investigating", people["officer"], ""),
                ("Investigating", people["officer"], "Checked footage"),
                ("Resolved", people["officer"], ""),
            ],
            1,
        ):
            body = dict(status=status, assignee=assignee, note=note, version=v)
            r = c.patch(path, json=body)
            assert r.status_code == 204, r.text
            assert c.patch(path, json=body).status_code == 409
        assert c.get("/api/audit-logs").status_code == 403
        for kind in [
            "Daily monitoring",
            "Weekly incidents",
            "Monthly security",
            "Camera health",
            "Perimeter activity",
            "Evidence inventory",
            "Officer activity",
            "Shift handover",
        ]:
            response = c.post("/api/reports", json={"kind": kind, "format": "print"})
            assert response.status_code == 200 and response.json()["metadata"][2] == kind
        assert c.post("/api/reports", json={"kind": "Audit log"}).status_code == 403
        assert c.get("/api/analytics").json()["count"] == 1
        assert "Checked footage" in c.post("/api/reports", json={"incident": incident["id"]}).text
        login(c, password, "other")
        assert not overview(c)["incidents"]
        assert c.get(file).status_code == 403
        assert c.get(path).status_code == 403
        login(c, password, "auditor")
        assert c.patch(path, json=body).status_code == 403
        assert c.get(f"/api/cameras/{cam}/frame").status_code == 403
        assert "Generated Incident" in c.get("/api/audit-logs").text
        access = c.get("/api/audit-logs/page", params={"evidence_id": image_id}).json()
        assert access["entries"]
        assert all(row["text"].endswith(" " + image_id) for row in access["entries"])
    with TestClient(create_app(cfg), headers=HEADERS) as c:
        login(c, password)
        i = overview(c)["incidents"][0]
        assert i["status"] == "Resolved" and len(i["history"]) == 6 and i["ack"] <= i["resolved"]
        assert c.get(file + "?download=1").status_code == 200
        with c.app.state.engine.begin() as db:
            db.execute(update(media).values(content=b"corrupt"))
        assert c.get(file).status_code == 409
        with c.app.state.engine.begin() as db:
            db.execute(delete(media))
        assert c.get(file).status_code == 410
        assert (
            next(e["integrity"] for e in overview(c)["evidence"] if e["id"] == image_id)
            == "Unavailable"
        )


def test_auth(setup, monkeypatch):
    cfg, password, _ = setup
    with TestClient(create_app(cfg), headers=HEADERS) as c:
        assert c.get("/api/auth/me").status_code == 401
        assert (
            c.post("/api/auth/logout", headers={"Origin": "https://elsewhere.invalid"}).status_code
            == 403
        )
        login(c, password)
        with c.app.state.engine.begin() as db:
            db.execute(update(sessions).values(expires=0))
        assert c.get("/api/auth/me").status_code == 401
        sent = []
        monkeypatch.setenv("SMTP_FROM", "no-reply@example.test")
        monkeypatch.setenv("SMTP_HOST", "test.invalid")
        monkeypatch.setattr(auth, "send_link", lambda _, link: sent.append(link))
        for email in ("unknown@example.test", "admin@example.test"):
            assert c.post("/api/auth/forgot-password", json={"email": email}).status_code == 204
        assert len(sent) == 1
        body = {"token": sent[0].split("=")[1], "password": secrets.token_urlsafe(20)}
        assert c.post("/api/auth/reset-password", json=body).status_code == 204
        assert c.post("/api/auth/reset-password", json=body).status_code == 422
        login(c, body["password"])
        assert c.post("/api/auth/logout").status_code == 204
        assert c.get("/api/auth/me").status_code == 401


def test_queue_restart_retry_and_policy(setup, monkeypatch):
    from types import SimpleNamespace

    from app.database import engine_for, now
    from app.database.schema import events, incidents, notifications, revisions
    from app.services.events import Inbox, housekeeping
    from app.workers.runtime import Runtime
    from sqlalchemy import func, select
    from sqlalchemy.exc import OperationalError

    cfg, password, _ = setup
    with TestClient(create_app(cfg), headers=HEADERS) as c:
        login(c, password)
        cam = c.post("/api/cameras", json={**CAMERA, "enabled": False}).json()["id"]
        assert c.post("/api/zones", json=dict(**ZONE, camera=cam)).status_code == 201
        assert (
            c.patch("/api/settings", json={"retentionDays": 2, "escalateMinutes": 1}).status_code
            == 200
        )
        assert c.get("/api/cameras/" + cam + "/frame").status_code == 503
        assert c.get("/api/incidents?limit=201").status_code == 422
    runtime = Runtime(cfg, engine_for(cfg.db_url))
    assert not runtime.health()["engine"]
    monkeypatch.setattr(
        "app.workers.runtime.shutil.disk_usage",
        lambda _: SimpleNamespace(free=1, used=99, total=100),
    )
    assert "storage" in runtime.health()["warning"]
    engine = runtime.engine
    with engine.connect() as db:
        revision = db.scalar(select(revisions.c.id))
    payload = dict(
        id="test-delivery",
        revision_id=revision,
        time=now() - 120000,
        classification="Entry",
        track="a",
        test=True,
        score=1.4,
        camera_name="Exercise",
    )
    path = cfg.root / "inbox.db"
    inbox = Inbox(path)
    inbox.push(payload, b"fixture")
    inbox.push(payload, b"fixture")
    assert inbox.size() == 1

    class Broken:
        def begin(self):
            raise OperationalError(None, None, Exception("offline"))

    with pytest.raises(OperationalError):
        inbox.flush(Broken())
    recovered = Inbox(path)
    assert recovered.size() == 1
    recovered.flush(engine)
    recovered.push(payload, b"fixture")
    recovered.flush(engine)
    assert recovered.size() == 0
    with engine.begin() as db:
        assert db.scalar(select(func.count()).select_from(events)) == 1
        assert db.scalar(select(func.count()).select_from(incidents)) == 1
        housekeeping(db)
        housekeeping(db)
        assert db.scalar(select(func.count()).select_from(notifications)) == 2
        db.execute(update(incidents).values(status="Resolved", resolved=now() - 3 * 86400000))
        housekeeping(db)
        assert db.scalar(select(func.count()).select_from(media)) == 0
    engine.dispose()


def test_history_paging_and_audit_search(setup):
    from app.database import log
    from app.database.schema import revisions
    from app.services.events import record
    from sqlalchemy import select

    cfg, password, _ = setup
    with TestClient(create_app(cfg), headers=HEADERS) as c:
        login(c, password)
        cam = c.post("/api/cameras", json={**CAMERA, "enabled": False}).json()["id"]
        assert c.post("/api/zones", json=dict(**ZONE, camera=cam)).status_code == 201
        with c.app.state.engine.begin() as db:
            revision = db.scalar(select(revisions.c.id))

        def add(key, stamp):
            event = dict(
                id=key,
                revision_id=revision,
                time=stamp,
                classification="Entry",
                track="t",
                test=True,
                score=1.2,
                camera_name="Test",
            )
            with c.app.state.engine.begin() as db:
                record(db, event, b"fixture")

        for key in ("a", "b", "c"):
            add(key, 100)
        add("old", 50)
        path = "/api/dashboard/history"
        snapshot = "/api/dashboard/overview?paged=true"
        original = overview(c)
        current = c.get(snapshot).json()
        assert current["incidents"] == current["evidence"] == current["audit"] == []
        assert c.get(snapshot).json()["historyVersion"] == current["historyVersion"]
        assert c.get(path + "?before=100").status_code == 422
        assert c.get(path + "?limit=201").status_code == 422
        first = c.get(path + "?limit=2").json()
        assert first["more"] and len(first["incidents"]) == 2
        last = first["incidents"][-1]
        add("new", 200)
        assert c.get(snapshot).json()["historyVersion"] != current["historyVersion"]
        second = c.get(path, params=dict(before=last["time"], after_id=last["id"], limit=2)).json()
        assert not second["more"]
        assert first["incidents"] + second["incidents"] == original["incidents"]
        for page in (first, second):
            assert {e["incident"] for e in page["evidence"]} == {i["id"] for i in page["incidents"]}
        with c.app.state.engine.begin() as db:
            for index in range(3):
                log(db, "Review", f"100% sample {index}", "Laboratory")
            log(db, "Review", "1000 sample", "Laboratory")
            log(db, "Review", "100% other", "Annex")
        logs = "/api/audit-logs/page"
        params = dict(q="100%", site="Laboratory", limit=2)
        page = c.get(logs, params=params).json()
        assert [r["text"] for r in page["entries"]] == ["100% sample 2", "100% sample 1"]
        end = c.get(logs, params={**params, "before": page["before"]}).json()
        assert len(end["entries"]) == 1 and "before" not in end
        login(c, password, "other")
        assert c.get(path).json() == dict(incidents=[], evidence=[], more=False)
        assert "lastEvent" not in c.get("/api/system/health").json()
        assert "lastSync" not in c.get(snapshot).json()["health"]
        assert c.get(logs).status_code == 403


def test_mfa_and_account_revocation(setup, monkeypatch):
    import json

    import pyotp
    from starlette.websockets import WebSocketDisconnect

    cfg, password, people = setup
    secret = pyotp.random_base32()
    monkeypatch.setenv("MAT_TOTP", json.dumps({"officer@example.test": secret}))
    with TestClient(create_app(cfg), headers=HEADERS) as c:
        with pytest.raises(WebSocketDisconnect), c.websocket_connect("/ws/alerts", headers=HEADERS):
            pass
        body = {"email": "officer@example.test", "password": password}
        assert c.post("/api/auth/login", json=body).status_code == 401
        body["otp"] = pyotp.TOTP(secret).now()
        assert c.post("/api/auth/login", json=body).status_code == 200
        assert c.post("/api/auth/login", json=body).status_code == 401
        token = c.cookies["mat_session"]
        c.cookies.clear()
        login(c, password)
        account = next(u for u in c.get("/api/users").json() if u["id"] == people["officer"])
        assert (
            c.patch("/api/users/" + account["id"], json={**account, "enabled": False}).status_code
            == 204
        )
        c.cookies.clear()
        c.cookies.set("mat_session", token)
        assert c.get("/api/auth/me").status_code == 401
