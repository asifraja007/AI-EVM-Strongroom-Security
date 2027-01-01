"""Public projections. None values are omitted by routes to match optional TS fields."""

from typing import Literal

from pydantic import BaseModel

from app.schemas import Camera, Role, Severity, Status, Zone


class Profile(BaseModel):
    id: str
    name: str
    role: Role
    email: str
    site: str | None = None
    enabled: bool


class Session(BaseModel):
    user: Profile
    expires: int


class Channel(Camera):
    id: str
    transport: Literal["frames"] | None = None
    stream: str | None = None
    warning: str | None = None
    test: bool | None = None
    lastFrame: int | None = None
    resolution: str | None = None
    fps: float | None = None
    inferenceMs: float | None = None


class Entry(BaseModel):
    site: str | None = None
    time: int
    actor: str
    text: str
    kind: str | None = None
    author: str | None = None
    assignee: str | None = None


class Incident(BaseModel):
    id: str
    event: str
    time: int
    site: str
    camera: str
    cameraName: str
    zone: str
    zoneId: str
    revision: int
    config: dict
    classification: str
    score: float
    track: str
    test: bool
    severity: Severity
    status: Status
    assignee: str | None = None
    ack: int | None = None
    resolved: int | None = None
    version: int
    history: list[Entry]


class Evidence(BaseModel):
    id: str
    incident: str
    time: int
    camera: str
    type: Literal["Image", "Video"]
    integrity: Literal["Verified", "Verification pending", "Verification failed", "Unavailable"]


class Health(BaseModel):
    backend: bool
    database: bool
    engine: bool
    cpu: float
    memory: float
    storage: float
    warning: str
    lastEvent: int | None = None
    lastSync: int | None = None
    pending: int | None = None
    heartbeat: int | None = None


class Observation(BaseModel):
    camera: str
    time: int
    state: str
    online: bool


class HistoryPage(BaseModel):
    incidents: list[Incident]
    evidence: list[Evidence]
    more: bool


class AuditPage(BaseModel):
    entries: list[Entry]
    before: int | None = None


class Snapshot(BaseModel):
    historyVersion: str | None = None
    users: list[Profile]
    cameras: list[Channel]
    zones: list[Zone]
    incidents: list[Incident]
    evidence: list[Evidence]
    audit: list[Entry]
    health: Health
    availability: list[Observation]
    sync: int
