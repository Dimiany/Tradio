# Web hosting and the tradio.gr domain

## 1. Cloudflare Worker

The owner must complete this cutover. Until then old previews can still use production. Both Workers serve static Expo assets with hash routes and a real 404. Merging main deploys immediately to https://tradio.gr.

### S-07 cutover (owner)

1. In Workers & Pages > tradio > Settings > Build > [Branch control](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/), keep main and disable Enable Preview Builds. Remove production variables from Previews Base. Retire existing branch previews and check their URLs no longer serve the app. Close old tabs and clear site data on old preview origins. Keep production domains, build variables and deploy command unchanged.
2. Connect the same GitHub repository to a new Worker named `tradio-staging`. Select root `staging` so [its Wrangler file](../staging/wrangler.jsonc) is discovered. Use main once it contains this change. For pre-merge verification use the PR branch as the initial branch, then switch to main after merge. Keep workers.dev enabled, with no custom domain or production routes. Configure before the first deployment.
3. For staging use build command `cd .. && npm ci && npm run build:web`, deploy command `npx wrangler deploy`, preview command `npx wrangler preview` (commands start in the configured root). Enable preview builds for trusted branches containing this configuration. Set **build** variables independently in Production (stable staging) and Previews Base (branch builds). Both columns below use Node 24. Leave guest mode off.

| Variable | tradio Production | tradio-staging both tabs |
| --- | --- | --- |
| NODE_VERSION | 24 | 24 |
| TRADIO_TARGET | unset | staging |
| EXPO_PUBLIC_SUPABASE_URL | https://zztwmvjrddrvnxcpnvba.supabase.co | https://bdbvleiixcpfplpuyepx.supabase.co |
| EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY | production publishable key | staging publishable key |
| EXPO_PUBLIC_AUTH_GOOGLE | 1 | unset |

4. Copy the publishable key from the matching Supabase project. Never use a secret or service role key. The build checks the key prefix only. [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) provides WORKERS_CI_BRANCH. A non-main build with production settings intentionally fails, including on the old tradio preview job.
5. Configure staging Auth below. Verify the stable URL and a fresh branch URL from **Workers Builds: tradio-staging**. Check the response CSP, Auth and RPC requests and Realtime socket for staging only. Test signup, recovery and chat with disposable staging identities. Confirm production still uses only its own project. On failure disable staging builds and withdraw affected previews. Keep production previews off.

`EXPO_PUBLIC_VAPID_PUBLIC_KEY` and `EXPO_PUBLIC_COLLECTOR_AGENT` are optional overrides: builds against production or staging Supabase default to that project's key in `src/push.ts` and to the assistant being on.

