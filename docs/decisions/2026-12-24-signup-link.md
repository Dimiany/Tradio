# Sign-up by confirmation link

Requested by the owner on 24 December 2026. Replaces the eight-digit code.

## Decision

The sign-up email has one button, `#confirm/<token>`. Opening it confirms the email. In the browser that signed up, within ten minutes of the latest email, it also signs the collector in and opens the username step. Elsewhere, or when another account is signed in, it only confirms and asks for a sign-in, so a forwarded link never switches accounts.

The email is in the language of the page where the collector signed up, Greek when unknown.

## Trade-offs

- The token is spent when the page opens, unlike the [reset link](2026-12-23-password-reset-link.md). A mail scanner that runs JavaScript can spend it first. The email is then confirmed, and the page tells the collector to try signing in. A second button on the page would avoid this at the cost of one more tap.
- The browser stores the new account id and the time of the latest email (in the privacy page).
- Old clients cannot open these links, so the client and the template change together.

## Rollback

Restore `code.html` as the confirmation template and revert the client together. See the [rollout](../../supabase/README.md#sign-up-link-rollout).
