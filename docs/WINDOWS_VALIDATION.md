# MATKAVACH · Windows validation and delivery

1 January 2027 · MD0902 · Follow-up to `5223bb1`

## 1. Executive summary

The registered test recording generated a real OpenCV crossing in the authenticated application. The browser received a Critical WebSocket alert, acknowledged the incident, assigned it, reviewed image and video evidence, recorded a note, resolved the case and verified the downloaded CSV. A separate SQLite restart test recovered the incident, six history entries and snapshot.

| Status | Scope |
| --- | --- |
| Implemented and verified | Controlled file workflow, restart, site-scoped reads, audit search, versioned history refresh, portable placements on the fictional plan, Hindi phone navigation and WebGL interactions in Chrome. |
| Implemented with automated test substitutes | Slow file processing, camera loss, synthetic image faults, database interruption, low disk space, email and local webcam lifecycle. |
| Implemented but awaiting integration | Device adapters, operational HTTPS and mail configuration, retention and backup procedures, Hindi terminology review and manual assistive technology testing. |
| Simulated | Launch Demo uses seeded records, scripted events and staged imagery. Diagram coverage is illustrative. |
| Blocked | No Docker executable on this host. No authorized physical cameras, surveyed plans, operational footage or production credentials were supplied. |
| Planned | Server-side aggregates for larger sites, full-shift load testing, physical calibration, production restore and failover exercises. |

## 2. Repository audit findings

The previous implementation already included FastAPI, SQLAlchemy, Alembic, WebSocket delivery, an OpenCV worker, a local inbox, evidence verification, reports and an interactive console. The follow-up addressed the remaining data volume, Windows tooling, accessibility and language gaps in the [prioritized checklist](IMPLEMENTATION_STATUS.md).

Two failures were reproduced. The file worker could oversample on a slower machine and miss the test deadline. A 3D control could briefly be clickable under the header before the first projected frame. Both paths passed after correction.

## 3. Files created

- `docs/WINDOWS_VALIDATION.md`
- `frontend/src/components/ui/AuditLog.tsx`
- `frontend/src/features/monitoring/layout.ts`
- `frontend/tests/history.test.ts`
- `frontend/tests/layout.spec.ts`
- `frontend/tests/layout.test.ts`
- `infrastructure/scripts/dev.py`

## 4. Files modified

- `README.md`
- `ai-engine/tests/test_pipeline.py`
- `ai-engine/vision/capture.py`
- `backend/app/routes/workspace.py`
- `backend/app/schemas/responses.py`
- `backend/app/services/events.py`
- `backend/app/services/read.py`
- `backend/tests/test_workflow.py`
- `docs/AI_PIPELINE.md`
- `docs/API_CONTRACT.md`
- `docs/DELIVERY_REPORT.md`
- `docs/IMPLEMENTATION_STATUS.md`
- `docs/PERFORMANCE.md`
- `docs/TESTING.md`
- `docs/USER_GUIDE.md`
- `frontend/.gitignore`
- `frontend/playwright.config.ts`
- `frontend/playwright.stack.config.ts`
- `frontend/src/components/common/StatusPage.tsx`
- `frontend/src/components/ui/Controls.tsx`
- `frontend/src/config/language.tsx`
- `frontend/src/features/analytics/Analytics.tsx`
- `frontend/src/features/analytics/Export.tsx`
- `frontend/src/features/analytics/Period.tsx`
- `frontend/src/features/auth/Auth.tsx`
- `frontend/src/features/dashboard/Overview.tsx`
- `frontend/src/features/incidents/Incidents.tsx`
- `frontend/src/features/incidents/Timeline.tsx`
- `frontend/src/features/landing/Landing.tsx`
- `frontend/src/features/landing/scenes/World.tsx`
- `frontend/src/features/landing/sections/Details.tsx`
- `frontend/src/features/landing/sections/Interactive.tsx`
- `frontend/src/features/landing/sections/interactive.css`
- `frontend/src/features/media/Evidence.tsx`
- `frontend/src/features/monitoring/Frames.tsx`
- `frontend/src/features/monitoring/Live.tsx`
- `frontend/src/features/monitoring/Plan.tsx`
- `frontend/src/features/monitoring/Player.tsx`
- `frontend/src/features/settings/Policy.tsx`
- `frontend/src/features/settings/Settings.tsx`
- `frontend/src/features/users/Admin.tsx`
- `frontend/src/features/zones/Zones.tsx`
- `frontend/src/layouts/Shell.tsx`
- `frontend/src/services/api/http.ts`
- `frontend/src/services/api/index.ts`
- `frontend/src/services/websocket/useAlerts.ts`
- `frontend/src/store/preferences.ts`
- `frontend/src/types/domain.ts`
- `frontend/tests/controlled.stack.ts`

## 5. Frontend improvements

The console loads history pages into one complete result so filters, open counts, timelines and export selections keep their original scope. A failed page leaves the last successful result intact. The evidence gallery renders up to 24 items per page. Hindi coverage now includes monitoring, confirmations, policy, health, the landing page, descriptions and validation. Technical codes, officer notes and stored audit records keep their original values.

## 6. Backend implementation

