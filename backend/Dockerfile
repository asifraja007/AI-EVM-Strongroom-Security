FROM python:3.14-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/srv/backend:/srv/ai-engine MAT_DATA=/data OPENCV_LOG_LEVEL=SILENT
WORKDIR /srv
COPY backend/requirements.txt backend/
COPY ai-engine/requirements.txt ai-engine/
RUN pip install --no-cache-dir -r backend/requirements.txt -r ai-engine/requirements.txt
RUN useradd --system --uid 10001 matkavach && install -d -m 700 -o matkavach /data
COPY backend/app backend/app
COPY backend/migrations backend/migrations
COPY ai-engine/vision ai-engine/vision
COPY alembic.ini .
USER matkavach
CMD ["sh","-ec","alembic upgrade head && exec uvicorn app.main:create_app --factory --host 0.0.0.0 --no-access-log"]
