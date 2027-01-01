import time
from pathlib import Path
import secrets
import pytest
from alembic.config import Config
from alembic.command import upgrade
from fastapi.testclient import TestClient
from sqlalchemy import update,delete,select
from app.database.schema import media,sessions
from app.config import Settings
from app.main import create_app
from app.schemas import Account
from app.provision import create
from app.routes import auth

HEADERS={"Origin":"http://127.0.0.1:5173","X-Matkavach":"1"}
ROOT=Path(__file__).resolve().parents[2]
CLIP=ROOT/"frontend/public/images/crossing.webm"
CAMERA=dict(name="Test channel",site="Laboratory",area="Room",source="exercise",enabled=True)
ZONE=dict(id="Z-1",name="Gate",kind="Line",points=[[.5,0],[.5,1]],severity="Critical",enabled=True)

@pytest.fixture
def setup(tmp_path):
    cfg=Settings(root=tmp_path,production=False,db_url="",origins=[HEADERS["Origin"]],sources={"exercise":{"kind":"file","input":str(CLIP)}})
    migration=Config(str(ROOT/"alembic.ini"))
    migration.attributes["url"]=cfg.db_url
    upgrade(migration,"head")
    password=secrets.token_urlsafe(20)
    people={}
    for name,role,site in [("admin","Administrator",None),("officer","Security Officer","Laboratory"),("auditor","Auditor",None),("other","Security Officer","Annex")]:
        account=Account(name=name,email=f"{name}@example.test",role=role,enabled=True,site=site)
        people[name]=create(cfg,account,password)
    auth.attempts.clear()
    return cfg,password,people

def login(c,password,name="admin"):
    r=c.post("/api/auth/login",json={"email":f"{name}@example.test","password":password})
    assert r.status_code==200,r.text
    assert "HttpOnly" in r.headers["set-cookie"]

def overview(c):
    r=c.get("/api/dashboard/overview")
    assert r.status_code==200,r.text
    return r.json()

def test_workflow_restart(setup):
    cfg,password,people=setup
    with TestClient(create_app(cfg),headers=HEADERS) as c:
        login(c,password)
        assert c.get("/health").json()["worker"]
        assert not overview(c)["incidents"]
        assert c.post("/api/cameras",json={**CAMERA,"source":"not-approved"}).status_code==422
        cam=c.post("/api/cameras",json=CAMERA).json()["id"]
        assert str(CLIP) not in c.get("/api/cameras").text
        login(c,password,"officer")
        assert c.post("/api/cameras",json=CAMERA).status_code==403
        zone=dict(**ZONE,camera=cam)
        assert c.post("/api/zones",json={**zone,"points":[[.1,.1],[.1,.1]]}).status_code==422
        with c.websocket_connect("/ws/alerts",headers=HEADERS) as ws:
            assert c.post("/api/zones",json=zone).status_code==201
            deadline=time.monotonic()+18
            while time.monotonic()<deadline and not overview(c)["incidents"]:
                time.sleep(.3)
            data=overview(c)
            assert len(data["incidents"])==1,data["cameras"]
            incident=data["incidents"][0]
            assert ws.receive_json()["id"]==incident["id"]
        assert incident["test"] and incident["revision"]==1
        frame=c.get(f"/api/cameras/{cam}/frame")
        assert frame.content[:2]==b"\xff\xd8" and "X-Frame" in frame.headers
        assert c.patch("/api/zones/Z-1",json={**zone,"name":"Updated","enabled":False}).status_code==200
        assert c.get("/api/incidents?limit=1").json()[0]["zone"]=="Gate"
        path="/api/incidents/"+incident["id"]
        file="/api/evidence/"+data["evidence"][0]["id"]+"/content"
        assert c.get(file).headers["x-integrity"]=="Verified"
        assert c.get(file+"?download=1").status_code==403
        for v,(status,assignee,note) in enumerate([("Acknowledged",None,""),("Acknowledged",people["officer"],""),("Investigating",people["officer"],""),("Investigating",people["officer"],"Checked footage"),("Resolved",people["officer"],"")],1):
            body=dict(status=status,assignee=assignee,note=note,version=v)
            r=c.patch(path,json=body)
            assert r.status_code==204,r.text
            assert c.patch(path,json=body).status_code==409
        assert c.get("/api/audit-logs").status_code==403
        assert "Checked footage" in c.post("/api/reports",json={"incident":incident["id"]}).text
        login(c,password,"other")
        assert not overview(c)["incidents"]
        assert c.get(file).status_code==403
        assert c.get(path).status_code==403
        login(c,password,"auditor")
        assert c.patch(path,json=body).status_code==403
        assert c.get(f"/api/cameras/{cam}/frame").status_code==403
        assert "Generated Incident" in c.get("/api/audit-logs").text
    with TestClient(create_app(cfg),headers=HEADERS) as c:
        login(c,password)
        i=overview(c)["incidents"][0]
        assert i["status"]=="Resolved" and len(i["history"])==6 and i["ack"]<=i["resolved"]
        assert c.get(file+"?download=1").status_code==200
        with c.app.state.engine.begin() as db:
            db.execute(update(media).values(content=b"corrupt"))
        assert c.get(file).status_code==409
        with c.app.state.engine.begin() as db:
            db.execute(delete(media))
        assert c.get(file).status_code==410
        assert overview(c)["evidence"][0]["integrity"]=="Unavailable"

def test_auth(setup,monkeypatch):
    cfg,password,_=setup
    with TestClient(create_app(cfg),headers=HEADERS) as c:
        assert c.get("/api/auth/me").status_code==401
        assert c.post("/api/auth/logout",headers={"Origin":"https://elsewhere.invalid"}).status_code==403
        login(c,password)
        with c.app.state.engine.begin() as db:
            db.execute(update(sessions).values(expires=0))
        assert c.get("/api/auth/me").status_code==401
        sent=[]
        monkeypatch.setenv("SMTP_HOST","test.invalid")
        monkeypatch.setattr(auth,"send_link",lambda _,link:sent.append(link))
        for email in ("unknown@example.test","admin@example.test"):
            assert c.post("/api/auth/forgot-password",json={"email":email}).status_code==204
        assert len(sent)==1
        body={"token":sent[0].split("=")[1],"password":secrets.token_urlsafe(20)}
        assert c.post("/api/auth/reset-password",json=body).status_code==204
        assert c.post("/api/auth/reset-password",json=body).status_code==422
        login(c,body["password"])
        assert c.post("/api/auth/logout").status_code==204
        assert c.get("/api/auth/me").status_code==401
