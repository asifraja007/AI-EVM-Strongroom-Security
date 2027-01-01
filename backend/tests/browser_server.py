"""Isolated browser exercise. No production environment or credentials."""

import os
from pathlib import Path
from tempfile import TemporaryDirectory

import uvicorn
from alembic import command
from alembic.config import Config
from app.config import Settings
from app.main import create_app
from app.provision import create
from app.schemas import Account

if __name__ == "__main__":
    with TemporaryDirectory() as root:
        cfg = Settings(
            root=Path(root),
            production=False,
            db_url="",
            origins=["http://127.0.0.1:4173"],
            sources={
                "exercise": {
                    "kind": "file",
                    "preserveOriginal": True,
                    "input": "frontend/public/images/crossing.webm",
                }
            },
        )
        migration = Config("alembic.ini")
        migration.attributes["url"] = cfg.db_url
        command.upgrade(migration, "head")
        for email, name, role in [
            ("admin@example.test", "Control", "Administrator"),
            ("officer@example.test", "Test officer", "Security Officer"),
        ]:
            create(
                cfg,
                Account(name=name, email=email, role=role, enabled=True),
                os.environ["MAT_BROWSER_PASSWORD"],
            )
        uvicorn.run(
            create_app(cfg),
            host="127.0.0.1",
            port=int(os.environ["MAT_TEST_PORT"]),
            access_log=False,
        )