All client variables are public. Keep guest mode off and secrets out of builds. With owner approval, [apply migrations](../supabase/README.md#applying-migrations-to-a-hosted-project) to staging, verify, then apply to production before merging dependent code.

Expo copies `public/_headers` into the export. Auth and RPC calls use HTTPS and inventory and chat subscriptions use WSS on the single project host selected by scripts/web-target.mjs. After cookie consent, Google sign-in uses the embedded Google Identity button. Otherwise `tradio.gr` navigates to Google and receives an ID token at `/`, so Google names `tradio.gr`; this needs `https://tradio.gr/` under Authorized redirect URIs of the Google OAuth client. Origins outside `identityOrigins` navigate via Supabase and return at / for the PKCE exchange; the CSP allows `accounts.google.com/gsi` for that button only. The Cloudflare Web Analytics beacon is allowed as well (`static.cloudflareinsights.com`, `cloudflareinsights.com`). Keep local Supabase permissions confined to local tests.

## 2. Domain

1. Add `tradio.gr` as a site in Cloudflare (Free plan). Cloudflare shows two nameservers.
2. At the .gr registrar, replace the domain's nameservers with those two. Delegation usually takes minutes to hours.
3. Worker settings → Domains & Routes → Custom Domain → add `tradio.gr`, then `www.tradio.gr`. Cloudflare creates the DNS records and the TLS certificates.
4. Redirect `www` to the apex domain with a Cloudflare redirect rule: `www.tradio.gr/*` → `https://tradio.gr/${1}`, status 301.
5. SSL/TLS: mode Full (strict), Always Use HTTPS on. Enable HSTS only after HTTPS works on both hosts. `_headers` already sends it for the app.

## 3. Supabase Auth

Authentication → URL Configuration on the production project:

- Site URL: `https://tradio.gr`. Follow the [confirmation link rollout](../supabase/README.md#sign-up-link-rollout) when replacing codes. After the rollout omit EXPO_PUBLIC_AUTH_EMAIL_MODE from both Workers and local development. Earlier code settings apply only to old clients.
- Redirect URLs: `https://tradio.gr/**`. Keep `http://localhost:8081/**` only on the staging project.

On **staging only** (`bdbvleiixcpfplpuyepx`), replace <account> with the actual workers.dev subdomain:

- Site URL `https://tradio-staging.<account>.workers.dev`. Allow `https://tradio-staging.<account>.workers.dev/**`, `http://localhost:8081/**` and the exact trusted preview origins with `/**`. For trusted branches matching the observed naming convention, [Supabase patterns](https://supabase.com/docs/guides/auth/redirect-urls) also support `https://*-tradio-staging.<account>.workers.dev/**`. Check the actual branch hostname first. Never allow all workers.dev.
- Verify email confirmation, email link expiry 86400 seconds, minimum eight characters with letters and digits, SMTP and templates below. Recovery uses RedirectTo, so check that the reset link opens the initiating origin. Leave Google off for previews. Optional stable staging Google needs a separate OAuth client and `https://bdbvleiixcpfplpuyepx.supabase.co/auth/v1/callback` before enabling the build flag.

## 4. Email from the domain

Live since 17 December 2026 on staging and production:

- Account emails go through Resend SMTP (`smtp.resend.com:465`, user `resend`, EU region) as `Tradio <no-reply@tradio.gr>`. Resend's DNS records sit on `send`, `rsend` and `resend._domainkey`. The API key is pushed to Auth as `env(...)` from a file outside the repository; it never goes into Git or chat.
- Templates are pushed with `config push`: `supabase/templates/confirm.html` (sign-up link) and `supabase/templates/recovery.html` (reset link to `#reset/<token>`, see the [decision](decisions/2026-12-23-password-reset-link.md)).
- The `info@tradio.gr` mailbox is hosted at Papaki (root MX and SPF).
- Still to do: a DMARC record, starting with monitoring only (`_dmarc.tradio.gr TXT "v=DMARC1; p=none; rua=mailto:<mailbox>"`), later BIMI.

## 5. Checks after go-live

- `https://tradio.gr` loads, `https://www.tradio.gr` redirects, and `http://` upgrades to HTTPS.
- The browser console shows no CSP violations when you sign in, open Trades and Chat, and wait for a Realtime update.
- Sign-up and recovery emails come from `no-reply@tradio.gr`; the sign-up link and the reset link work on the site.
- The terms still say the app is unofficial and not affiliated with any league, club or publisher.

## 6. Emergency service worker removal

If a faulty worker breaks launch, publish the following replacement at the **same**
`/sw.js` URL and scope. In the same release replace `public/register-worker.js`
with a no-op comment so new visits stop registering it. Keep both URLs available
with revalidation, including for devices returning after a long absence. Deleting
the file alone leaves installed workers in place.

```js
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        for (const key of await caches.keys()) {
          if (key.startsWith("tradio-shell-")) await caches.delete(key);
        }
      } finally {
        await self.registration.unregister();
      }
    })(),
  );
});
```

This version has no fetch handler. It takes effect on the next successful
worker update. Ask affected users to reconnect and reopen the app. Avoid
forcing a reload during unsaved edits. Verify the registration and Tradio
shell caches disappear, other storage is intact and online sign-in loads.
Offline launch is unavailable during recovery. After testing the fix against
an existing installation, restore registration and the corrected worker with
a fresh shell cache version together.
