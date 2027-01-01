"""Offline evaluation over a supplied, authorized recording."""

import argparse
from time import perf_counter

import cv2
import numpy as np
from vision.pipeline import Options, People, Tracker


def evaluate(path):
    cv2.setNumThreads(1)
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise ValueError("Unable to open test recording")
    options = Options.load()
    detector = People(options)
    tracker = Tracker(options)
    times = []
    events = []
    hits = 0
    frames = 0
    fps = cap.get(cv2.CAP_PROP_FPS) or 15
    zones = {
        "benchmark": dict(
            kind="Line",
            points=[[0.5, 0], [0.5, 1]],
            enabled=True,
            tolerance=0.005,
            direction="Both",
            dwell=0,
        )
    }
    try:
        while True:
            ok, image = cap.read()
            if not ok:
                break
            frames += 1
            if (frames - 1) % max(1, round(fps / options.frequency)):
                continue
            start = perf_counter()
            detections = detector.detect(image)
            times.append(1000 * (perf_counter() - start))
            hits += bool(detections)
            _, found = tracker.update(detections, zones, round(1000 * frames / fps))
            events.extend(found)
    finally:
        cap.release()
    if not times:
        raise ValueError("No frames decoded")
    print(
        f"{frames} decoded, {len(times)} sampled, {hits} with detections, {len(events)} crossings, mean {np.mean(times):.1f} ms, p95 {np.percentile(times, 95):.1f} ms"
    )
    return events


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("path")
    evaluate(parser.parse_args().path)
