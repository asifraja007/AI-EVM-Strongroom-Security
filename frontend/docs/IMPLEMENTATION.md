> **Historical frontend baseline.** This document records the initial client and proposal. The [2.0 contract](../../docs/API_CONTRACT.md) and [delivery report](../../docs/DELIVERY_REPORT.md) supersede its service status and verification notes.

# MATKAVACH · MD0902

- [x] 1. Inspect repo, initialize frontend and tokens
- [x] 2. Public layout and navigation
- [x] 3. Strongroom scene and camera path
- [x] 4. Detection, boundary and exploded view
- [x] 5. Authentication and operations shell
- [x] 6. Monitoring and perimeter editing
- [x] 7. Incidents, evidence and notifications
- [x] 8. Analytics, reporting and administration
- [x] 9. Mock and live services
- [x] 10. QA, optimization and documentation

## Scope of the implementation

- The original strongroom image is a projected texture on a procedural relief mesh. The close-up and exploded views use a procedural camera with a seven-part assembly, lit physical materials and instanced lens grips. The dashboard reveal uses a CSS perspective transition. Native scrolling and sticky positioning keep browser navigation available.
- High quality adds dynamic depth of field during the camera approach. Medium simplifies the relief, optics and pixel ratio. Low uses the supplied image and a selectable diagram. Small screens and reduced motion default to Low. The diagram is also used when WebGL is unavailable.
- The dashboard uses the same typed data model for session-local fixtures and proposed service calls. Monitoring reuses four synthetic views and a short local clip. Demonstration events are initiated manually. No real person, access decision or election footage is represented.
- Administrator has all demo controls. Security Officer can monitor, edit zones and respond to incidents. Auditor has read-only investigation and reporting views. Downloads in demo require Administrator. The server must authorize every live request.
- Offline event synchronization, real detection, stream provisioning and verified evidence integrity need backend services. The per-tab demo store is unsuitable for real incidents. Browser notifications and camera access depend on permissions. PDF output uses the browser print dialog.
- Native scrolling replaces optional Lenis. The app uses native media playback for playable streams and typed fetch in place of an HTTP client dependency.

## Rebrand and interface changes

| Files under the frontend directory | Changes |
| --- | --- |
| `src/config/brand.ts`, `src/components/common/`, `public/mark.svg`, `index.html`, `vite.config.ts` | Shared identity, logo variants, error pages, HTML metadata, Open Graph and generated manifest |
| `src/styles/`, `src/components/ui/`, `package.json`, `package-lock.json` | Graphite, titanium and orange tokens, local fonts including Noto Sans Devanagari, keyboard focus, loading and status states |
| `src/features/landing/` | Seven scenes, narrative, mobile presentation, camera geometry, shaders, lighting, component controls and the interactive fallback |
| `src/features/auth/`, `src/layouts/Shell.tsx`, `src/services/websocket/useAlerts.ts` | Access forms, navigation, search, status, site selection and notification identity |
| `src/features/dashboard/`, `src/features/monitoring/`, `src/features/incidents/`, `src/features/zones/`, `src/features/users/` | Operational summaries, camera controls and overlays, incident links, keyboard access to tables and destructive action styling |
| `src/components/charts/`, `src/features/analytics/` | Chart palette, daily timing, accessible values, print identity and CSV metadata |
| `tests/core.test.tsx`, `tests/workflows.spec.ts`, `README.md`, `docs/` | Regression tests, setup notes, API documentation and verification record |

The UI keeps the existing route paths, browser storage keys and service contracts. Display changes to the brand do not require a session migration. No backend or AI engine changes are included. The CSV metadata row now starts with the brand name and project ID. Other rows keep the original incident data. Daily response and resolution values use elapsed minutes from detection to a recorded acknowledgement or closure. Events without a valid milestone are excluded from its mean. The selected timezone determines the incident day.

## Rendering and performance

The shader computes steel highlights, atmospheric lighting, edge light, and the virtual perimeter with a floor reflection. The close-up uses physical glass, a brushed metal housing, an environment map and a fine grip made from instanced geometry. High quality uses a depth pass with a changing focal distance. Medium uses a smaller relief mesh and shadow map. High and Medium adapt the pixel ratio to the viewport. The scene renders on demand, pauses outside the viewport or in a hidden tab and releases its temporary rendering resources on unmount. The dashboard has its own lazy routes and does not request the Three.js scene on direct entry.

## Verification notes

The test suite uses Vitest, React Testing Library and Playwright Chromium. Browser tests run against a local production preview. Live-mode checks stub FastAPI and the alert channel. The media cleanup check uses a synthetic MediaStream. The responsive smoke test checks horizontal document bounds from 320 through 2560 pixels. Desktop, tablet and mobile screenshots were inspected during implementation.

The build emits a size advisory for the lazy Three.js module and strips unsupported optimization comments in Zod. The dashboard test checks that the Three.js chunk is absent on direct entry. No FPS, Core Web Vitals, WCAG certification, Docker runtime or physical-device results are asserted. Before production, validate real devices, long-running streams, server authorization and failure recovery, and target hardware performance.

The local regression suite covers public metadata and navigation, the camera journey and exploded components, the interactive fallback, authentication, roles, camera grids and reconnection, webcam cleanup, incidents, evidence, zone edits, administration, analytics, reports and logout.

### Local verification for MD0902

| Check | Result |
| --- | --- |
| ESLint, TypeScript, Prettier and Vite production build | Passed |
| Vitest | 9 tests passed |
| Playwright with a local production preview | 17 Chromium workflows passed, including a switch between all quality settings with a selected component |
| Responsive inspection | 320, 375, 768, 1024, 1366, 1440, 1920 and 2560 pixel widths plus two landscape phone sizes. No document-wide horizontal overflow. Wide data tables retain local horizontal scrolling. |
| Automated accessibility sampling | 36 axe-core checks across five landing scenes, sign-in and twelve dashboard routes at 375 and 1366 pixels with reduced motion. No violations reported by the selected WCAG A and AA rules. |

The accessibility checks cover the sampled states only. Review the rendered video and WebGL content manually with assistive technology before deployment.
