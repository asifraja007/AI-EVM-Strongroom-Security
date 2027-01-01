import hashlib
import json
import os
import secrets
import time

import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import Depends, HTTPException, Request
from sqlalchemy import Connection, select, update

from app.database import now
from app.database.schema import permissions, sessions, users

hasher = PasswordHasher()
dummy = hasher.hash(secrets.token_urlsafe(32))
COOKIE = "mat_session"


def digest(token: str):
    return hashlib.sha256(token.encode()).hexdigest()


def connection(request: Request):
    with request.app.state.engine.begin() as db:
        yield db


def profile(user):
    return {k: user[k] for k in ("id", "name", "role", "email", "enabled", "site")}


def identify(db: Connection, token: str):
    row = (
        db.execute(
            select(users, sessions.c.expires)
            .join(sessions)
            .where(
                sessions.c.id == digest(token),
                sessions.c.expires > now(),
                users.c.enabled.is_(True),
            )
        )
        .mappings()
        .first()
    )
    if not row:
        raise HTTPException(401)
    return {
        **profile(row),
        "expires": row["expires"],
        "actions": set(
            db.scalars(select(permissions.c.action).where(permissions.c.role == row["role"]))
        ),
    }


def require(action: str):
    def check(request: Request, db: Connection = Depends(connection)):
        user = identify(db, request.cookies.get(COOKIE, ""))
        if action not in user["actions"]:
            raise HTTPException(403)
        return user

    return check


review = require("review")
operate = require("operate")
manage = require("manage")
audit_access = require("audit")


def authorize(user, site):
    if user["site"] and site != user["site"]:
        raise HTTPException(403)


def verify(db, user, password, otp):
    try:
        hasher.verify((user and user["password"]) or dummy, password)
    except VerificationError:
        return False
    if not user or not user["enabled"] or not user["password"]:
        return False
    secret = json.loads(os.getenv("MAT_TOTP", "{}")).get(user["email"])
    if not secret:
        return True
    step = int(time.time() // 30)
    if not otp or not pyotp.TOTP(secret).verify(otp):
        return False
    return (
        db.execute(
            update(users)
            .where(users.c.id == user["id"], users.c.otp_step.is_(None) | (users.c.otp_step < step))
            .values(otp_step=step)
        ).rowcount
        == 1
    )
