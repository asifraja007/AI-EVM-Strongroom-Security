# Controlled officer exercise

1. Follow the root setup instructions to provision an administrator and officer. Launch Demo opens a separate simulated workspace. Use Sign In for this exercise.
2. Register the server-approved exercise source as an administrator. Choose a fictional site and strongroom and approve capture. Confirm a changing image and RX age in Live Monitoring. RX is server receipt time. No source clock is asserted.
3. Under Perimeter Zones select the camera and create a line. Place the first point near the top center and the second near the bottom center. Choose Both, name it and use Critical for the exercise. Save and confirm. For a polygon, draw at least three points without intersecting edges. Drag, use arrows or Delete on focused points, or undo and redo.
4. Preview lets you select two positions for a geometry check without sending an event. It does not suspend an already enabled rule. Turn off monitoring for an existing rule by disabling and saving it.
5. The staged figure crosses the line about halfway through the loop. New alerts appear via the socket. The incident remains visible after logout and outside any historical date range. A repeated loop does not create another exercise for the same rule revision and crossing class.
6. Sign in as the officer. Open the alert or the Incidents list. Acknowledge, assign an officer, start investigation, review the snapshot or recording, and add notes. Use Resolve or False positive only after review. The display shows the temporary track, raw detector margin, time, classification and original rule revision.
7. Follow Incident report to export the full history. Choose CSV or the print dialog for PDF. Use the Reports page to apply other date, camera, zone and severity filters. Daily, weekly and monthly buckets use UTC. Filter boundaries follow your selected timezone.
8. Administrators and auditors can review the audit log. An administrator can set escalation and post-resolution retention in Settings. Both rules default to zero. A nonzero retention period permanently removes eligible media on a maintenance pass. Keep it disabled without an approved retention policy.
9. In monitoring, switch grids, drag feeds, or focus a camera link and use Alt plus the left or right arrow. Save the layout on this device. The floor-plan tool accepts authorized PNG or JPEG files, shows approximate coverage and discards the diagram when you leave the view. Use the language button for Hindi or English.

### Restore approximate camera positions

Choose the site first. Select a camera, click the diagram or press Enter on the diagram to place a marker, then adjust with the arrow keys and orientation slider. Select **Remove marker** to undo a placement. **Save positions** downloads a JSON file containing camera identifiers, normalized positions, rotation and an identifier for the diagram. Treat this file as sensitive site information. Keep it in approved storage. The image stays on the device.

When returning, select the same site and exact same image file, then choose **Load positions**. Loading replaces the displayed markers. A different image, missing camera or invalid coordinate will prevent restoration. The fictional demo layout has its own identifier. Custom diagram matching requires browser Web Crypto, available on localhost or HTTPS. The cones are illustrative. They do not establish blind spots, distance or surveyed coverage.

After the exercise, disable the camera if monitoring is no longer needed. Review System Health and allow pending events to synchronize before stopping services.
