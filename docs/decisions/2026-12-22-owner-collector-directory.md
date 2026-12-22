# Owner access to the collector directory

22 December 2026. The owner requested username lookup alongside cockpit statistics and approved rollout through staging and production.

The directory is restricted to the active owner role. It shows active named profiles, registration day, last activity day within 30 days, and totals of singles, extras and unreserved extras. No emails, identifiers, location, message content or sticker codes are returned. The public site and other collectors gain no access.

This allows the owner to relate activity and stock to a username. The same owner JWT works directly through PostgREST outside Cloudflare Access. There is no per-read audit log. Closing the directory clears the local view, but previously displayed data cannot be recalled. No additional activity tracking or retention is introduced.

Publish the bilingual privacy notice with the overview and verify it on the public site before applying the directory migration. Keep the directory out of the first release. See [the admin runbook](../admin.md) for access checks. For rollback, revoke execution of the directory RPC first, restore the overview client and remove the directory changes before rolling back its prerequisite stock migration.
