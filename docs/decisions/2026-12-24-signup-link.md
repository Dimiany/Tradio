# Sign-up by confirmation link

Requested by the owner on 24 December 2026. Replaces the eight-digit code.

## Decision

The sign-up email has one button, `#confirm/<token>`, which works for 24 hours. In the browser that signed up it also signs the collector in and opens the username step. Elsewhere, or when another account is signed in, it only confirms and asks for a sign-in, so a forwarded link never switches accounts.

The email is in the language of the sign-up page, Greek when unknown.

## Trade-offs

- Auth has one expiry setting, so reset links also live 24 hours.
- No resend button, to save email quota. Signing up again with the same address sends a new link (one a minute). The first password stays.
- Opening the page spends the token, so a mail scanner running JavaScript can spend it first. The email is then confirmed and the page suggests signing in.
- The browser stores the new account id and sign-up time (in the privacy page).
- Client and template change together; old clients cannot open these links.

## Rollback

Restore `code.html` as the confirmation template, `otp_expiry` 600 and the previous client together. See the [rollout](../../supabase/README.md#sign-up-link-rollout).
