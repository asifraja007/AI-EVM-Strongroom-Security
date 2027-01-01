> **Historical frontend baseline.** This document records the initial client and proposal. The [2.0 contract](../../docs/API_CONTRACT.md) and [delivery report](../../docs/DELIVERY_REPORT.md) supersede its service status and verification notes.

# MATKAVACH frontend contract proposal

MD0902 · No implemented backend contract was present during inspection. Agree on these shapes with the FastAPI team before deployment. The TypeScript source of truth for fields is [domain.ts](../src/types/domain.ts). All timestamps are Unix milliseconds in UTC. IDs are opaque URL-safe strings. Lists in the workspace response are already scoped to the authenticated user. Incident and audit arrays are newest first, incident histories oldest first.

## Transport and identity

The client calls VITE_API_BASE_URL plus /api/ using credentialed fetch. Use HTTPS and WSS in deployment. Restrict allowed origins explicitly, validate origin and CSRF on writes and socket handshakes, authenticate a Secure, HttpOnly session cookie, and enforce role and site authorization server-side for every object. The UI cannot authorize requests. Avoid secrets and persistent media URLs in responses. Return JSON on success or HTTP 204 for writes without bodies. Send 401 for expired sessions, 403 for denied access, 409 for stale changes and 422 for validation. Do not include secrets in error messages.

| Method and path | Request and response |
| --- | --- |
| POST /api/auth/login | JSON containing email, password and remember. Return user and expires, set session cookie. |
| GET /api/auth/me | Same session body without credentials. |
| POST /api/auth/logout | Revoke session and expire cookie. |
| POST /api/auth/forgot-password | Accept email. Return uniform success regardless of account existence. |
| POST /api/auth/reset-password | Accept a single-use token and password. Reset link uses /reset-password?token=… on this frontend. |
| GET /api/dashboard/overview | Full Data snapshot described below. Refresh after writes and socket reconnects. |
| POST /api/cameras, PATCH /api/cameras/{id} | Camera metadata excluding stream. Backend provisions streaming separately. |
| POST /api/cameras/{id}/test | Return an online boolean after a server-side test. |
| POST /api/zones, PATCH /api/zones/{id}, DELETE /api/zones/{id} | Zone with ordered points, each [x,y] normalized from top left. Reject degeneracy or intersections. DELETE has no body. |
| PATCH /api/incidents/{id} | status, optional assignee ID, note and version (history length). Validate transition and append actor and time on server. Set ack on first response, resolved on closure. |
| POST /api/users, PATCH /api/users/{id} | User profile with role and enabled flag. Provision accounts outside this client. |
| GET /api/evidence/{id}/content | Authorize, log and stream the preview as WebP or WebM. Query download=1 requests separately authorized download. Disable shared caching. |

## Workspace snapshot

Return cameras, zones, incidents, evidence, users, audit and availability arrays, health object and sync timestamp. Empty arrays represent empty or excluded collections. Include only authorized officer identities for assignment. Creation requests carry a provisional client ID. The next read supplies authoritative IDs. Health contains backend and engine booleans or null, optional storage percentage and pending count. Availability records contain camera, time and online. Use uniformly spaced samples for meaningful sampled uptime. Each incident carries a historical zone name, a camera ID, severity, status, detection time and a history of time, actor and text. Evidence links incident and camera IDs, time and type. Only include integrity when verified by the service. Demo-only image indices are never stream credentials.

The frontend computes charts and reports locally over the supplied period. For a larger deployment, agree on pagination and filtering before replacing the aggregate with GET /api/cameras, /api/zones, /api/incidents, /api/incidents/{id}, /api/evidence, /api/users, /api/audit-logs and /api/system/health. Future GET /api/analytics and /api/reports should accept site, from, to and timezone. These split reads are proposed extensions.

## Video and event delivery

Camera.stream should be a short-lived authenticated HTTPS media endpoint playable in the browser. Use native HLS where supported or a compatible browser video source. Allow credentials and canvas snapshots only from trusted origins. Provision an HLS gateway or add a WebRTC signaling adapter to bind a MediaStream to the player before connecting incompatible cameras. Never send RTSP addresses to the browser. The demo player uses a local loop and stills. Its local webcam requires an explicit click and stays on device.

Use VITE_WS_URL for /ws/alerts. Each JSON message carries eventId, id (incident ID) and severity (Low, Medium, High or Critical). Publish after the transaction commits. The client suppresses duplicate event IDs in a bounded set, refreshes the snapshot on receipt and reconnection, and backs off to 30 seconds between retries. It also refreshes the live snapshot once a minute. Backend event replay, offline write queues, retention enforcement and device synchronization remain deployment work. Demo events are explicitly user-triggered, tab-local and independent of this socket.
