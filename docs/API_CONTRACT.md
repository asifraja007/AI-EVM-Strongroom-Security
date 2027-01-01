# MATKAVACH API

The original [frontend proposal](../frontend/docs/API_CONTRACT.md) and [TypeScript types](../frontend/src/types/domain.ts) guided the implementation. Use the running development [OpenAPI schema](http://127.0.0.1:8000/openapi.json) for current requests. Optional response properties can be absent. Times are UTC milliseconds. Send the HttpOnly session cookie with all authenticated requests. Every write, including login, needs an approved exact Origin and the custom header `X-Matkavach: 1`. Use JSON for request bodies. Empty successes use 204.

| Route under /api | Operations |
| --- | --- |
| auth/login, auth/me, auth/logout | POST email, password, optional remember and otp, GET current session, POST revoke |
| auth/forgot-password, auth/reset-password, auth/revoke-others | POST email, POST single-use token and password, POST revoke other sessions |
| dashboard/overview | GET site-authorized snapshot with incident histories, evidence metadata, users, samples and health |
| sources, cameras, cameras/{id}, cameras/{id}/test | GET approved aliases, GET/POST metadata, PATCH settings, POST current worker connectivity |
| cameras/{id}/frame | GET image/jpeg. The preview=true query selects a smaller JPEG. X-Frame contains receipt time, changed frame age in ms, state, test flag and normalized boxes. |
| zones, zones/{id}, zones/{id}/revisions | GET/POST, PATCH/DELETE, GET revision history. PATCH should include current revision. DELETE archives. |
| incidents, incidents/{id} | GET with offset, limit 1–200, status, severity, site, camera and oldest. GET detail or PATCH status, optional assignee, note and expected version. |
| evidence, evidence/{id}/content | GET metadata, GET verified WebP or WebM. Use download=1 for an administrator export. X-Integrity reports successful verification. |
| users, users/{id}, roles | GET/POST, PATCH, GET permission grants |
| audit-logs, notifications, system/health | GET recent authorized records or operational telemetry |
| settings | Administrator GET/PATCH retentionDays and escalateMinutes |
| analytics, reports | GET aggregates, GET export history or POST a report. Filters use start inclusive, end exclusive, site, camera, zone ID, severity, status and incident ID. The kind and format enums are in OpenAPI. |

`GET /health` is a minimal internal readiness probe. The WS path is `/ws/alerts`. It checks Origin and session before accepting and revalidates session and site for delivery. Each committed notification contains a numeric string eventId, incident id and severity. Clients can reconnect with `?after=42`. A fresh subscription receives future events and refreshes its workspace to catch earlier ones. Polling refreshes the live dashboard every ten seconds as a fallback.

Responses use 401 for missing or expired credentials, 403 for permissions or origin, 404 for unavailable records, 409 for concurrency or integrity conflicts, 410 for missing media, 422 for invalid input, 429 for rate limiting and 503 for unavailable services. On a conflict, reload the record and review its history before retrying. Use server-generated report identifiers for audit correlation.

The workspace is optimized for a small exercise. Its audit projection is capped at 1,000 rows, observations at 20,000 and the notification and report history endpoints at 100. The workspace still loads full authorized incident histories. Use split paginated reads and capacity tests before long-term multi-site use.
