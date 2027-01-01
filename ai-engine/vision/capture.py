import threading
import time
from collections import deque

import cv2 as cv

from .clips import Clips
from .pipeline import People, Quality, Tracker


def encode(frame, extension=".jpg"):
    ok, buffer = cv.imencode(extension, frame)
    if not ok:
        raise ValueError("Encoding failed")
    return buffer.tobytes()


def open_camera(source):
    if source["kind"] == "usb":
        return cv.VideoCapture(source["input"])
    return cv.VideoCapture(
        source["input"],
        cv.CAP_FFMPEG,
        [cv.CAP_PROP_OPEN_TIMEOUT_MSEC, 4000, cv.CAP_PROP_READ_TIMEOUT_MSEC, 4000],
    )


class Capture(threading.Thread):
    """A single latest frame slot per camera. No unbounded frame backlog."""

    def __init__(self, item, source, options, emit):
        super().__init__(daemon=True)
        self.item = item
        self.source = source
        self.options = options
        self.emit = emit
        self.halt = threading.Event()
        self.zones: dict = {}
        self.state = "Connecting"
        self.packet = None
        self.error = ""
        self.info: dict = {}
        self.test = source["kind"] == "file"
        self.stamp = 0

    def run(self):
        detector = People(self.options)
        attempts = 0
        while not self.halt.is_set():
            capture = None
            try:
                capture = open_camera(self.source)
                if not capture.isOpened():
                    raise OSError()
                while not self.halt.is_set():
                    if self.process(capture, detector):
                        attempts = 0
                        if self.test and capture.set(cv.CAP_PROP_POS_FRAMES, 0):
                            continue
                    break
            except (cv.error, OSError, ValueError):
                self.error = "Capture or processing unavailable"
            finally:
                if capture is not None:
                    capture.release()
            attempts += 1
            self.state = "Reconnecting" if attempts < 6 else "Stream unavailable"
            if attempts >= 6:
                return
            self.halt.wait(min(16, 2 ** (attempts - 1)))

    def process(self, cap, detector):
        clips = Clips(self.source, self.emit)
        try:
            return self.decode(cap, detector, clips)
        finally:
            clips.close()

    def decode(self, cap, detector, clips):
        quality = Quality(self.options.frozen)
        tracker = Tracker(self.options)
        next_sample = 0.0
        start = time.monotonic()
        rate = cap.get(cv.CAP_PROP_FPS)
        period = 1 / rate if 0 < rate <= 240 else 1 / 15
        stride = max(1, round(1 / (period * self.options.frequency)))
        frames = 0
        samples: deque[float] = deque(maxlen=15)
        while not self.halt.is_set():
            ok, image = cap.read()
            if not ok:
                return frames > 0
            frames += 1
            if self.test:
                # Keep the same source samples as offline evaluation even if
                # inference takes longer than the time between video frames.
                if (frames - 1) % stride:
                    continue
                if self.halt.wait(max(0, start + (frames - 1) * period - time.monotonic())):
                    break
            tick = time.monotonic()
            if not self.test and tick < next_sample:
                continue
            next_sample = tick + 1 / self.options.frequency
            ms = time.time_ns() // 1000000
            state, warning = quality.check(image, ms)
            if state == "Frozen stream":
                self.state = state
                self.error = warning
                continue
            begin = time.perf_counter()
            found = detector.detect(image)
            latency = round((time.perf_counter() - begin) * 1000, 1)
            tracks, alerts = tracker.update(found, self.zones, ms)
            h, w = image.shape[:2]
            full = encode(image)
            small = (
                encode(
                    cv.resize(image, (480, max(1, round(h * 480 / w))), interpolation=cv.INTER_AREA)
                )
                if w > 480
                else full
            )
            samples.append(tick)
            self.info = dict(resolution=f"{w}x{h}", lastFrame=quality.changed, inferenceMs=latency)
            if len(samples) > 1:
                self.info["fps"] = round((len(samples) - 1) / (tick - samples[0]), 1)
            self.state = state
            self.error = warning
            self.stamp = quality.changed
            self.packet = (full, small, tracks[:24], self.stamp)
            clips.sample(ms, small)
            for event in alerts:
                payload = dict(**event, camera_name=self.item["name"], test=self.test)
                self.emit(payload, encode(image, ".webp"))
                clips.trigger(payload)
        return False
