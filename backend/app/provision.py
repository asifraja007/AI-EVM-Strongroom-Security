"""Create an account interactively. Never update an existing account."""

import argparse
from getpass import getpass

from sqlalchemy import select

from app.config import Settings
from app.database import engine_for, log, uid
from app.database.schema import sites, users
from app.schemas import Account
from app.services.access import hasher


def create(cfg, account, password):
    if not 12 <= len(password) <= 256 or (account.role == "Administrator" and account.site):
        raise ValueError("Use 12–256 characters. Administrators have global scope.")
    engine = engine_for(cfg.db_url)
    with engine.begin() as db:
        if account.site and not db.scalar(select(sites.c.id).where(sites.c.id == account.site)):
            db.execute(sites.insert().values(id=account.site))
        identity = uid("U")
        db.execute(
            users.insert().values(
                **account.model_dump(), id=identity, password=hasher.hash(password)
            )
        )
        log(db, "Provisioning", "Created " + identity, account.site)
    engine.dispose()
    return identity


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("email")
    parser.add_argument("--name", required=True)
    parser.add_argument("--role", default="Administrator")
    parser.add_argument("--site")
    account = Account(**vars(parser.parse_args()), enabled=True)
    password = getpass("New password (12–256 characters): ")
    if password != getpass("Repeat password: "):
        raise SystemExit("Passwords differ")
    print(create(Settings(), account, password))
