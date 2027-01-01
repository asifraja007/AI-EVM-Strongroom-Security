# Deployment, backup and recovery

Follow the [root quick start](../README.md) for SQLite or a local container exercise. Use Docker Compose v2 or newer. The included service topology keeps PostgreSQL, the worker and the event queue private. The Dockerfile builds the frontend with demo disabled by default. Nginx handles SPA fallback, frame forwarding and WebSocket upgrade. The optional local override mounts one fictional clip. Avoid sharing databases, volumes, origins or policies between development and operational installations.

## Environment

Copy the variable names in `.env.example` into a protected deployment configuration. Set POSTGRES_PASSWORD to a unique URL-safe value before the first start and retain the value in a secret manager. Changing the environment later does not rotate an initialized database credential. MAT_PORT defaults to 8080. Set MAT_ORIGINS to exact comma-separated browser origins, without paths or trailing slashes. MAT_SOURCES and MAT_TOTP are private JSON objects. Configure SMTP and the registry following [security](SECURITY.md) and [camera setup](CAMERA_SETUP.md). Keep development source credentials out of production.

```sh
docker compose -f compose.yaml -f compose.production.yaml config --quiet
docker compose -f compose.yaml -f compose.production.yaml up --build -d --wait
docker compose -f compose.yaml -f compose.production.yaml ps
```

Use this production configuration only after site validation. It expects an external HTTPS reverse proxy forwarding the public host, original Origin and WebSocket upgrade to the loopback listener. Configure TLS, trusted proxy headers, restricted administrative networks and log redaction there. Build and scan images, rotate secrets, review pinned versions and protect data volumes before enabling any live source. The backend applies forward migrations before serving. Run the CLI inside the backend container once with an authorized identity to provision an administrator. Replace the development database owner role with separately managed migration and least-privilege runtime grants for production.

## Backups

Schedule a maintenance window. Pause capture, confirm zero pending events, coordinate a write freeze and stop the backend. Ensure the chosen backup location is protected and has enough space. The examples assume a Compose environment configured for this installation, with the same project name and overlays as startup.

```sh
umask 077
backup=$(mktemp -d)
docker compose stop backend
docker compose exec -T database pg_dump -U matkavach -Fc matkavach > "$backup/monitor.dump"
docker compose cp backend:/data/. "$backup/inbox"
docker compose start backend
```

Check exit codes, archive the matching schema version and deployment configuration separately, encrypt the backup, and conduct a restore drill. For SQLite, stop both processes and copy the entire MAT_DATA directory, including any WAL sidecars, to a new private directory.

## Restore drill

Restore only to a fresh isolated database and queue volume. Keep sources disabled and prevent outbound mail. Create an empty database owned by the intended role. Validate the archive and import without overwriting existing data.

```sh
pg_restore --list "$backup/monitor.dump"
pg_restore --exit-on-error --no-owner --dbname="$EMPTY_RESTORE_DATABASE" "$backup/monitor.dump"
```

Use a libpq connection string for pg_restore. Copy the matched queue backup into the isolated data volume with ownership for UID 10001. Point DATABASE_URL at the restored database using the postgresql+psycopg driver. Check migration state, pending events, incident counts, authorization and sampled evidence digests before enabling any device. Avoid replaying restored events into a different operational database.

The supplied CI checks do not replace site-specific load, failover, media licensing, backup, privacy, security and deployment acceptance.
