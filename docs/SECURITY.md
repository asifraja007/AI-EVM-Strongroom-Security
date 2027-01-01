# Security and privacy responsibilities

| Action | Administrator | Security Officer | Auditor |
| --- | --- | --- | --- |
| View incidents, preview evidence and export incident reports | Yes | Yes | Yes |
| Monitor live frames and configure boundaries | Yes | Yes | No |
| Acknowledge, assign, investigate and resolve | Yes | Yes | No |
| Read audit logs and export audit reports | Yes | No | Yes |
| Register cameras, manage users, change policy and download evidence files | Yes | No | No |

Administrators are global. Other accounts can be restricted to one site at provisioning. An empty site means access to every site. Grant that deliberately. Preview permission exposes decoded content on the operator device. A separate download permission cannot prevent screenshots or copying. Audit denotes server access and export creation, not proof of a file being saved.

Argon2id hashes passwords. Opaque random tokens are stored as digests. The HttpOnly, SameSite Strict cookie expires after eight hours or seven days with remember enabled. Production enables Secure. Use an HTTPS proxy, narrow origin allowlist, strict host validation and trusted network boundaries. Browser writes require an exact allowed Origin and a custom header, following [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html). Login and recovery throttles are process-local. Configure edge rate limits and trusted proxy handling before exposure.

The optional MAT_TOTP variable maps lowercase account emails to pre-enrolled Base32 secrets delivered by a secret manager. Never put secrets in VITE variables. A code is usable once per time step. Enrollment and recovery require a separate authorized process. Keep the server clock synchronized. Setting SMTP_HOST and SMTP_FROM enables reset requests over SMTP with TLS. SMTP_USER and SMTP_PASSWORD are optional for a trusted relay. Tokens expire in 20 minutes and reset revokes all sessions. New UI accounts set their initial password through this channel. Without mail, provision an account using the interactive CLI. Disable query logging at all proxies to protect reset links.

Restrict access to stream configuration, application data, disk, backups and administration. Isolate camera networks. Protect database traffic outside a private host. Encrypt storage and backups using deployment-managed keys. Review third-party licenses, time synchronization, processor limits, application and infrastructure logs, consent, retention and incident response with the authorized owner. This is a controlled demonstration, with no assertion of certification or evidentiary admissibility.

The evidence digest detects changes relative to the database value. Anyone able to change both bytes and digest could defeat that operational check. Logs and digests are not independently attested. No facial recognition, identity database, political classification or voter profiling is used. Do not enter real data into demo mode. No unrestricted offline service worker is installed.
