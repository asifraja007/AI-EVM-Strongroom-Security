# MATKAVACH API

The original [frontend proposal](../frontend/docs/API_CONTRACT.md) and [TypeScript types](../frontend/src/types/domain.ts) guided the implementation. Use the running development [OpenAPI schema](http://127.0.0.1:8000/openapi.json) for current requests. Optional response properties can be absent. Times are UTC milliseconds. Send the HttpOnly session cookie with all authenticated requests. Every write, including login, needs an approved exact Origin and the custom header `X-Matkavach: 1`. Use JSON for request bodies. Empty successes use 204.

| Route under /api | Operations |
| --- | --- |
| auth/login, auth/me, auth/logout | POST email, password, optional remember and otp, GET current session, POST revoke |
| auth/forgot-password, auth/reset-password, auth/revoke-others | POST email, POST single-use token and password, POST revoke other sessions |
| dashboard/overview | GET authorized snapshot. Supply `paged=true` for the lightweight variant described below. |
| dashboard/history | GET incident and evidence pages with paired `before` (epoch ms) and `after_id` (incident ID) |
| audit-logs/page | GET authorized audit pages with optional `q`, `site`, `evidence_id` and exclusive sequence `before` |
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

## Console history

The original overview includes all authorized incidents and evidence, plus up to 1,000 recent audit entries. With `paged=true`, these three arrays are empty. The client reads `historyVersion` and reuses the previous complete incident and evidence collections only on an exact match in the same session. The version depends on the authorized scope and its append-only audit count. Every change to incident or evidence metadata must write a site audit entry in the same transaction. Unrelated audit writes can also force a refresh.

Start with `GET /api/dashboard/history`. The default limit is 100 incidents, with an allowed range of 1–200. While `more` is true, use the last incident's `time` and `id` for the next query. Results sort by descending detection time, then ascending ID. Each page includes that page's notes and evidence metadata. Media bytes require a separate authorized request. The client publishes only a completed set. Concurrent changes are reconciled at the next refresh. The pages do not share a database transaction.

Use `GET /api/audit-logs/page` with audit permission. The default limit is 50, maximum 200. Pass the returned `before` into the next request. An omitted cursor means the last page. The text filter searches actor and message as a literal substring. The optional site filter includes global records only if the caller already has access. The evidence filter matches the identifier at the end of the recorded message. Existing notification and report history endpoints still return at most 100 items and observations at most 20,000.
