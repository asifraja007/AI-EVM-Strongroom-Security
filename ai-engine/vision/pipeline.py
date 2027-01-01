"""CPU pedestrian detection, temporary association and camera diagnostics."""

import os
from dataclasses import dataclass
from math import dist
from secrets import token_hex

import cv2 as cv
import numpy as np

from .geometry import Boundary


@dataclass(frozen=True)
class Options:
    width: int = 832
    score: float = 0.8
    min_height: int = 100
    persistence: float = 1.5
    cooldown: float = 10
    frequency: float = 4
    frozen: float = 5

    @classmethod
    def load(cls):
        defaults = cls()
        values = {k: type(v)(os.getenv("MAT_" + k.upper(), v)) for k, v in vars(defaults).items()}
        if (
            any(not np.isfinite(v) or v <= 0 for v in values.values())
            or values["width"] > 1920
            or values["frequency"] > 15
        ):
            raise ValueError("Invalid inference settings")
        return cls(**values)


class People:
    def __init__(self, options):
        self.options = options
        self.model = cv.HOGDescriptor()
        self.model.setSVMDetector(
            np.asarray(cv.HOGDescriptor.getDefaultPeopleDetector(), dtype=np.float32)
        )

    def detect(self, frame):
        if (
            frame is None
            or frame.ndim != 3
            or frame.shape[2] != 3
            or frame.dtype != np.uint8
            or not frame.size
        ):
            raise ValueError("Invalid BGR frame")
        h, w = frame.shape[:2]
        ratio = min(1, self.options.width / w, 1080 / h)
        if ratio < 1:
            frame = cv.resize(frame, None, fx=ratio, fy=ratio, interpolation=cv.INTER_AREA)
        h, w = frame.shape[:2]
        if h < 128 or w < 64:
            return []
        boxes, scores = self.model.detectMultiScale(
            frame, winStride=(8, 8), padding=(8, 8), scale=1.05, groupThreshold=1
        )
        return [
            ([float(x / w), float(y / h), float(bw / w), float(bh / h)], float(score))
            for (x, y, bw, bh), score in zip(boxes, scores, strict=True)
            if score >= self.options.score and bh >= self.options.min_height
        ]


def foot(box):
    x, y, w, h = box
    return x + w / 2, min(1, y + h)


class Tracker:
    """One-to-one nearest foot point, gated by distance and track lifetime."""

    def __init__(self, options):
        self.options = options
        self.active: dict[str, tuple] = {}
        self.memory: dict[tuple, Boundary] = {}

    def update(self, detections, zones, ms):
        self.active = {
            k: v
            for k, v in self.active.items()
            if 0 <= ms - v[1] <= 1000 * self.options.persistence
        }
        self.memory = {
            k: b for k, b in self.memory.items() if k[0] in self.active and k[1] in zones
        }
        candidates = sorted(
            (dist(p, foot(box)), k, i)
            for k, (p, _) in self.active.items()
            for i, (box, _) in enumerate(detections)
        )
        matched: dict[int, str] = {}
        for distance, k, i in candidates:
            if distance <= 0.16 and i not in matched and k not in matched.values():
                matched[i] = k
        tracks = []
        events = []
        for i, (box, score) in enumerate(detections):
            identity = matched.get(i) or token_hex(4)
            p = foot(box)
            self.active[identity] = p, ms
            track = dict(id=identity, box=box, score=round(score, 3))
            tracks.append(track)
            for revision, zone in zones.items():
                key = (identity, revision)
                if key not in self.memory:
                    self.memory[key] = Boundary(zone, self.options.cooldown)
                for kind in self.memory[key].move(p, ms):
                    events.append(
                        dict(
                            revision_id=revision,
                            classification=kind,
                            time=ms,
                            track=identity,
                            score=track["score"],
                        )
                    )
        return tracks, events


class Quality:
    def __init__(self, freeze):
        self.freeze = freeze * 1000
        self.reference = None
        self.previous = None
        self.changed = 0

    def check(self, frame, ms):
        gray = cv.cvtColor(
            cv.resize(frame, (96, 54), interpolation=cv.INTER_AREA), cv.COLOR_BGR2GRAY
        )
        if self.previous is None or not np.array_equal(self.previous, gray):
            self.previous = gray
            self.changed = ms
        if ms - self.changed >= self.freeze:
            return "Frozen stream", "No image change"
        if gray.std() < 6:
            return "Degraded", "Possible obstruction"
        if gray.mean() < 30 or gray.mean() > 230:
            return "Degraded", "Low visibility"
        # Warn only on a large coherent shift relative to this connection's first clear frame.
        pixels = gray.astype(np.float32)
        if self.reference is None:
            self.reference = pixels
        else:
            (dx, dy), response = cv.phaseCorrelate(self.reference, pixels)
            if response > 0.5 and (abs(dx) > 9.6 or abs(dy) > 5.4):
                return "Degraded", "Possible camera displacement"
        return "Online", ""
