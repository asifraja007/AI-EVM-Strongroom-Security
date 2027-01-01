"""Optional unannotated frame sequences. Originals require a separate registry opt-in."""

from collections import deque
from pathlib import Path
from tempfile import TemporaryDirectory

import cv2 as cv
import numpy as np


def webm(frames):
    if len(frames) < 2:
        return None
    seconds = (frames[-1][0] - frames[0][0]) / 1000
    if seconds <= 0:
        return None
    with TemporaryDirectory() as folder:
        path = Path(folder) / "clip.webm"
        output = cv.VideoWriter(
            str(path), cv.VideoWriter.fourcc(*"VP80"), (len(frames) - 1) / seconds, (640, 360)
        )
        if not output.isOpened():
            return None
        try:
            for _, data in frames:
                image = cv.imdecode(np.frombuffer(data, np.uint8), cv.IMREAD_COLOR)
                if image is None:
                    return None
                h, w = image.shape[:2]
                ratio = min(640 / w, 360 / h)
                scaled = cv.resize(image, (max(1, int(w * ratio)), max(1, int(h * ratio))))
                height, width = scaled.shape[:2]
                y, x = (360 - height) // 2, (640 - width) // 2
                canvas = np.zeros((360, 640, 3), np.uint8)
                canvas[y : y + height, x : x + width] = scaled
                output.write(canvas)
        finally:
            output.release()
        return path.read_bytes() if path.exists() else None


class Clips:
    def __init__(self, source, emit):
        self.pre = source.get("pre", 0) * 1000
        self.post = source.get("post", 0) * 1000
        self.original = Path(source["input"]) if source.get("preserveOriginal") else None
        self.emit = emit
        self.frames: deque = deque(maxlen=310)
        self.pending: deque = deque()

    def sample(self, stamp, jpeg):
        if self.pre or self.post:
            self.frames.append((stamp, jpeg))
            while self.frames and self.frames[0][0] < stamp - self.pre - self.post - 2000:
                self.frames.popleft()
        while self.pending and stamp >= self.pending[0][0] + self.post:
            self.finish(*self.pending.popleft())

    def trigger(self, event):
        if self.original:
            try:
                with self.original.open("rb") as stream:
                    content: bytes | None = stream.read(16 * 1024 * 1024 + 1)
                if content and len(content) > 16 * 1024 * 1024:
                    content = None
            except OSError:
                content = None
            self.emit({"parent": event["id"], "original": True}, content)
        if self.pre or self.post:
            if len(self.pending) >= 16:
                self.emit({"parent": event["id"], "original": False}, None)
            else:
                self.pending.append((event["time"], event["id"]))

    def finish(self, stamp, identity):
        try:
            data = webm(
                [
                    (ms, jpeg)
                    for ms, jpeg in self.frames
                    if stamp - self.pre <= ms <= stamp + self.post
                ]
            )
        except (OSError, cv.error, ValueError):
            data = None
        self.emit({"parent": identity, "original": False}, data)

    def close(self):
        while self.pending:
            self.finish(*self.pending.popleft())
