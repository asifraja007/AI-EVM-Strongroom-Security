import asyncio
import json
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from starlette.concurrency import run_in_threadpool

from app.config import Settings
from app.database import engine_for
from app.database.schema import incidents, notifications, settings
from app.routes import auth, reports, workspace
from app.routes import incidents as investigation
from app.services.access import COOKIE, identify
from app.services.read import scoped
from app.workers.runtime import Runtime


def create_app(config: Settings | None = None):
    cfg = config or Settings()

    @asynccontextmanager
    async def lifespan(app):
        engine = engine_for(cfg.db_url)
        app.state.engine = engine
        with engine.connect() as db:
            if not db.scalar(select(settings.c.id).where(settings.c.id == "policy")):
                raise RuntimeError("Apply database migrations first")
        runtime = Runtime(cfg, engine)
        app.state.runtime = runtime
        runtime.thread.start()
        try:
            yield
        finally:
            await run_in_threadpool(runtime.close)
            engine.dispose()

    app = FastAPI(
        title="MATKAVACH · MD0902",
        version="2.0",
        lifespan=lifespan,
        docs_url=None if cfg.production else "/docs",
        redoc_url=None,
    )
    app.state.cfg = cfg
    app.include_router(auth.router)
    app.include_router(workspace.router)
    app.include_router(investigation.router)
    app.include_router(reports.router)

    @app.exception_handler(RequestValidationError)
    async def validation(request, exc):
        return JSONResponse({"detail": "Invalid input"}, 422)

    @app.exception_handler(SQLAlchemyError)
    async def db_error(request, exc):
        if isinstance(exc, IntegrityError):
            return JSONResponse({"detail": "Record conflict"}, 409)
        logging.error('{"event":"database_error"}')
        return JSONResponse({"detail": "Database unavailable"}, 503)

    @app.middleware("http")
    async def protect(request: Request, call_next):
        if request.method not in ("OPTIONS", "GET", "HEAD"):
            if (
                request.headers.get("origin") not in cfg.origins
                or request.headers.get("X-Matkavach") != "1"
            ):
                return JSONResponse({"detail": "Invalid request origin"}, 403)
        try:
            response = await call_next(request)
        except Exception as exc:
            logging.error(json.dumps({"event": "request_failed", "class": type(exc).__name__}))
            response = JSONResponse({"detail": "Request failed"}, 500)
        response.headers.update(
            {
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
                "Referrer-Policy": "no-referrer",
            }
        )
        if request.method not in ("GET", "OPTIONS"):
            logging.getLogger("uvicorn.error").info(
                json.dumps(
                    dict(event="request", method=request.method, status=response.status_code)
                )
            )
        return response

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["X-Matkavach", "Content-Type"],
        expose_headers=["X-Frame", "X-Integrity"],
    )

    @app.get("/health")
    def health():
        with app.state.engine.connect() as db:
            db.execute(select(1))
        return {"backend": True, "database": True, "worker": app.state.runtime.thread.is_alive()}

    @app.websocket("/ws/alerts")
    async def alerts(socket: WebSocket):
        if socket.headers.get("origin") not in cfg.origins:
            await socket.close(1008)
            return
        token = socket.cookies.get(COOKIE, "")

        def poll(cursor):
            with app.state.engine.connect() as db:
                user = identify(db, token)
                if cursor is None:
                    return db.scalar(select(func.max(notifications.c.seq))) or 0
                query = (
                    select(notifications.c.seq, notifications.c.incident, incidents.c.severity)
                    .join(incidents)
                    .where(notifications.c.seq > cursor)
                )
                return db.execute(
                    scoped(query, user, notifications.c.site)
                    .order_by(notifications.c.seq)
                    .limit(100)
                ).all()

        try:
            after = socket.query_params.get("after", "")
            cursor = await run_in_threadpool(poll, None)
            if after.isdigit() and len(after) < 12:
                cursor = min(cursor, int(after))
            await socket.accept()
            while True:
                for seq, incident, severity in await run_in_threadpool(poll, cursor):
                    await socket.send_json(
                        {"eventId": str(seq), "id": incident, "severity": severity}
                    )
                    cursor = seq
                try:
                    message = await asyncio.wait_for(socket.receive(), timeout=0.65)
                    if message["type"] == "websocket.disconnect":
                        return
                except TimeoutError:
                    continue
        except HTTPException:
            await socket.close(1008)
        except SQLAlchemyError:
            await socket.close(1013)
        except WebSocketDisconnect:
            return

    return app
