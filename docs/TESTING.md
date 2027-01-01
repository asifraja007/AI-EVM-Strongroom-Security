# Validation guide

Use the [local setup](../README.md) to install packages. Tests require the repository's fictional WebM and no physical camera. Use an isolated development shell without production credentials or a configured external database. Browser tests start their own loopback servers. Leave ports 4173 and 18146 free. Install Chromium once in the frontend directory with `npx playwright install chromium`. Linux hosts without system libraries may need `npx playwright install --with-deps chromium`.

## Windows validation

From the repository root, after installing the dependencies described in the [quick start](../README.md), use a development shell without an external database or configured sources.

```powershell
$env:MAT_ENV = 'development'
$env:MAT_DATA = Join-Path $PWD ('.runtime\validation-' + [guid]::NewGuid())
.\.venv\Scripts\ruff.exe check backend ai-engine infrastructure/scripts/dev.py
.\.venv\Scripts\mypy.exe backend/app ai-engine/vision
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\alembic.exe check
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe ai-engine/main.py frontend/public/images/crossing.webm
Set-Location frontend
$env:MAT_BROWSER_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
npm.cmd run test:e2e
.\node_modules\.bin\playwright.cmd test -c playwright.stack.config.ts --output=test-results-stack
```

The browser path is optional. Omit it when using Playwright's own installed Chromium. The stack test sets up a temporary database, isolated accounts and the approved recording. It also searches the camera registration in the audit log. The separate mobile test exports and restores placements, switches to Hindi and checks seven routes for horizontal overflow.

## Server, database and computer vision

Run from the repository root. The subshell keeps the scratch SQLite location separate from the exercise database.

```sh
.venv/bin/ruff check backend ai-engine
.venv/bin/mypy backend/app ai-engine/vision
(
  unset DATABASE_URL MAT_SOURCES
  export MAT_ENV=development MAT_DATA="$(mktemp -d)"
  .venv/bin/alembic upgrade head && .venv/bin/alembic check
)
.venv/bin/python -m pytest -q
.venv/bin/python ai-engine/main.py frontend/public/images/crossing.webm
```

The restart test closes one application and opens another using the same temporary SQLite directory. It checks the resolved status, six history records, timing and access to the original snapshot. It also checks a report audit entry, unauthorized operations and stale versions. Media corruption and removal are confined to disposable fixtures. Queue tests reopen a disk inbox after a failed transaction, deliver the event twice and check that only one incident exists. SMTP delivery, unavailable devices, an operational database error and low disk space use substitutes. The detector and video encoder run locally.

## Browser and TypeScript

```sh
cd frontend
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
./node_modules/.bin/playwright test -c playwright.stack.config.ts
```

The first Playwright suite builds and previews the production bundle. It includes simulated operator workflows, browser service substitutes, responsive screenshots, axe rule checks and a WebGL inspection. Run it with one worker on a memory-constrained machine. Screenshots go to frontend/test-results and the next Playwright run replaces that directory.

The separate stack configuration starts Vite and Uvicorn. It creates short-lived administrator and officer accounts with a random password in a fresh database. It registers the exercise source through the UI, saves a line, waits for a Critical alert received over WebSocket and exercises the incident workflow. It checks snapshot integrity display, video metadata, exported notes and resolution, uncaught page errors and API responses outside frame polling. Check the browser console and network panel separately when diagnosing media or transport failures.

## Containers

From the repository root, set a development POSTGRES_PASSWORD as in the quick start. Use a new Compose project for isolated exercises.

```sh
docker compose -f compose.yaml -f compose.dev.yaml config --quiet
MAT_ORIGINS=https://console.example.invalid docker compose -f compose.yaml -f compose.production.yaml config --quiet
docker compose -f compose.yaml -f compose.dev.yaml up --build -d --wait
docker compose -f compose.yaml -f compose.dev.yaml ps
docker compose -f compose.yaml -f compose.dev.yaml exec -T backend alembic check
curl --fail --silent --output /dev/null --write-out '%{http_code}\n' http://127.0.0.1:8080/login
curl --silent --output /dev/null --write-out '%{http_code}\n' http://127.0.0.1:8080/api/auth/me
```

Expect healthy services, no migration drift, HTTP 200 for login and HTTP 401 for the uncredentialed session. Substitute MAT_PORT if changed. For a manual exercise, follow the [officer guide](USER_GUIDE.md). Check that a fresh login after a controlled restart can find the same incident ID, status, notes, evidence and audit trail. The automated restart check uses SQLite. PostgreSQL backup restoration and production failover require separate rehearsals.

## Scope

See [delivery results](DELIVERY_REPORT.md) for the completed runs. Further acceptance requires authorized camera footage, labeled cases in varied conditions, manual assistive technology and bilingual review, supported browser and device testing, prolonged capacity tests, network and power fault drills, and a separately authorized security review.
