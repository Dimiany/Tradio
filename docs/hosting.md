# Web hosting and the tradio.gr domain

## 1. Cloudflare Worker

Cloudflare builds the **tradio** Worker from GitHub. Each merge to `main` deploys immediately to https://tradio.gr. Other branches get preview builds. [wrangler.jsonc](../wrangler.jsonc) points at static assets in `dist/` with no Worker script. Keep the empty `previews` block for `wrangler preview`. Hash routes need no server rewrites.

Use Node 24, `npm ci` and `npm run build:web`. Set build variables in the Worker dashboard: Settings → Build has a **Production** tab (branch `main`, `npx wrangler deploy`) and a **Previews Base** tab (every other branch, `npx wrangler preview`). Each tab has its own **Variables and secrets**; a preview build does not inherit the production ones. A preview is served at `https://<branch-slug>-tradio.<account>.workers.dev`. Its build result shows in the GitHub check **Workers Builds: tradio** on the commit, not in the Worker's build list. A branch push without a new commit starts no build.

Previews use the production Supabase project because the CSP and the staging Auth settings (Site URL, email codes, Google) are not ready for them yet. Accounts created from a preview are real production accounts: use your own test identities. Point previews to staging once a separate `tradio-staging` Worker exists.

| Variable                             | Production                               | Previews Base                               |
| ------------------------------------ | ---------------------------------------- | ------------------------------------------- |
| EXPO_PUBLIC_SUPABASE_URL             | https://zztwmvjrddrvnxcpnvba.supabase.co | same as production                          |
| EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Production publishable key               | same as production                          |
| EXPO_PUBLIC_AUTH_EMAIL_MODE          | code                                     | code                                        |
| EXPO_PUBLIC_AUTH_GOOGLE              | 1                                        | unset (Google cannot return to workers.dev) |
| NODE_VERSION                         | 24                                       | 24                                          |

`EXPO_PUBLIC_VAPID_PUBLIC_KEY` and `EXPO_PUBLIC_COLLECTOR_AGENT` are optional overrides: builds against production Supabase default to the key in `src/push.ts` and to the assistant being on.

All client variables are public. Keep guest mode off and secrets out of builds. With owner approval, [apply migrations](../supabase/README.md#applying-migrations-to-a-hosted-project) to staging, verify, then apply to production before merging dependent code.

Expo copies `public/_headers` into the export. Auth and RPC calls use HTTPS and inventory and chat subscriptions use WSS on the two listed hosts. Google sign-in either navigates via Supabase and returns to the current origin at / for the PKCE exchange, or, after cookie consent, uses the embedded Google Identity button; the CSP allows `accounts.google.com/gsi` for that button only. The Cloudflare Web Analytics beacon is allowed as well (`static.cloudflareinsights.com`, `cloudflareinsights.com`). Keep local Supabase permissions confined to local tests.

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
