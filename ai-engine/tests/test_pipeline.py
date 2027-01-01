from pathlib import Path

import numpy as np
import pytest
from main import evaluate
from vision.capture import Capture
from vision.geometry import Boundary, inside, scheduled, valid
from vision.pipeline import Options, People, Quality, Tracker

square = [[0.4, 0.2], [0.6, 0.2], [0.6, 0.9], [0.4, 0.9]]
polygon = dict(
    enabled=True, points=square, direction="Both", kind="Polygon", tolerance=0.01, dwell=3
)
line = {**polygon, "kind": "Line", "dwell": 0, "points": [[0.5, 0.2], [0.5, 0.9]]}


def test_geometry():
    assert valid(square) and inside(square, [0.5, 0.5]) and not inside(square, [0.1, 0.2])
    assert not valid([square[0], square[2], square[1], square[3]])
    assert not valid([[0, 0], [0, 0.4], [0, 0.8]])
    assert not valid([[0, 0], [float("nan"), 0]], "Line")
    assert valid(line["points"], "Line")
    assert scheduled(dict(start="23:00", end="02:00"), 0)
    assert not scheduled(dict(start="11:00", end="17:00"), 0)


def test_direction_and_suppression():
    b = Boundary({**line, "direction": "Exit"}, 10)
    assert b.move((0.3, 0.7), 0) == []
    assert b.move((0.501, 0.7), 100) == []
    assert b.move((0.6, 0.7), 200) == ["Exit"]
    assert b.move((0.3, 0.7), 300) == []
    assert b.move((0.6, 0.7), 400) == []
    assert b.move((0.2, 0.7), 15000) == []
    assert b.move((0.6, 0.7), 16000) == ["Exit"]
    b = Boundary(line, 2)
    b.move((0.3, 0.1), 0)
    assert b.move((0.6, 0.1), 1) == []


def test_between_samples_and_dwell():
    b = Boundary(polygon, 1)
    assert b.move((0.3, 0.5), 0) == []
    assert b.move((0.7, 0.5), 200) == ["Entry", "Exit"]
    assert b.move((0.5, 0.5), 2000) == ["Entry"]
    assert b.move((0.5, 0.5), 5010) == ["Dwell"]
    assert b.move((0.5, 0.5), 9020) == []
    assert b.move((0.3, 0.6), 9500) == ["Exit"]


def test_two_tracks():
    t = Tracker(Options())
    a, b = ([0.3, 0.4, 0.2, 0.3], 1.1), ([0.6, 0.3, 0.1, 0.2], 1.3)
    tracks, _ = t.update([a, b], {"v": line}, 0)
    next_tracks, events = t.update([b, ([0.43, 0.4, 0.2, 0.3], 1.1)], {"v": line}, 300)
    assert tracks[0]["id"] == next_tracks[1]["id"] == events[0]["track"]
    assert tracks[1]["id"] == next_tracks[0]["id"]
    assert t.update([a], {}, 3000)[0][0]["id"] != tracks[0]["id"]


def test_frozen_and_invalid_frames():
    q = Quality(3)
    frame = np.zeros((128, 64, 3), np.uint8)
    assert q.check(frame, 0)[0] == "Degraded"
    assert q.check(frame, 3001)[0] == "Frozen stream"
    assert q.changed == 0
    with pytest.raises(ValueError):
        People(Options()).detect(None)
    assert People(Options()).detect(frame) == []


def test_unavailable_camera(monkeypatch):
    class Offline:
        released = False

        def isOpened(self):
            return False

        def release(self):
            self.released = True

    source = Offline()
    monkeypatch.setattr("vision.capture.open_camera", lambda _: source)
    camera = Capture({}, {"kind": "stream"}, Options(), None)
    monkeypatch.setattr(camera.halt, "wait", lambda _: False)
    camera.run()
    assert camera.state == "Stream unavailable" and source.released


def test_real_hog_on_fictional_clip():
    events = evaluate(
        str(Path(__file__).resolve().parents[2] / "frontend/public/images/crossing.webm")
    )
    assert [e["classification"] for e in events] == ["Exit"]


def test_file_sampling_is_independent_of_detector_speed(monkeypatch):
    import time
    from types import SimpleNamespace

    camera = Capture({}, {"kind": "file"}, Options(frequency=4), None)
    frames = iter(np.full((128, 64, 3), i, np.uint8) for i in range(12))
    samples = []

    def read():
        image = next(frames, None)
        return image is not None, image

    def detect(image):
        samples.append(int(image[0, 0, 0]))
        return []

    # The detector falls behind the requested four samples per second.
    ticks = iter(i / 2 for i in range(32))
    monkeypatch.setattr(
        "vision.capture.time",
        SimpleNamespace(
            monotonic=lambda: next(ticks), perf_counter=time.perf_counter, time_ns=time.time_ns
        ),
    )
    source = SimpleNamespace(read=read, get=lambda _: 16)
    clips = SimpleNamespace(sample=lambda *_: None)
    assert camera.decode(source, SimpleNamespace(detect=detect), clips)
    assert samples == [0, 4, 8]


def test_sampled_video(tmp_path):
    import cv2
    from vision.capture import encode
    from vision.clips import Clips

    saved = []
    clips = Clips({"pre": 1, "post": 1}, lambda event, content: saved.append((event, content)))
    for ms in range(0, 3000, 250):
        clips.sample(ms, encode(np.full((140, 140, 3), ms // 20, np.uint8)))
        if ms == 1500:
            clips.trigger({"id": "event", "time": ms})
    path = tmp_path / "sample.webm"
    path.write_bytes(saved[0][1])
    cap = cv2.VideoCapture(str(path))
    try:
        assert cap.read()[0]
        assert cap.get(cv2.CAP_PROP_FRAME_COUNT) == 9
    finally:
        cap.release()


def test_displacement():
    frame = np.random.default_rng(4).integers(0, 255, (54, 96, 3), dtype=np.uint8)
    q = Quality(3)
    assert q.check(frame, 0)[0] == "Online"
    assert "displacement" in q.check(np.roll(frame, 13, axis=1), 500)[1]
