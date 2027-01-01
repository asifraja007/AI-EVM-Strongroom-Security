# Architecture

```mermaid
flowchart LR
  UI[React console] --> Proxy[Vite or Nginx]
  Proxy -->|HTTP and WebSocket| API[FastAPI]
  API --> DB[(PostgreSQL or development SQLite)]
  API -->|authorized JPEG and metadata| Latest[Latest frame per camera]
  Registry[Approved server sources] --> Worker[Capture and OpenCV tracking]
  Worker --> Latest
  Worker --> Inbox[(Durable local SQLite inbox)]
  Inbox --> Sync[Supervisor]
  Sync -->|incident transaction| DB
  DB -->|committed notifications| API
  Demo[Tab-local simulation] --> UI
```

One API process owns a supervisor and up to two camera threads by default. The supervisor reloads configuration and drains the local inbox approximately every 650 ms. Threads keep using their last known rules during a database failure. A camera slot holds one full and one reduced JPEG with the corresponding detections. Browsers request the latest sampled frame. No public RTSP bridge, external inference provider or Redis is required.

Use exactly one process and one replica per database. Multiprocess Uvicorn or replicas would start competing capture supervisors. Scale by moving capture ownership and durable ingestion behind a dedicated worker interface before increasing replicas. The polling frame gateway favors a small local installation and low memory use. High frame rates or many concurrent operators require a separate authenticated media gateway and capacity testing.

The dashboard keeps the original workspace adapter, lazy routes and per-tab demo store. Historical dates apply to charts and reports. Site selection scopes cameras, availability, boundaries, incident records and evidence. Server authorization is independent of browser choices. Live notification delivery is backed by committed rows. Reconnection refreshes the snapshot, and a numeric event cursor allows replay within the current socket client. Existing operator preferences remain in device storage.

Public presentation retains the existing projected strongroom relief, shader, real-time 3D camera and selectable fallback. The lock, optical gasket, coating ring and mount fasteners now include procedural geometry. Low quality omits WebGL. Direct entry to monitoring keeps the presentation chunk separate.
