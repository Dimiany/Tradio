# Web hosting and the tradio.gr domain

The web app is a static export (`npm run build:web` → `dist/`). It uses hash routes (`#trades`, `#chat/<id>`), so the host needs no rewrite rules. The plan picks Cloudflare static hosting. Supabase keeps the database, Auth and Realtime.

## 1. Cloudflare Pages project

1. Cloudflare dashboard → Workers & Pages → Create → Pages → connect the GitHub repository.
2. Production branch: `main`. Build command: `npm ci && npm run build:web`. Output directory: `dist`.
3. Environment variables (Production and Preview):
   - `NODE_VERSION=24`
   - `EXPO_PUBLIC_SUPABASE_URL`: the production project URL
   - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the publishable key only. Never a secret or service-role key.
   - `EXPO_PUBLIC_AUTH_EMAIL_MODE=link`
4. Use a separate Supabase project for Preview deployments (staging). Previews must never point at production data.
5. Apply all migrations to the Supabase project before the first deployment that points at it. See [Applying migrations to a hosted project](../supabase/README.md#applying-migrations-to-a-hosted-project).

`public/_headers` is copied into `dist/` and sets the Content Security Policy and other security headers, plus long caching for hashed bundles. Once the production project is fixed, narrow `connect-src` from `*.supabase.co` to that project's host.

## 2. Domain

1. Add `tradio.gr` as a site in Cloudflare (Free plan). Cloudflare shows two nameservers.
2. At the .gr registrar, replace the domain's nameservers with those two. Delegation usually takes minutes to hours.
3. Pages project → Custom domains → add `tradio.gr`, then `www.tradio.gr`. Cloudflare creates the DNS records and the TLS certificates.
4. Redirect `www` to the apex domain with a Cloudflare redirect rule: `www.tradio.gr/*` → `https://tradio.gr/${1}`, status 301.
5. SSL/TLS: mode Full (strict), Always Use HTTPS on. Enable HSTS only after HTTPS works on both hosts. `_headers` already sends it for the app.

## 3. Supabase Auth

Authentication → URL Configuration on the production project:

- Site URL: `https://tradio.gr`. Email confirmation and recovery links land here, because the app sets no `redirectTo`.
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
- Sign-up and recovery emails come from `no-reply@tradio.gr` and their links open `https://tradio.gr`.
- The terms still say the app is unofficial and not affiliated with any league, club or publisher.
