"""Start the local SQLite exercise with the same interpreter on Windows or POSIX."""

import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main():
    env = os.environ.copy()
    if env.get("MAT_ENV", "development") != "development" or env.get("DATABASE_URL"):
        raise SystemExit("Use the deployment procedure for external databases.")
    node = shutil.which("node")
    vite = ROOT / "frontend/node_modules/vite/bin/vite.js"
    if not node or not vite.exists():
        raise SystemExit("Install Node.js and run npm ci in frontend first.")
    env.update(PYTHONPATH=os.pathsep.join(["backend", "ai-engine"]), OPENCV_LOG_LEVEL="SILENT")
    env.setdefault("MAT_DATA", str(ROOT / ".runtime"))
    env.setdefault(
        "MAT_SOURCES",
        json.dumps(
            {
                "exercise": {
                    "kind": "file",
                    "preserveOriginal": True,
                    "input": "frontend/public/images/crossing.webm",
                }
            }
        ),
    )
    env["MAT_TEST_PORT"] = "8000"
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"], cwd=ROOT, env=env, check=True
    )
    host = ["--host", "127.0.0.1"]
    commands = [
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:create_app",
            "--factory",
            *host,
            "--port",
            "8000",
            "--no-access-log",
        ],
        [node, str(vite), "frontend", *host, "--port", "5173", "--strictPort"],
    ]
    services = []
    try:
        for command in commands:
            services.append(subprocess.Popen(command, cwd=ROOT, env=env))
        while all(service.poll() is None for service in services):
            time.sleep(0.5)
        return next(service.returncode for service in services if service.returncode is not None)
    except KeyboardInterrupt:
        return 0
    finally:
        for service in services:
            if service.poll() is None:
                service.terminate()
        for service in services:
            try:
                service.wait(timeout=12)
            except subprocess.TimeoutExpired:
                service.kill()
                service.wait()


if __name__ == "__main__":
    sys.exit(main())
