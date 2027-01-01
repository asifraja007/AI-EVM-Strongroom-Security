# Approved camera setup

Use only authorized sources. The optional **Preview webcam** button asks the browser for video permission and releases tracks on close. That preview stays local. To run inference on a USB device, configure the worker host separately.

The registry is a server-only JSON object. Examples below use fictional aliases, a reserved domain and the included staged clip. Supply only the entries actually approved for the installation.

```sh
export MAT_SOURCES='{"exercise":{"kind":"file","input":"frontend/public/images/crossing.webm","preserveOriginal":true}}'
```

```json
{
  "usb_gate": {"kind":"usb","input":0},
  "north": {"kind":"stream","input":"rtsp://camera.example.invalid/approved","pre":3,"post":4}
}
```

USB indices refer to devices on the worker host. Grant the minimum device permissions. Linux containers require a deliberate device mapping and the appropriate group access. Verify camera format and backend support on that host. Network streams use OpenCV’s FFmpeg backend with open and read timeouts. Use a protected server configuration or secret injection for private connection strings. Do not add URLs to the UI, repository, Vite variables or public logs. Keep aliases opaque.

1. Restart the API after registry changes. Never change the physical source behind an already assigned alias.
2. Sign in as an administrator. Select Cameras, Register camera, enter a site, strongroom and location, and choose the alias.
3. Check the approval box only after confirming authorization for capture, monitoring and evidence storage. Save. An unchecked box keeps the source offline.
4. Check received frames and last changed frame time in monitoring. Test connection reflects the current worker state. After bounded retries are exhausted, correct the source, disable capture, wait for worker shutdown, then re-enable it.
5. Draw and test a boundary. Confirm the image alignment after any change to resolution, lens or mounting. Review any possible displacement warning.

File inputs are restricted to development. Each approved loop represents one exercise per zone revision and event class. The browser shows TEST for this feed. Production refuses file sources. WebM preservation is opt-in for files up to 16 MiB. Optional pre/post windows are integers from zero to ten seconds. Sampled clips have approximate timing and no audio.
