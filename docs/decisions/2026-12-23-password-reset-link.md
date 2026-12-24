# Password reset by email link

Decided by the owner on 23 December 2026. The hosted Auth changes below need owner approval before rollout.

Changed on 24 December 2026: the link lives 24 hours, not 10 minutes, and the screen has no resend button.

## Decision

"Forgot password?" sends a link, not a code. The form answers the same way for every address: "If this email belongs to a Tradio account, we have sent it a link…". The link opens `https://tradio.gr/#reset/<token>` (or `/en/#reset/…`, from the page the request came from), where the collector sets a new password. Success signs the account out on every device and says "Your password was reset successfully. Please sign in again." Sign-up keeps the eight-digit code.

## How it works

- The recovery template (`supabase/templates/recovery.html`) links to `{{ .RedirectTo }}#reset/{{ .TokenHash }}`. Auth only honours a `redirect_to` in the allow list (`https://tradio.gr/**`) and falls back to the Site URL otherwise. The token sits in the fragment, so it never reaches a server log or a `Referer`.
- Opening the page spends nothing. The token is verified (`verifyOtp` with `token_hash`) only when the form is sent, so mail scanners and link previews that open the link cannot use it up. It works on any device and browser, unlike the PKCE link of the old link mode.
- The reset runs in a separate Supabase client that stores nothing, so the app's own session (if any) is untouched until the reset succeeds. If the new password is refused (same as the old one), the verified session is kept and the collector can try again without a new email.
- Success calls `signOut({ scope: "global" })`, ending every session of the account, then drops the local one. The token leaves the address once it is spent or refused.

## Abuse protection

- **No account enumeration.** Auth answers an unknown address like a known one. A per-address rate limit (which only a known address can hit) is shown as "sent" too.
- **Client throttle.** After a reset email the resend button counts down 60 seconds and the address is locked.
- **Server limits (hosted Auth, owner approval):** `auth.email.max_frequency` = `60s` (one email per address per minute), `auth.rate_limit.email_sent` = `30` an hour for the project, recovery link lifetime = `otp_expiry` (600 s, shared with sign-up codes). These cap how often Tradio mails any one inbox and how much mail an attacker can trigger in total.
- **Not done (needs a decision):** a CAPTCHA (Cloudflare Turnstile) on sign-up and reset. Auth supports it natively, but it adds a third-party script, a CSP change and a cookie review. Worth it if the email limit is ever hit by abuse.

## Trade-offs

- A link that expires after 10 minutes is short for some inboxes. Raising `otp_expiry` also lengthens sign-up codes.
- The reset page works only on the web. The native app (not released) sends collectors to the web for recovery, as before.
- During the minutes between the client deploy and the template push, a reset email from the old template carries a code the new client no longer asks for. Push the template right after the deploy.

## Rollout

1. Staging: `config push` of the recovery template and the limits (minimal `config.jsonc`, `--workdir` in a scratch directory). Request a reset on a preview build against staging, open the link on another device, set a new password, check that other sessions end.
2. Merge the client (deploys to production), then push the same template and limits to production at once.

## Rollback

Push the old recovery template (`code.html`) and revert the client pull request. Collectors with an open link get "expired" and request a new one.
