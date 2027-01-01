# MATKAVACH 2.0 engineering checklist

## Follow-up at 5223bb1

- [x] P0 Keep historical filtering, site boundaries, evidence and open incidents correct when paging.
- [x] P1 Bound history queries and avoid repeated downloads during polling. Support older audit entries.
- [x] P2 Extend Hindi controls and improve diagram and evidence navigation.
- [x] P3 Validate on Windows with an isolated database and the controlled recording.

## Starting point

At revision `0f030f6` the React console and staged media worked. The service, computer vision, infrastructure, CI and root guide were scaffolds. No operational schema or provisioned credentials were found. The existing typed API, demo adapters, WebSocket client and interactive WebGL presentation were retained. Frontend lint, type checking, nine unit tests, 17 browser tests and the production build passed in the baseline. The browser server required loopback access.

## Delivered and exercised

- [x] P0 Keep current incident counts and unresolved records independent of historical filters. Display frame receipt time, age, stale state and simulation labels.
- [x] P0 Implement API sessions, role and site permissions, schema migrations, revision history, concurrent update checks and event deduplication.
- [x] P0 Register the approved recording, detect and track a person, evaluate a saved perimeter and store an incident, exact zone revision and snapshot.
- [x] P0 Verify socket delivery, officer review, assignment, notes, resolution, report export and persistence across an application restart with the staged recording.
- [x] P1 Retry camera acquisition, queue events locally, recover from injected database failures, report health, reject unavailable or altered evidence and audit access.
- [x] P1 Supply a development runner, Compose configuration, CI workflow and guidance for the environment, backups, licensing and testing. Validate local Docker startup and schema alignment.
- [x] P2 Add command layouts, diagram tools, line editing, reporting, operator timezone handling and a persistent language selector. Inspect desktop and phone views.
- [x] P2 Check original browser workflows, webcam track release with a substitute, keyboard navigation, reduced motion, responsive layouts and automated accessibility rules. Measure offline inference and bundle size.
- [x] P3 Preserve the seven-part interactive camera and fallback. Add geometry to the lock, optics and mounting hardware. Inspect the WebGL scene and exploded model.

## Partial and outstanding

- [ ] Complete Hindi coverage and review translations with officers. Extend manual assistive technology, browser, hardware and long-duration memory testing.
- [ ] Validate the device adapters, detector quality and health thresholds on approved hardware. Establish capacity and source clock accuracy.
- [ ] Obtain surveyed calibration before using the diagram for physical measurements. Operators can save and restore approximate camera markers separately from the image.
- [ ] Measure multi-site capacity and size media, queue storage and recovery. The console uses paged reads and still assembles the full authorized incident set in memory.
- [ ] Validate upstream TLS, mail delivery, key handling, backup restoration, failover, release licensing and production access policies. Run CI on its hosted runner.

See the [delivery report](DELIVERY_REPORT.md) for the feature status table, commands, file inventory and verification limits.
