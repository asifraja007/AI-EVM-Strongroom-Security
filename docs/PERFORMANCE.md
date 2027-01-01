# Performance measurements

The local development machine reported an Intel Core i5-12500H with 16 logical CPUs and approximately 6.9 GiB RAM. Measurements describe this machine and workload only.

## Windows follow-up

The controlled WebM produced one crossing from 120 decoded frames, 30 samples and 30 samples with detections. The offline detector took 553.9 ms on average and 671.1 ms at p95 in this run. The earlier result below was measured separately. This Windows run did not sustain the default target of four samples per second. The file worker now selects samples by source frame number even when inference is slow.

The Windows production build measured 500,642 bytes for the main JavaScript chunk, 935,037 bytes for the deferred World scene and 461,482 bytes for Charts before compression. Vite reported a chunk size warning.

### Dashboard history

One isolated SQLite exercise inserted 1,005 incidents with one history entry and one evidence record each. Four consecutive incidents shared a millisecond timestamp to exercise tie-breaking. The API returned all 1,005 incidents in the same order as the original overview, with 1,005 distinct evidence identifiers across 11 pages. The largest page was 76,140 bytes. Filtering the audit endpoint for the detection actor returned all 1,005 matches.

A single local TestClient measurement of the original overview returned 899,844 bytes in 140 ms. The lightweight overview returned 1,196 bytes in 14 ms. These values compare uncompressed response bodies for a repeat poll when history can be reused. Initial loads and changes still require downloading all pages. The count query, available memory, recent observation count and access frequency will affect results on other installations. These measurements exclude network transit and browser rendering.

## Offline person detector

```sh
.venv/bin/python ai-engine/main.py frontend/public/images/crossing.webm
```

The recorded run decoded 120 frames, sampled 30, returned at least one detection on 30 samples and emitted one crossing of the vertical center line. With OpenCV set to one thread, the detector took **94.7 ms mean** and **95.2 ms p95** per sampled frame. Timing wraps the detector call and excludes decoding, tracking, encoding, queuing, database work, transport and rendering. This one short staged sequence cannot establish field accuracy, false alarm rates, multi-camera throughput or end-to-end latency.

## Delivery and rendering

One local Vite build took 4.29 seconds in the bundler phase. The main JavaScript chunk was 469.24 kB minified and 149.96 kB gzipped. The deferred World chunk was 934.83 kB and 255.12 kB gzipped. The chart chunk was 461.48 kB and 132.50 kB gzipped. Asset sizes vary by environment and build. The WebGL chunk still triggers Vite's size warning. The three values exclude fonts, images, recordings and other chunks.

The scene and charts are lazy loaded. Reduced rendering and fallback paths keep operational routes usable without a 3D context. Capture defaults to two source slots, a requested maximum of four samples per second per source and an inference width cap of 832 pixels. Only the most recent frame variants are served. Sampled clip encoding competes with inference. A 4×4 grid is a display option and carries no channel capacity guarantee.

## Next measurements

Measure camera timestamp accuracy against a synchronized clock, receive-to-display and receive-to-notification percentiles, dropped samples, reconnect time, inbox backlog, CPU, memory growth and storage over a full shift. Separate each source resolution, number of feeds and operator count. Measure browser frame times, input latency and memory across repeated scene mounts on representative hardware. Establish alert quality on separately labeled data before tuning settings. No sustained frame-rate, uptime or memory-leak guarantee has been established.
