import logging
import os
import secrets
import smtplib
import ssl
import threading
import time
from collections import defaultdict, deque
from email.message import EmailMessage

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from sqlalchemy import Connection, delete, select, update

from app.database import log, now
from app.database.schema import resets, sessions, users
from app.schemas import Email, Login, Reset
from app.schemas.responses import Session
from app.services.access import COOKIE, connection, digest, hasher, profile, review, verify

router = APIRouter(prefix="/api/auth", tags=["Sessions"])
attempts: dict[str, deque] = defaultdict(deque)
lock = threading.Lock()


def throttle(request: Request):
    key = (request.client.host if request.client else "local") + request.url.path
    with lock:
        t = time.monotonic()
        if len(attempts) > 4096:
            for ip in list(attempts):
                if not attempts[ip] or attempts[ip][-1] < t - 60:
                    del attempts[ip]
            if len(attempts) > 4096:
                raise HTTPException(429)
        q = attempts[key]
        while q and q[0] < t - 60:
            q.popleft()
        if len(q) >= 20:
            raise HTTPException(429)
        q.append(t)


@router.post(
    "/login",
    response_model=Session,
    response_model_exclude_none=True,
    dependencies=[Depends(throttle)],
)
def login(body: Login, request: Request, response: Response, db: Connection = Depends(connection)):
    account = db.execute(select(users).where(users.c.email == body.email)).mappings().first()
    if not verify(db, account, body.password, body.otp) or not account:
        log(db, "Authentication", "Sign-in failed", None)
        db.commit()
        raise HTTPException(401)
    token = secrets.token_urlsafe(32)
    ttl = 604800 if body.remember else 28800
    expires = now() + ttl * 1000
    db.execute(
        delete(sessions).where(
            (sessions.c.expires <= now())
            | (sessions.c.id == digest(request.cookies.get(COOKIE, "")))
        )
    )
    db.execute(
        sessions.insert().values(
            id=digest(token), user_id=account["id"], time=now(), expires=expires
        )
    )
    response.set_cookie(
        COOKIE,
        token,
        httponly=True,
        samesite="strict",
        secure=request.app.state.cfg.production,
        max_age=ttl if body.remember else None,
    )
    log(db, account["name"], "Signed in · " + account["id"], account["site"])
    return {"user": profile(account), "expires": expires}


@router.get("/me", response_model=Session, response_model_exclude_none=True)
def me(user=Depends(review)):
    return {"user": profile(user), "expires": user["expires"]}


@router.post("/logout", status_code=204)
def logout(
    request: Request, response: Response, db: Connection = Depends(connection), user=Depends(review)
):
    db.execute(delete(sessions).where(sessions.c.id == digest(request.cookies[COOKIE])))
    response.delete_cookie(COOKIE)
    log(db, user["name"], "Signed out", user["site"])


@router.post("/revoke-others", status_code=204)
def revoke(request: Request, db: Connection = Depends(connection), user=Depends(review)):
    db.execute(
        delete(sessions).where(
            sessions.c.user_id == user["id"], sessions.c.id != digest(request.cookies[COOKIE])
        )
    )
    log(db, user["name"], "Revoked other sessions", user["site"])


def send_link(email, link):
    try:
        msg = EmailMessage()
        msg["Subject"] = "MATKAVACH password reset"
        msg["To"] = email
        msg["From"] = os.environ["SMTP_FROM"]
        msg.set_content(f"Use this link within 20 minutes to set your password.\n{link}")
        with smtplib.SMTP_SSL(
            os.environ["SMTP_HOST"],
            int(os.getenv("SMTP_PORT", "465")),
            context=ssl.create_default_context(),
            timeout=10,
        ) as smtp:
            if os.getenv("SMTP_USER"):
                smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
            smtp.send_message(msg)
    except (OSError, KeyError, ValueError):
        logging.error('{"event":"reset_delivery_failed"}')


@router.post("/forgot-password", status_code=204, dependencies=[Depends(throttle)])
def forgot(
    body: Email, request: Request, tasks: BackgroundTasks, db: Connection = Depends(connection)
):
    if not os.getenv("SMTP_HOST") or not os.getenv("SMTP_FROM"):
        raise HTTPException(503, "Email delivery unavailable")
    account = (
        db.execute(select(users).where(users.c.email == body.email, users.c.enabled.is_(True)))
        .mappings()
        .first()
    )
    if account:
        token = secrets.token_urlsafe(32)
        db.execute(
            delete(resets).where((resets.c.user_id == account["id"]) | (resets.c.expires < now()))
        )
        db.execute(
            resets.insert().values(id=digest(token), user_id=account["id"], expires=now() + 1200000)
        )
        log(db, account["name"], "Password recovery requested", account["site"])
        tasks.add_task(
            send_link,
            body.email,
            request.app.state.cfg.origins[0] + "/reset-password?token=" + token,
        )


@router.post("/reset-password", status_code=204, dependencies=[Depends(throttle)])
def reset(body: Reset, db: Connection = Depends(connection)):
    identity = db.scalar(
        delete(resets)
        .where(resets.c.id == digest(body.token), resets.c.expires > now())
        .returning(resets.c.user_id)
    )
    if not identity:
        raise HTTPException(422)
    db.execute(
        update(users)
        .where(users.c.id == identity, users.c.enabled.is_(True))
        .values(password=hasher.hash(body.password))
    )
    db.execute(delete(sessions).where(sessions.c.user_id == identity))
    log(db, identity, "Password reset · sessions revoked")
