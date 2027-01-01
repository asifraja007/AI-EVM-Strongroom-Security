# Detection and perimeter evaluation

OpenCV decodes approved sources into BGR frames. A reusable HOG descriptor with the built-in linear SVM pedestrian detector processes sampled frames. The packaged OpenCV 4.14 library uses the [OpenCV license](https://opencv.org/license/). The detector comes from the [OpenCV object detection module](https://github.com/opencv/opencv/blob/4.x/modules/objdetect/src/hog.cpp). No separate weight download is needed. Review the installed wheel’s license and third-party notices, including its FFmpeg build, before redistribution.

The capture worker samples controlled recordings by frame number using the same rounded frame stride as the offline evaluator. Playback can take longer than the source duration when the CPU falls behind. Frame receipt and incident timestamps still reflect the exercise system clock. Live cameras continue to use elapsed-time sampling.

A detector score is an uncalibrated SVM margin, never a probability or an access decision. One-to-one nearest foot-point association uses temporary per-connection IDs and bounded persistence. The bottom center of a box is compared against a normalized boundary with the origin at the top left. Two-sided line crossings must intersect the finite segment. A positive signed cross product is entry, to the right of the directed line on the displayed image. A polygon can generate entry, exit or dwell events. The last stable point is retained through the tolerance band. The tracker also checks for a step through a narrow polygon. Cooldowns are per track, revision and event type. Schedules use UTC and support overnight intervals.

| Variable | Default | Meaning |
| --- | --- | --- |
| MAT_WORKERS | 2 | Concurrent source slots |
| MAT_WIDTH | 832 | Maximum inference width in pixels |
| MAT_FREQUENCY | 4 | Maximum requested samples per second |
| MAT_SCORE | 0.8 | Minimum raw detector margin |
| MAT_MIN_HEIGHT | 100 | Minimum detected height in resized pixels |
| MAT_PERSISTENCE | 1.5 | Seconds a missing track stays eligible |
| MAT_COOLDOWN | 10 | Repeat suppression in seconds |
| MAT_FROZEN | 5 | Unchanged thumbnail threshold in seconds |

Set tolerance, direction, UTC schedule and dwell seconds in the zone editor. Zero dwell disables it. Frame quality checks compare downsampled grayscale images, brightness, contrast and coherent displacement relative to the first clear frame. Still scenes, lighting changes, low resolution and moving backgrounds can produce misleading diagnostics. Camera capture timestamps and end-to-end latency are unavailable. RX marks a changed frame received at the worker. Frame age can continue increasing while that timestamp stays fixed.

Snapshots are WebP images without annotations. Optional sampled 640×360 WebM clips retain aspect ratio and use a bounded ring. Encoding runs in the capture thread, so longer clips or simultaneous triggers can slow sampling. A pre/post clip can be incomplete on disconnect. File originals use separate records. A missing original or failed encode is marked unavailable.

Run `.venv/bin/python ai-engine/main.py frontend/public/images/crossing.webm` for a repeatable, offline line-crossing check. The benchmark uses frame indices and file FPS. Runtime capture uses elapsed time. This test does not estimate field precision, recall, recognition of obscured people, crowd identity continuity or long-term false positive rates. Evaluate those separately on approved labeled footage. The system does not implement identity recognition or biometric matching.
