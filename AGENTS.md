# Engineering rules for Tradio

For every agent (Claude, Codex, Muse) and person working here. If a rule no longer matches the code, fix it in the same pull request.

Tradio (tradio.gr) is a Greek and English web app (Expo, React Native for web) where sticker collectors keep a collection, find matching collectors, propose trades, chat and meet. Postgres (Supabase) is the authority for identity, stock and trades.

## Read only what the task needs

| Task | Read |
| --- | --- |
| Any code | This file, then the files you change |
| Find your way in code or database | [docs/architecture.md](docs/architecture.md) |
| Rules of trades, chat, matching, accounts | [docs/behaviour.md](docs/behaviour.md) |
| Migration, hosted Supabase, backups | [supabase/README.md](supabase/README.md) |
| Visual design | [docs/design-guide.md](docs/design-guide.md) |
| Hosting, admin site, SEO | [docs/hosting.md](docs/hosting.md), [docs/admin.md](docs/admin.md), [docs/seo.md](docs/seo.md) |
| Requirements, open tasks | [SPEC.md](SPEC.md), [BACKLOG.md](BACKLOG.md) |
| Why something is the way it is | The matching file in [docs/decisions/](docs/decisions/) |

Skip [docs/archive/](docs/archive/): it is history.

## Who decides

- **The owner** approves every merge, deploy, hosted migration, Auth or Cloudflare setting, GitHub secret and visual design. Merging `main` deploys to production at once.
- **Codex** owns visual design and takes technical tasks the owner assigns. **Claude** owns the rest. One agent per task; the other reviews before the owner merges.
- Never commit to, rebase or push another agent's branch.
- New behaviour plus new design is two pull requests: behaviour first with existing styles, then the design.

## Workflow

1. Check the real state: `git status`, `gh pr list`, `git log origin/main`. Work in your own worktree and branch from `origin/main`, one behaviour each.
2. Reproduce a bug before fixing it. State the acceptance test before writing code.
3. While working, run the single test you need. Before a push, run **`npm run check`**: it picks the checks from your diff and runs them in parallel. For a copy or one-line change, name the spec instead: `npm run check -- tests/<screen>.spec.ts`.
4. Open the pull request as a **draft**. Drafts use no Actions minutes; mark it ready when `npm run check` passes. Batch fixes into one push: each push to a ready pull request costs about 8 of the 2,000 monthly minutes.
5. Describe the change, the evidence (check output or CI run ids; screenshots for visual changes), what you did not test and, for migrations, the rollback. Nothing is done without evidence.
6. Documentation changes only when a fact in it changed. Record a decision only when it has a trade-off someone may question later: `docs/decisions/YYYY-MM-DD-<topic>.md` with decision, trade-offs, rollback, under 200 words.

## Architecture

1. **Clients reach data only through `public` RPCs.** Business tables live in `private` with RLS. The only `public` tables are the Realtime counters `inventory_versions` and `chat_versions`. Every signed-in RPC takes `p_owner` and rejects another session's user (`42501`). Stock, limits, blocks and visibility are enforced in SQL; client checks only improve the message.
2. **Dependencies point one way:** pure rules → parsers (`*Parse.ts`) → RPC and storage modules → hooks → screens. Pure modules import no React, Supabase or storage. Only RPC modules call `accounts.rpc` or `accounts.auth`. A server response is `unknown` until a `parse*` function validates it; throw, do not cast.
3. **Writes survive repeats and races.** Inventory and shelf writes compare-and-swap on a revision: stale returns `PT409`, the client refetches and never replays an uncertain write. Retryable commands carry an idempotency key (`p_request`, `p_client_id`). Lock rows in order: profiles by `user_id`, then inventory by `(user_id, code collate "C")`.
4. **Realtime is a hint.** Refetch through RPCs on a hint, on resume and on a timer. Never trust an event payload.
5. **User-facing text lives in `*Copy.ts`**, Greek (primary) and English.
6. **Prefer platform APIs.** A new runtime dependency needs a note on maintenance, licence, security and size.

## Database

- **Migrations are immutable once applied anywhere.** Fix forward with `YYYYMMDDHHMMSS_snake_name.sql`: additive, compatible with installed clients, rollback in the header, and a row in `supabase/checks/rollout_status.sql` (a test enforces it).
- **Release order:** staging, verify, production, then merge the client that needs it. Never reset a shared database or use an administrative key to make a permission test pass.
- **Grants:** revoke all from `public, anon, authenticated`, then grant what is needed. `anon` may execute only `album_spares` and `submit_contact`; more needs a decision.
- **Security definer functions:** `set search_path = ''`, qualified names, caller from `private.request_uid()`, owned by a dedicated `nologin noinherit nobypassrls` role with column grants. Hosted Postgres silently drops grants made in the wrong order, and PGlite cannot catch it. Follow exactly: grant the role to `current_user` → grant `create` on the schema → `alter function … owner to` → revoke `create` → revoke and grant `execute` → revoke the membership **last**. Add a check in `supabase/checks/` for each new role.
- **Error codes:** `42501` session, `22023` invalid input, `PT404` not found, `PT409` stale or conflict, `PT410` expired, `PT422` name not allowed, `PT428` alias or terms missing, `PT429` rate limit.
- **Catalogue:** edit `catalogue/<id>.{json,csv}`, run `npm run catalogue`, then `npx tsx scripts/catalogue.ts --sql <name> <album>`. Never edit `src/catalogue.generated.ts` or drop codes.
- **Always test** a third account, `anon` and blocks. For trades: spares = max(0, quantity − 1 − reserved), copies per code are conserved, and two racing accepts never use one spare twice.

## Product boundaries

- **Visitors and search engines see no collector, inventory or alias**, only catalogue facts and anonymous counts.
- Areas are a country or city from the fixed list, saved with consent. No GPS, no addresses.
- No age gate. Questions about minors go to the [legal review](docs/legal-review.md).
- Original artwork only; no publisher, league or club marks. Sticker names as printed. Keep the non-affiliation statement in the terms and footer. Package name and album ids never change.
- A change in what data is processed updates `src/legalCopy.ts` (el and en) in the same pull request.
- Third-party code in the web app: only Google Identity (after cookie consent) and the Cloudflare beacon. Anything else needs an owner decision and a CSP change in `public/_headers`.
- Secrets and personal data never enter Git, bundles, logs, prompts, fixtures or screenshots. `EXPO_PUBLIC_*` values are public.
- Accessibility is a requirement: contrast ≥ 4.5:1, targets ≥ 44 px, visible focus, labels on icon buttons, text as well as colour for state, no mid-word breaks in Greek at 320 px.
