# Keep the admin session across reloads

The owner can reload the dashboard within the original sign-in deadline. The [admin runbook](../admin.md#security-boundary) describes what the browser stores and when it clears it.

Tab-scoped storage exposes the existing access token to scripts running on the admin origin for the remainder of the session. Keeping the original deadline and discarding the refresh token bounds that exposure. Restoring a session still requires successful owner RPCs before any dashboard data appears.

To roll back, restore the in-memory session behaviour and remove the tab-storage entry on startup so that tabs with a previously saved session also return to the sign-in form.
