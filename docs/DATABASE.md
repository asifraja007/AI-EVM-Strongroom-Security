# Database and data integrity

The SQLAlchemy Core tables in `backend/app/database/schema.py` have a versioned Alembic migration. Use `.venv/bin/alembic upgrade head` and `.venv/bin/alembic check` from the repository root with the intended configuration. The first migration creates schema, permissions and disabled retention and escalation policies. It inserts no accounts, cameras or incidents. It deliberately has no destructive downgrade. Always test upgrades against a separate restored copy first.

| Records | Relationship and safeguards |
| --- | --- |
| Sites, strongrooms, cameras, observations | A room belongs to one site. A source alias is unique. Deploy new equipment under a new record instead of reassigning historical camera context. |
| Users, roles, permissions, sessions, password resets | Profiles have an optional site restriction. Global roles and grants are seeded. Session and reset IDs are digests. |
| Zones and zone revisions | Each edit appends an immutable configuration with author, ordered normalized coordinates, schedule and rules. A unique zone and revision pair prevents collisions. Archiving preserves references. |
| Detections, incidents, history | One incident per unique event. Detection references an immutable revision and stores the camera name. History types distinguish detection, status, assignment and notes. Matching version is required on every officer update. |
| Evidence and media | Metadata, digest and bytes are separate. Lists exclude bytes. A read verifies content and records access. Optional clips arrive after the initial event transaction. |
| Notifications, synchronization, audit and reports | Notification sequence supports replay. Delivery is deduplicated by event key. Audits and report filters persist independently of the browser. |

All event timestamps use UTC epoch milliseconds. Display uses the selected operator timezone. Schedules and server report buckets use UTC. Date filters are half-open when sent to the server. The SQLite development database uses WAL, foreign keys and a busy timeout. PostgreSQL uses the psycopg driver.

Queue files contain sensitive event payloads. The supervisor removes a queue row only after the operational transaction commits. A repeated event ID is ignored on replay. Queue items for video use separate IDs. Protect the database and queue together and monitor free space. A storage failure before local commit can still lose events if the process dies.
