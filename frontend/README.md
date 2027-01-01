# MATKAVACH · MD0902

AI-Powered Ballot & EVM Strongroom Perimeter Security. This directory contains the React, TypeScript and Vite frontend. See the [full-stack quick start](../README.md) for the authenticated exercise and the [current service contract](../docs/API_CONTRACT.md). Use Node.js 24 LTS and npm. Run commands from the frontend directory.

## MATKAVACH · मतकवच

**Intelligent Vigilance. Electoral Integrity.**

MAT means a vote and KAVACH means a protective shield. The secondary tagline is “Every Boundary Monitored. Every Incident Accounted For.”

[Brand configuration](src/config/brand.ts) supplies the application name, project information, taglines, symbol path, and metadata. Vite uses it for the initial page title, Open Graph fields and web manifest. [Wordmark](src/components/common/Brand.tsx) supports dark, light, monochrome and compact versions. The [SVG symbol](public/mark.svg) doubles as the favicon. [Design tokens](src/styles/tokens.css) define the graphite surfaces, typography, interactive orange, status colors, and spacing.

## Local development

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. **Launch Demo** starts a simulated session using the selected demo role. Administrator is the default. **Sign in** uses the role assigned by the server. The credential form always calls FastAPI and requires the service. Demo mode never accepts a password. An unset demo flag leaves the explicit demo entry available for local development. Set VITE_DEMO_MODE=false to remove it, including for release builds. Never put secrets in VITE variables. Restart Vite after configuration changes.

## Try the workflows

- Scroll or use the hero arrows. Technology opens a conceptual camera with seven selectable components. Low quality uses a simplified diagram. The quality selector is in the footer.
- Simulate breach generates one incident for the first enabled perimeter on an online camera at the selected site. Review the banner, assign an officer, add notes and record a disposition.
- In Cameras, simulate a disconnection. Reconnect from Live Monitoring. The local webcam preview starts only after a click and is never uploaded.
- Select a camera under Perimeter Zones, start a new zone, place at least three points and save. Keyboard users can add vertices, move focused vertices with arrows and remove them with Delete.
- Use Ctrl+K or Cmd+K for search. Reports support CSV and the browser print dialog for PDF output. Settings control the display timezone, density, motion and notification preferences.

Demo changes stay in session storage for the tab until logout. Local preferences persist on the device. Use fictional inputs only. Camera images and the eight-second staged video are fixtures shared across sites. Report values derive from sample incidents and camera status observations. The root development stack provides inference, authentication, sampled frames and evidence verification for the separate signed-in workflow.

## Checks and production preview

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
```

For browser tests, install Playwright Chromium if needed, then run the suite with demo access enabled. Leave port 4173 free. The suite builds the app and launches its own preview server.

```sh
npx playwright install chromium
npm run test:e2e
```

## Container

```sh
docker build --build-arg VITE_DEMO_MODE=true -t matkavach-demo .
docker run --rm -p 127.0.0.1:8080:80 matkavach-demo
```

The Dockerfile disables demo entry by default. The root Compose configuration uses a same-origin proxy. Leave VITE_API_BASE_URL and VITE_WS_URL empty for that deployment. Terminate TLS at the reverse proxy. Serve dist with SPA fallback to index.html. Coordinate cookie, origin, authorization, logging, evidence and streaming policies with the API team before exposing any real records.

## Implementation

See [API contract](../docs/API_CONTRACT.md), [phase checklist and limitations](../docs/IMPLEMENTATION_STATUS.md), and [image provenance and prompt](docs/images.md). The existing vault photograph is projected onto a relief mesh. The camera geometry, optical materials, exploded components and SVG brand are local. The landing engine is dynamically loaded, independent of the dashboard. Native scrolling is used throughout.
