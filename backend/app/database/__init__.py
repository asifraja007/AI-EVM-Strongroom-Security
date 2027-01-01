import time
from secrets import token_hex

from fastapi import HTTPException
from sqlalchemy import Connection, create_engine, event, select

from .schema import audit


def now():
    return time.time_ns() // 1_000_000


def uid(prefix: str):
    return prefix + "-" + token_hex(8)


def engine_for(url: str):
    engine = create_engine(url, pool_pre_ping=True, hide_parameters=True)
    if engine.dialect.name == "sqlite":

        @event.listens_for(engine, "connect")
        def configure(connection, record):
            connection.execute("PRAGMA foreign_keys=ON")
            connection.execute("PRAGMA busy_timeout=5000")
            connection.execute("PRAGMA journal_mode=WAL")

    return engine


def one(db: Connection, table, identity: str):
    result = db.execute(select(table).where(table.c.id == identity)).mappings().first()
    if not result:
        raise HTTPException(404, "Record unavailable")
    return dict(result)


def log(db: Connection, actor: str, text: str, site: str | None = None):
    db.execute(audit.insert().values(actor=actor, text=text, time=now(), site=site))