The optional lightweight overview keeps the original endpoint compatible. The authenticated client reuses history at the same version. A timestamp and incident ID together form the history cursor. A separate sequence cursor supports audit search and evidence-specific history. See the [API contract](API_CONTRACT.md).

## 7. AI engine implementation

The recording worker uses the same frame stride as the offline detector. Live camera sampling is unchanged. A regression fixture simulates slow processing. The original CPU HOG detector, track identities and perimeter rules remain in place.

## 8. Database implementation

The changes use existing tables and indexes. Incident history lookups group IDs into batches of 500. The append-only, site-scoped audit count invalidates reused history. Writers must record metadata changes and audit entries together. Alembic applied all existing migrations to a fresh SQLite directory and detected no drift.

## 9. Camera integration

The exercise supplied a fictional WebM via the existing server registry. Only the test accounts approved capture in the disposable browser exercise. The local preview starts without an enabled camera. Operators may save approximate marker positions separately from an approved image and load them against the matching file and camera set. See the [operator guide](USER_GUIDE.md).

## 10. Incident management

The console uses the explicit server version for concurrent updates with a compatibility fallback. The tests include tied event timestamps, a newer arrival between pages, cross-site isolation and stale update rejection.

## 11. Evidence management

Each page includes metadata for its incidents. Preview and download continue to require separate permission and integrity checks. Authorized users can page through matching access records. Video creation and retention entries carry the owning site.

## 12. Security improvements

Site filters also apply to last event and last synchronization timestamps. The operator explicitly downloads the optional placement file. It contains camera IDs, normalized coordinates, angles and a diagram identifier. Store it as sensitive site data. No diagram image is included. No operational accounts, secrets or production databases were changed.

## 13. Performance improvements

A 1,005-incident SQLite exercise matched the original result across 11 pages with all evidence IDs. The repeat poll body fell from 899,844 to 1,196 bytes on this fixture. Search retrieved all 1,005 matching audit entries. The [measurement notes](PERFORMANCE.md) cover methodology and limits.

## 14. Accessibility improvements

The mobile test places a marker by keyboard, changes its orientation, saves and restores it, switches languages and checks seven routes for overflow at 390 pixels. The existing browser suite also samples automated accessibility rules at phone and desktop sizes. Visual inspection covered the Hindi diagram and health pages, desktop overview and exploded 3D camera. The model controls wait for their initial projection before becoming visible.

## 15. Tests executed

Use the [PowerShell commands](TESTING.md#windows-validation) with the pinned Python requirements, locked frontend packages and installed Chrome. Playwright runs the production build before its preview suite. The integration suite runs Vite with Uvicorn, an isolated SQLite database and randomly provisioned temporary accounts.

## 16. Test results

| Check | Result |
| --- | --- |
| Ruff and mypy | Passed. Mypy checked 24 source files. |
| Alembic upgrade and check | Passed on SQLite |
| Python tests | 15 passed |
| ESLint, TypeScript and production build | Passed |
| Vitest | 14 passed in five files |
| Playwright production preview | 21 passed in 2.4 minutes on the final run |
| Full-stack browser exercise | Passed in 26.8 seconds on the final run |
| Local readiness | Login returned HTTP 200. Backend, database and worker reported healthy. |
| Docker and PostgreSQL | Unverified on this host |

Starlette warned about the TestClient HTTP dependency. Vite reported large chunks and stripped annotations in Zod. These warnings did not fail the runs.

## 17. Measured performance

The offline test decoded 120 frames and sampled 30. Every sample had a detection. One center-line crossing was emitted. Detection averaged 553.9 ms with p95 of 671.1 ms during that run. This hardware did not achieve four processed samples per second. No field accuracy or sustained throughput inference can be drawn from one file.

## 18. Known limitations

The browser still assembles authorized history in memory. An unrelated audited change can trigger a reload. Concurrent writes may appear on the next poll. Observations retain the 20,000-row cap. The floor plan lacks surveyed calibration. Some technical messages, report content and browser-native controls may remain in English. Long-duration memory and hardware performance remain unverified.

## 19. Remaining integration requirements

Obtain approved cameras, independently labeled footage and site calibration. Validate camera clocks, operator terminology, backup restoration, alert delivery, access policy and capacity with the intended hardware and service operators. No production deployment or external communication was performed.

## 20. Local startup instructions

Follow the [Windows quick start](../README.md#run-locally-on-windows). For an already prepared checkout, when the preview is stopped run the following from the repository root.

```powershell
$env:MAT_DATA = Join-Path $PWD '.runtime\preview'
.\.venv\Scripts\python.exe infrastructure/scripts/dev.py
```

## 21. Docker startup instructions

The [Compose setup](../README.md#docker) lists the database environment, initialization and account provisioning commands. With Docker and a private development POSTGRES_PASSWORD configured, run from the repository root.

```sh
docker compose -f compose.yaml -f compose.dev.yaml config --quiet
docker compose -f compose.yaml -f compose.dev.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.dev.yaml exec -T backend alembic check
```

## 22. Working preview URL

[Local sign-in](http://127.0.0.1:5173/login) is on the Windows host. Choose **Launch Demo** for the simulation. Provision exercise accounts using the quick start to use the authenticated recording workflow. The temporary accounts from automated tests are separate.
