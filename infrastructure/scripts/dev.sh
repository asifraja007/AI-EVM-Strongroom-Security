#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077
export PYTHONPATH=backend:ai-engine OPENCV_LOG_LEVEL=SILENT
export MAT_DATA="${MAT_DATA:-$PWD/.runtime}"
if [[ ${MAT_ENV:-development} != development || -n ${DATABASE_URL:-} ]]; then
  echo "Use the deployment procedure for external databases." >&2
  exit 1
fi
if [[ -z ${MAT_SOURCES:-} ]]; then
  export MAT_SOURCES='{"exercise":{"kind":"file","preserveOriginal":true,"input":"frontend/public/images/crossing.webm"}}'
fi
.venv/bin/alembic upgrade head
.venv/bin/uvicorn app.main:create_app --factory --host 127.0.0.1 --no-access-log &
api=$!
frontend/node_modules/.bin/vite frontend --host 127.0.0.1 --port 5173 --strictPort &
web=$!
trap 'kill "$api" "$web" 2>/dev/null || true; wait || true' EXIT
wait -n "$web" "$api"
