from alembic import context
from app.config import Settings
from app.database import engine_for
from app.database.schema import meta

engine = engine_for(context.config.attributes.get("url") or Settings().db_url)
with engine.connect() as db:
    context.configure(connection=db, target_metadata=meta)
    with context.begin_transaction():
        context.run_migrations()
engine.dispose()
