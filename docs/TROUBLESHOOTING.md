# Troubleshooting

| Symptom | Check |
| --- | --- |
| No approved sources | Start with the development script or Compose development override. Check the registry and restart the API after changes. |
| Camera unavailable | Confirm explicit approval, source availability, network or device access, decoder compatibility and worker capacity. Disable and re-enable after correcting the issue. |
| RX stale or frozen | Compare the last changed frame with camera power and network state. A perfectly static view can trigger the heuristic. Do not rely on the dashboard clock. |
| No crossing | Check that the bottom center of the box crosses the finite segment, direction and UTC schedule. Check tolerance and active revision. Repeated exercises are deduplicated. |
| Login or write fails | Use a provisioned account, same browser origin and correct cookie scheme. Verify the exact origin list and server clock. Demo identities have no server password. |
| Password recovery fails | Check SMTP_HOST, SMTP_FROM, TLS connectivity, relay credentials and application delivery logs. |
| Disconnected socket | Check reverse proxy upgrade headers and allowed origin. The snapshot refreshes on reconnect. Reauthenticate an expired session. |
| Database unavailable | Check PostgreSQL health, migrations and credentials. Workers can queue events with last known rules while running. The authenticated workspace requires the database. |
| Pending events or storage alert | Check the private queue volume, free space and database reachability. Preserve the inbox during recovery. Do not clear it to silence a warning. |
| Evidence unavailable | Inspect access logs, retention state and backups. Verification failure blocks delivery. Do not replace the original with a preview or a demo file. |
| 3D unavailable | Use Low quality and the keyboard-accessible diagram. Check WebGL support and hardware acceleration. |
