# Web hosting and the tradio.gr domain

## 1. Cloudflare Worker

Cloudflare builds the **tradio** Worker from GitHub. Each merge to `main` deploys immediately to https://tradio.gr. Other branches get preview builds. [wrangler.jsonc](../wrangler.jsonc) points at static assets in `dist/` with no Worker script. Keep the empty `previews` block for `wrangler preview`. Hash routes need no server rewrites.

Use Node 24, `npm ci` and `npm run build:web`. Set build variables in the Worker dashboard: Settings → Build has a **Production** tab (branch `main`, `npx wrangler deploy`) and a **Previews Base** tab (every other branch, `npx wrangler preview`). Each tab has its own **Variables and secrets**; a preview build does not inherit the production ones. A preview is served at `https://<branch-slug>-tradio.<account>.workers.dev`. Its build result shows in the GitHub check **Workers Builds: tradio** on the commit, not in the Worker's build list. A branch push without a new commit starts no build.

Previews use the production Supabase project because the CSP and the staging Auth settings (Site URL, email codes, Google) are not ready for them yet. Accounts created from a preview are real production accounts: use your own test identities. Point previews to staging once a separate `tradio-staging` Worker exists.

| Variable | Production | Previews Base |
| --- | --- | --- |
| EXPO_PUBLIC_SUPABASE_URL | https://zztwmvjrddrvnxcpnvba.supabase.co | same as production |
| EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Production publishable key | same as production |
| EXPO_PUBLIC_AUTH_EMAIL_MODE | code | code |
| EXPO_PUBLIC_AUTH_GOOGLE | 1 | unset (Google cannot return to workers.dev) |
| NODE_VERSION | 24 | 24 |

All client variables are public. Keep guest mode off and secrets out of builds. With owner approval, [apply migrations](../supabase/README.md#applying-migrations-to-a-hosted-project) to staging, verify, then apply to production before merging dependent code.

Expo copies `public/_headers` into the export. Auth and RPC calls use HTTPS and inventory and chat subscriptions use WSS on the two listed hosts. Google sign-in navigates via Supabase and returns to the current origin at / for PKCE exchange. It needs no Google connection in the CSP. Keep local Supabase permissions confined to local tests.

## 2. Domain

1. Add `tradio.gr` as a site in Cloudflare (Free plan). Cloudflare shows two nameservers.
2. At the .gr registrar, replace the domain's nameservers with those two. Delegation usually takes minutes to hours.
3. Worker settings → Domains & Routes → Custom Domain → add `tradio.gr`, then `www.tradio.gr`. Cloudflare creates the DNS records and the TLS certificates.
4. Redirect `www` to the apex domain with a Cloudflare redirect rule: `www.tradio.gr/*` → `https://tradio.gr/${1}`, status 301.
5. SSL/TLS: mode Full (strict), Always Use HTTPS on. Enable HSTS only after HTTPS works on both hosts. `_headers` already sends it for the app.

## 3. Supabase Auth

Authentication → URL Configuration on the production project:

- Site URL: `https://tradio.gr`. Email verification uses eight-digit codes.
- Redirect URLs: `https://tradio.gr/**`. Keep `http://localhost:8081/**` only on the staging project.

## 4. Email from the domain

The default Supabase sender only delivers to team members. Before inviting testers:

1. Pick an SMTP provider (for example Resend, Postmark or Amazon SES) and verify `tradio.gr` with it. Add the SPF, DKIM and return-path records it lists in Cloudflare DNS.
2. Add a DMARC record, starting with monitoring only: `_dmarc.tradio.gr TXT "v=DMARC1; p=none; rua=mailto:<mailbox>"`.
3. Supabase → Authentication → SMTP Settings: sender `no-reply@tradio.gr`, sender name `Tradio`, then the provider's host, port, user and password. These are secrets: enter them only in the dashboard.
4. To receive mail at the domain (for example `support@tradio.gr`), use Cloudflare Email Routing to forward it to an existing mailbox.

## 5. Checks after go-live

- `https://tradio.gr` loads, `https://www.tradio.gr` redirects, and `http://` upgrades to HTTPS.
- The browser console shows no CSP violations when you sign in, open Trades and Chat, and wait for a Realtime update.
- Sign-up and recovery emails come from `no-reply@tradio.gr` and the codes work on the site.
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
