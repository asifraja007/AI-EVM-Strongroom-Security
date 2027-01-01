# MATKAVACH 2.0 engineering checklist

## Initial audit

The repository started with a working Vite application. Backend, AI, infrastructure, CI and root documentation were scaffolds. No stored operational schema or credentials were present. The typed frontend contract, demo adapters and existing automated workflows are the compatibility baseline. Frontend lint, type checking, nine unit tests and the production build passed before changes. Browser tests require permission to bind loopback. The build reports a large deferred WebGL chunk and Zod annotation warnings.

- [x] P0 Keep current incident metrics and open records independent of historical filters, including invalid ranges. Replace browser time masquerading as camera time.
- [x] P0 Implement authenticated API, site and role enforcement, migrations, server validation, concurrency, history and event uniqueness. Previously credential login, password recovery, user provisioning, camera tests and every live write needed an external server.
- [x] P0 Connect approved sources, process frames, track and evaluate crossings. Existing media, overlays and manually triggered demo events are simulated. Bind incident, historical perimeter and evidence in a transaction.
- [ ] P0 Exercise real socket delivery, officer review, export and restart with the fictional clip.
- [ ] P1 Add bounded recovery, durable queue, diagnostics, missing media handling, integrity and access auditing. Existing socket reconnects but has no server, replay or durable queue. Demo history is tab-local.
- [ ] P1 Document environment, backups, licensing, deployment, test results and limitations. Provide containers and CI.
- [ ] P2 Improve operator views, editor, analytics and reports. Existing video stretches to fit, chart filters hide current work, large snapshots grow without pagination, downloads lack server authorization and report audit. Verify mobile and keyboard access.
- [ ] P2 Check browser resource release, regressions, real workflows and performance. Existing webcam and scene cleanup, lazy routes, tokens and fallback are worth preserving. No demonstrated need to replace existing dependencies.
- [ ] P3 Add bilingual controls, diagram tools and procedural detail to the projected room and existing seven-part camera. Validate responsive and fallback behavior.
