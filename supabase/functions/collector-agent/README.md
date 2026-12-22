# collector-agent

Supabase Edge Function behind the Tradio collector assistant (version 7). It is
already deployed in the production Supabase project as `Collector-agent`; this
folder is the source of truth in the repo so the function does not live only in
the dashboard. Merging this code does not deploy it.

## What it does

1. Verifies the caller is a signed-in Tradio user. Platform JWT verification
   (`verify_jwt`) is off for this function; auth is verified in code by calling
   Supabase Auth (`/auth/v1/user`) with the caller's bearer token. Requests
   without a valid user token get `401`.
2. Parses natural-language sticker entry in Greek, Greeklish or English:
   duplicates (`διπλά`, `dipla`, `duplicates`) or missing (`λείπουν`, `leipoun`
   via `λείπ`/`λειπ`, `missing`), plain codes, ranges (`233-236`, capped at
   100) and Euroleague Extra codes (`S250`, `SR250`).
3. Asks which album when an entry has no album, and returns a confirmation
   payload when it does.
4. Falls back to a small Workers AI model
   (`@cf/meta/llama-3.1-8b-instruct-fp8-fast`) for free-text questions, routed
   through the Cloudflare AI Gateway named `tradio-agent` for logs, rate
   limits and guardrails. Workers AI has a free daily allocation (10,000
   Neurons/day at time of writing); on the Workers Free plan calls fail once
   it is exhausted instead of billing.

## Guardrails

- The function never writes to the database and never sends trade proposals
  or chat messages. It returns a structured proposal; the collector confirms
  in the app, and the existing inventory RPC performs the write under the
  user's own permissions (RLS unchanged).
- An album is required before any entry can be confirmed (`needsAlbum`).
- Euroleague 2026-27 is 468 base stickers + 40 Extra (S233-S252 Rare,
  SR233-SR252 Super-Rare), never a bare 508. The system prompt states this
  and tells the model not to invent codes, counts or users.
- Message input is capped at 2,000 characters and model output at 300 tokens.
- No service-role key is used in this function.

## Request

`POST` with the user's Supabase access token:

```http
Authorization: Bearer <user access token>
apikey: <publishable key>
Content-Type: application/json
```

```json
{ "message": "έχω διπλά 12, 45, S250 και 233-236", "album": "euroleague-2026-27" }
```

`album` is optional; omit it when the assistant is opened outside an album
screen and the function will ask.

## Responses

Entry without an album:

```json
{ "ok": true, "version": 7, "needsAlbum": true, "question": "Σε ποιο άλμπουμ;", "kind": "duplicates", "codes": ["S250", "233", "234", "235", "236", "12", "45"] }
```

Entry with an album, ready for the app to show a confirmation card:

```json
{ "ok": true, "version": 7, "userId": "...", "album": "euroleague-2026-27", "kind": "duplicates", "codes": ["S250", "12", "45"], "confirm": true }
```

Free-text question:

```json
{ "ok": true, "version": 7, "userId": "...", "kind": "unknown", "codes": [], "reply": "..." }
```

Errors: `401 unauthorized` (no bearer token), `401 invalid_user` (token is
not a signed-in user, e.g. a publishable key), `400 invalid_json`,
`405 method_not_allowed`.

## Required secrets

Set in Supabase Edge Functions secrets, never in code or in the app:

- `CF_ACCOUNT_ID` — Cloudflare account ID.
- `CF_API_TOKEN` — Cloudflare API token with Workers AI permission
  (`tradio-collector-agent`).

`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`/`SUPABASE_ANON_KEY` are provided
by the Supabase runtime; the request `apikey` header is the fallback.

## Deploying (manual, owner only)

Deploy from the Supabase dashboard editor or the Supabase CLI, keeping
`verify_jwt` off, since auth is verified in code. Nothing in CI deploys this
function.
