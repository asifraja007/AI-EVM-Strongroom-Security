import json
import os
from dataclasses import dataclass, field
from pathlib import Path


@dataclass
class Settings:
    root: Path = field(default_factory=lambda: Path(os.getenv("MAT_DATA", ".runtime")).resolve())
    production: bool = field(
        default_factory=lambda: os.getenv("MAT_ENV", "development") == "production"
    )
    origins: list[str] = field(
        default_factory=lambda: os.getenv(
            "MAT_ORIGINS", "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173"
        ).split(",")
    )
    sources: dict = field(default_factory=lambda: json.loads(os.getenv("MAT_SOURCES", "{}")))
    workers: int = field(default_factory=lambda: int(os.getenv("MAT_WORKERS", "2")))
    db_url: str = field(default_factory=lambda: os.getenv("DATABASE_URL", ""))

    def __post_init__(self):
        if not self.db_url:
            self.db_url = f"sqlite:///{self.root}/monitor.db"
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
        if self.production and (
            not all(o.startswith("https://") for o in self.origins)
            or not self.db_url.startswith("postgresql+psycopg://")
        ):
            raise ValueError("Production requires HTTPS origins and PostgreSQL")
        for key, value in self.sources.items():
            if not key.replace("-", "").replace("_", "").isalnum() or value["kind"] not in (
                "file",
                "usb",
                "stream",
            ):
                raise ValueError("Invalid source definition")
            if any(
                type(value.get(key, 0)) is not int or not 0 <= value.get(key, 0) <= 10
                for key in ("pre", "post")
            ):
                raise ValueError("Clip windows must be zero to ten seconds")
            if value.get("preserveOriginal") and (
                value["kind"] != "file" or not value["input"].endswith(".webm")
            ):
                raise ValueError("Original preservation supports approved WebM files only")
            if self.production and value["kind"] == "file":
                raise ValueError("Test recordings disabled in production")
            if value["kind"] == "usb" and type(value["input"]) is not int:
                raise ValueError("USB device index required")
            if value["kind"] == "stream" and not value["input"].startswith(
                ("rtsp://", "rtsps://", "http://", "https://")
            ):
                raise ValueError("Unsupported stream")
            if value["kind"] == "file" and not Path(value["input"]).is_file():
                raise ValueError("Test file missing")
