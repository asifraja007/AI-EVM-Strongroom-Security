# MATKAVACH · मतकवच

**MD0902 · AI-Powered Ballot & EVM Strongroom Perimeter Security**
Intelligent Vigilance. Electoral Integrity.

The React console, FastAPI service and local OpenCV worker support a controlled perimeter monitoring exercise. A crossing creates a review task. A human officer decides the outcome. No government approval, physical deployment or field accuracy is claimed.

## Run locally on Windows

Open PowerShell at the repository root. Use a development shell with no external database or sources. For a fresh checkout with Python 3.14 and Node 24, install dependencies once.

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
npm.cmd --prefix frontend ci
```

On this prepared workspace the dependencies are already installed. Start the local exercise with the following commands when the preview is stopped.

```powershell
$env:MAT_DATA = Join-Path $PWD '.runtime\preview'
.\.venv\Scripts\python.exe infrastructure/scripts/dev.py
```

Open [local sign-in](http://127.0.0.1:5173/login) and select **Launch Demo** for the simulation. The runner migrates the local database and starts the worker, FastAPI and Vite on loopback. Stop a foreground run with Ctrl+C. For a real account on the exercise database, run the following once from another PowerShell window at the repository root after startup. Each command prompts for a new password.

```powershell
$env:MAT_DATA = Join-Path $PWD '.runtime\preview'
$env:PYTHONPATH = 'backend;ai-engine'
.\.venv\Scripts\python.exe -m app.provision admin@example.test --name "Exercise administrator"
.\.venv\Scripts\python.exe -m app.provision officer@example.test --name "Exercise officer" --role "Security Officer"
```

Follow the [officer guide](docs/USER_GUIDE.md) to register the controlled recording. Allow extra playback time on slower CPUs. See the [Windows test commands](docs/TESTING.md#windows-validation).

## Run locally on Ubuntu

Use Python 3.14, Node 24, npm and a browser. Execute these commands from the repository root. Use a fresh development data directory. The provisioning command prompts twice for a new password of 12–256 characters and never changes an existing account.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
npm --prefix frontend ci
.venv/bin/alembic upgrade head
PYTHONPATH=backend:ai-engine .venv/bin/python -m app.provision admin@example.test --name "Exercise administrator"
PYTHONPATH=backend:ai-engine .venv/bin/python -m app.provision officer@example.test --name "Exercise officer" --role "Security Officer"
./infrastructure/scripts/dev.sh
```

Open [the console](http://127.0.0.1:5173/login). The script starts Vite and one loopback API process with an isolated SQLite database under `.runtime`. Run just the last command on subsequent starts. Stop with Ctrl+C. Use [OpenAPI](http://127.0.0.1:8000/docs) to inspect the development server. The browser uses the Vite proxy.

- **Launch Demo** uses simulated tab-local incidents, staged video and manual triggers. This path needs only the frontend.
- **Sign in** uses a provisioned account. In Cameras, register the approved exercise source and explicitly approve capture. In Perimeter Zones draw a vertical line down the middle of the image, select Both and save. Open Live Monitoring and wait up to two eight-second loops. Use a fresh zone revision for another exercise. See [the operator guide](docs/USER_GUIDE.md).
- **Real sources** require server configuration, authorization and site acceptance. No hardware is enabled by default.

## Docker

For a fresh development stack, use a URL-safe password in the current shell. Keep the same password for future runs with that volume. See [deployment and backups](docs/DEPLOYMENT.md) for persistent configuration.

```sh
export POSTGRES_PASSWORD="$(openssl rand -hex 32)"
docker compose -f compose.yaml -f compose.dev.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.dev.yaml exec backend python -m app.provision admin@example.test --name "Exercise administrator"
docker compose -f compose.yaml -f compose.dev.yaml exec backend python -m app.provision officer@example.test --name "Exercise officer" --role "Security Officer"
```

Open [the container console](http://127.0.0.1:8080/login). The development override mounts the fictional recording read-only. PostgreSQL, evidence and the event inbox use persistent volumes. Only Nginx binds a host port. The [production overlay](compose.production.yaml) disables demo access and requires an HTTPS origin and an external TLS terminator.

## Engineering references

[Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [API contract](docs/API_CONTRACT.md) · [Camera setup](docs/CAMERA_SETUP.md) · [AI pipeline](docs/AI_PIPELINE.md) · [Security](docs/SECURITY.md) · [Testing](docs/TESTING.md) · [Performance](docs/PERFORMANCE.md) · [Troubleshooting](docs/TROUBLESHOOTING.md) · [Implementation status](docs/IMPLEMENTATION_STATUS.md) · [Delivery report](docs/DELIVERY_REPORT.md)
