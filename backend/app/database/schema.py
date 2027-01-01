"""SQLAlchemy Core schema. Event media is in a separate table, never part of list queries."""

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    CheckConstraint,
    Float,
    ForeignKey,
    Integer,
    LargeBinary,
    MetaData,
    String,
    Table,
    UniqueConstraint,
)
from sqlalchemy import Column as C

meta = MetaData()


def key():
    return C("id", String(80), primary_key=True)


def ref(name, table, nullable=False):
    return C(name, String(80), ForeignKey(table + ".id"), index=True, nullable=nullable)


def stamp():
    return C("time", BigInteger, nullable=False, index=True)


def seq():
    return C("seq", Integer, primary_key=True, autoincrement=True)


def label():
    return C("name", String(120), nullable=False)


def site(optional=False):
    return ref("site", "sites", optional)


sites = Table("sites", meta, key())
rooms = Table("strongrooms", meta, key(), site(), label(), UniqueConstraint("site", "name"))
roles = Table("roles", meta, key())
permissions = Table(
    "permissions",
    meta,
    ref("role", "roles"),
    C("action", String(48), nullable=False),
    UniqueConstraint("role", "action"),
)
users = Table(
    "users",
    meta,
    key(),
    label(),
    site(True),
    ref("role", "roles"),
    C("email", String(254), unique=True, nullable=False),
    C("password", String(255)),
    C("enabled", Boolean, nullable=False),
    C("otp_step", BigInteger),
)
sessions = Table(
    "sessions",
    meta,
    key(),
    ref("user_id", "users"),
    stamp(),
    C("expires", BigInteger, nullable=False, index=True),
)
resets = Table(
    "password_resets",
    meta,
    key(),
    ref("user_id", "users"),
    C("expires", BigInteger, nullable=False),
)
cameras = Table(
    "cameras",
    meta,
    key(),
    label(),
    ref("room", "strongrooms"),
    C("location", String(120), nullable=False),
    C("source", String(100), unique=True),
    C("enabled", Boolean, nullable=False),
    C("maintenance", Boolean, nullable=False),
)
samples = Table(
    "observations",
    meta,
    seq(),
    ref("camera", "cameras"),
    stamp(),
    C("online", Boolean, nullable=False),
    C("state", String(30), nullable=False),
)
zones = Table(
    "zones",
    meta,
    key(),
    ref("camera", "cameras"),
    C("current", Integer, nullable=False),
    C("deleted", Boolean, nullable=False),
)
revisions = Table(
    "zone_revisions",
    meta,
    key(),
    ref("zone", "zones"),
    C("revision", Integer, nullable=False),
    stamp(),
    ref("author", "users"),
    C("config", JSON, nullable=False),
    UniqueConstraint("zone", "revision"),
)
events = Table(
    "detections",
    meta,
    key(),
    ref("revision_id", "zone_revisions"),
    stamp(),
    C("classification", String(32), nullable=False),
    C("track", String(60), nullable=False),
    C("score", Float, nullable=False),
    C("test", Boolean, nullable=False),
    C("camera_name", String(120), nullable=False),
)
incidents = Table(
    "incidents",
    meta,
    key(),
    ref("event", "detections"),
    C("status", String(24), nullable=False, index=True),
    C("severity", String(12), nullable=False),
    ref("assignee", "users", True),
    C("ack", BigInteger),
    C("resolved", BigInteger),
    C("version", Integer, nullable=False),
    UniqueConstraint("event"),
    CheckConstraint("status in ('New','Acknowledged','Investigating','Resolved','False Positive')"),
    CheckConstraint("severity in ('Low','Medium','High','Critical')"),
)
history = Table(
    "history",
    meta,
    seq(),
    ref("incident", "incidents"),
    stamp(),
    ref("author", "users", True),
    C("actor", String(120), nullable=False),
    C("text", String(1400), nullable=False),
    C("kind", String(32), nullable=False),
    ref("assignee", "users", True),
)
evidence = Table(
    "evidence",
    meta,
    key(),
    ref("incident", "incidents"),
    stamp(),
    C("type", String(12), nullable=False),
    C("integrity", String(32), nullable=False),
    C("digest", String(64)),
)
media = Table(
    "media",
    meta,
    C("id", String(80), ForeignKey("evidence.id"), primary_key=True),
    C("content", LargeBinary, nullable=False),
)
notifications = Table(
    "notifications",
    meta,
    seq(),
    ref("incident", "incidents"),
    site(),
    stamp(),
    C("kind", String(24), nullable=False),
    UniqueConstraint("incident", "kind"),
)
audit = Table(
    "audit",
    meta,
    seq(),
    stamp(),
    site(True),
    C("actor", String(120), nullable=False),
    C("text", String(500), nullable=False),
)
settings = Table("settings", meta, key(), C("value", JSON, nullable=False))
reports = Table(
    "reports",
    meta,
    key(),
    stamp(),
    ref("author", "users"),
    site(True),
    C("filters", JSON, nullable=False),
)
sync = Table(
    "synchronization", meta, seq(), stamp(), ref("event", "detections"), UniqueConstraint("event")
)
