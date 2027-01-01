import hashlib
import logging
import shutil
import sqlite3
import threading
import time

import cv2
import psutil
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from vision.capture import Capture
from vision.pipeline import Options

from app.database import now, uid
from app.database.schema import cameras, samples
from app.services.events import Inbox, housekeeping
from app.services.read import zone_query


class Runtime:
    def __init__(self, cfg, engine):
        self.cfg = cfg
        self.engine = engine
        self.queue = Inbox(cfg.root / "inbox.db")
        self.tasks: dict[str, Capture] = {}
        self.stop = threading.Event()
        self.thread = threading.Thread(target=self.run, daemon=True)
        self.warning = ""
        self.storage_fault = False
        self.heartbeat = 0
        self.options = Options.load()
        self.last_sample = 0.0
        cv2.setNumThreads(1)

    def emit(self, item, content):
        if "parent" in item:
            item["id"] = ("SOURCE-" if item["original"] else "CLIP-") + item["parent"]
            return self.enqueue(item, content)
        # Replaying an approved test file is one exercise per revision and event kind.
        key = item["revision_id"] + item["classification"]
        item["id"] = (
            "TEST-" + hashlib.sha256(key.encode()).hexdigest()[:32] if item["test"] else uid("E")
        )
        self.enqueue(item, content)

    def enqueue(self, item, content):
        while True:
            try:
                self.queue.push(item, content)
                self.storage_fault = False
                return
            except (sqlite3.Error, OSError):
                self.storage_fault = True
                logging.error('{"event":"event_storage_blocked"}')
                if self.stop.wait(2):
                    logging.critical('{"event":"unsaved_event_on_shutdown"}')
                    return

    def status(self, item):
        if not item["enabled"]:
            return {"state": "Maintenance" if item["maintenance"] else "Offline"}
        task = self.tasks.get(item["id"])
        if not task:
            return {
                "state": "Stream unavailable",
                "warning": "Check source registry and worker capacity",
            }
        state = task.state
        if not task.is_alive():
            state = "Stream unavailable"
        elif state in ("Online", "Degraded") and now() - task.stamp > self.options.frozen * 1000:
            state = "Frozen stream"
        return {**task.info, "state": state, "test": task.test, "warning": task.error}

    def frame(self, item, preview):
        task = self.tasks.get(item["id"])
        if not item["enabled"] or not task or not task.packet:
            return None
        full, small, tracks, stamp = task.packet
        return (small if preview else full), dict(
            tracks=tracks,
            test=task.test,
            time=stamp,
            age=max(0, now() - stamp),
            state=self.status(item)["state"],
        )

    def health(self):
        storage = shutil.disk_usage(self.cfg.root)
        warning = self.warning
        if storage.free < 256 * 1024 * 1024 or self.storage_fault:
            warning = "Local storage low or unavailable. Check event persistence immediately."
        try:
            pending = self.queue.size()
        except sqlite3.Error:
            warning = "Event queue unavailable"
            pending = None
        tasks = list(self.tasks.values())
        healthy = (
            self.thread.is_alive()
            and now() - self.heartbeat < 10000
            and all(t.is_alive() for t in tasks)
        )
        return dict(
            engine=healthy,
            heartbeat=self.heartbeat or None,
            storage=round(100 * storage.used / storage.total, 1),
            cpu=psutil.cpu_percent(),
            memory=psutil.virtual_memory().percent,
            pending=pending,
            warning=warning,
        )

    def refresh(self, db):
        rows = list(db.execute(select(cameras).order_by(cameras.c.id)).mappings())
        enabled = {r["id"]: r for r in rows if r["enabled"] and r["source"] in self.cfg.sources}
        for identity, task in list(self.tasks.items()):
            if identity not in enabled or enabled[identity]["name"] != task.item["name"]:
                task.halt.set()
                task.join(4.5)
                if not task.is_alive():
                    del self.tasks[identity]
        zones = list(db.execute(zone_query).mappings())
        for identity, item in enabled.items():
            rules = {
                z["revision_id"]: z["config"]
                for z in zones
                if z["camera"] == identity and z["config"]["enabled"]
            }
            if identity not in self.tasks and len(self.tasks) < self.cfg.workers:
                worker = Capture(item, self.cfg.sources[item["source"]], self.options, self.emit)
                worker.zones = rules
                self.tasks[identity] = worker
                worker.start()
            elif identity in self.tasks:
                self.tasks[identity].zones = rules
        if time.monotonic() - self.last_sample > 60:
            for item in rows:
                state = self.status(item)["state"]
                db.execute(
                    samples.insert().values(
                        time=now(), camera=item["id"], state=state, online=state == "Online"
                    )
                )
            housekeeping(db)
            self.last_sample = time.monotonic()

    def run(self):
        while not self.stop.is_set():
            try:
                self.queue.flush(self.engine)
                with self.engine.begin() as db:
                    self.refresh(db)
                self.heartbeat = now()
                self.warning = ""
            except (SQLAlchemyError, sqlite3.Error, OSError):
                if not self.warning:
                    logging.error('{"event":"synchronization_failed"}')
                self.warning = "Database or local queue unavailable. Synchronization pending."
            self.stop.wait(0.65)

    def close(self):
        self.stop.set()
        self.thread.join(6)
        for task in self.tasks.values():
            task.halt.set()
        for task in self.tasks.values():
            task.join(5)
