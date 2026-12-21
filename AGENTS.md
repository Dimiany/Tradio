# Engineering rules for Tradio

These rules apply to every agent working in this repository (Claude, Codex, Muse) and to people. They are short on purpose: each one exists because breaking it has cost the project something. If a rule no longer matches the code, fix the rule in the same pull request.

Tradio (tradio.gr) is a Greek and English web app (Expo, React Native for web) for sticker collectors: keep a collection, find collectors with matching spares and needs, propose trades, chat, meet in person. Postgres (Supabase) is the authority for identity, stock and trades.

## Where things are written

Each fact has one home. Link to it instead of copying it.

| Question                                             | Source                                                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| How the code and the database are organised          | [docs/architecture.md](docs/architecture.md)                                                   |
| What the product must do and how quality is measured | [SPEC.md](SPEC.md)                                                                             |
| What is being worked on                              | [BACKLOG.md](BACKLOG.md), and `gh pr list` for the real state                                  |
| Decisions that override everything else              | [docs/decisions/](docs/decisions/), one dated file per decision                                |
| Visual design and the design-to-code hand-off        | [docs/design-guide.md](docs/design-guide.md)                                                   |
| Hosting, domain, admin site, SEO                     | [docs/hosting.md](docs/hosting.md), [docs/admin.md](docs/admin.md), [docs/seo.md](docs/seo.md) |
| Applying migrations, backups, local Supabase         | [supabase/README.md](supabase/README.md)                                                       |
| Legal texts and open legal questions                 | [docs/legal-review.md](docs/legal-review.md)                                                   |

[IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) and [BUSINESS_PLAN.md](BUSINESS_PLAN.md) record intentions from December 2026. Code, tests and decisions win over them. Check the code before claiming a feature exists.

## Who decides what

- **The owner** approves every merge, deploy, migration on hosted Supabase, Auth setting, Cloudflare setting, GitHub secret and visual design. Merging `main` deploys to production at once.
- **Codex** owns visual design (artwork, layout, colours, styles) and also takes technical tasks the owner assigns to it. **Claude** owns the rest of the technical work (database, RPCs, Auth, screen behaviour, tests, performance, hosting). Every task names one agent; the other agent reviews its pull request before the owner merges, and every rule in this file applies to both. A screen that needs new behaviour and a new design ships in two pull requests: behaviour first with the existing styles, then the approved design. See [the decision](docs/decisions/2026-12-20-codex-technical-work.md).
- Each agent works on its own branches. Never commit to, rebase or push another agent's branch.

## Architecture rules

1. **Postgres is the authority.** Business tables live in schema `private` with row-level security. Clients reach data only through `public` RPCs. The only `public` tables are the Realtime hint tables (`inventory_versions`, `chat_versions`); they carry counters, never content. Every signed-in RPC takes `p_owner` and rejects a caller whose session is not that user (`42501`), which guards against a session switching under a running client. The only RPCs without a session are the two `anon` ones (see Database rules). Stock, reservations, limits, blocks and visibility are enforced in SQL; a client check only gives a better message.
2. **Dependencies point one way:** pure rules → response parsers → RPC and storage modules → hooks → screens. Copy (string) modules are leaves anything may import.
   - Pure modules (`domain.ts`, `preview.ts`, `*Parse.ts` and the like) import no React, no Supabase, no storage, so they are unit-testable under Node.
   - Only RPC modules (`chat.ts`, `trades.ts`, `matching.ts`, …) call `accounts.rpc` or `accounts.auth`. Screens call those modules.
   - Every server response is `unknown` until a `parse*` function has validated it. Throw on a malformed payload; do not cast.
   - The places that break these rules today are listed in [docs/architecture.md](docs/architecture.md#known-deviations). Do not add new ones; fix one when you touch it.
3. **Writes are safe to repeat and safe under races.** Inventory and shelf writes are compare-and-swap on a revision: a stale write returns `PT409`, the client refetches and shows the conflict, and it never replays an uncertain write by itself. Commands that may be retried carry an idempotency key (`p_request`, `p_client_id`). Rows are locked in a fixed order (profiles by `user_id`, inventory by `(user_id, code collate "C")`).
4. **Realtime is a hint.** A change bumps a counter; clients refetch through RPCs on that hint, on resume and on a timer. They reconcile from authoritative state and never trust an event payload.
5. **Strings are translatable.** All user-facing text lives in `*Copy.ts` modules, in English and Greek. Greek is the primary language.
6. **Few dependencies.** One lockfile (`npm ci`, Node 24). A new runtime dependency needs a note in the pull request on maintenance, licence, security and bundle size. Prefer platform APIs.

## Database rules

- **Migrations are immutable once applied anywhere.** Fix forward with a new file `YYYYMMDDHHMMSS_snake_name.sql`. Every migration is additive, keeps installed clients working and states its rollback in the header.
- **Grants:** `revoke all … from public, anon, authenticated`, then grant exactly what is needed. `anon` may execute only `album_spares` (counts) and `submit_contact` (contact form); anything new for `anon` needs a decision record.
- **Security definer functions** set `search_path = ''`, use fully qualified names, read the caller with `private.request_uid()` (not `auth.uid()`), and are owned by a dedicated `nologin noinherit nobypassrls` role with column-level grants. Hosted Postgres silently drops grants made in the wrong order, so follow it exactly: grant the role to `current_user` → grant `create` on the schema → `alter function … owner to` the role → revoke `create` → revoke and grant `execute` → revoke the membership **last**. PGlite runs as superuser and cannot catch a mistake here: add a check in `supabase/checks/` for every new role.
- **Error codes** are the contract with the client. Reuse them: `42501` session, `22023` invalid input, `PT404` not found, `PT409` stale or conflict, `PT410` expired, `PT422` name not allowed, `PT428` alias or terms missing, `PT429` rate limit.
- **Catalogue data** is generated. Edit `catalogue/<id>.{json,csv}`, run `npm run catalogue`, write the upsert with `npx tsx scripts/catalogue.ts --sql <name> <album>`. Never edit `src/catalogue.generated.ts`; never drop codes.
- **Every migration gets a row in `supabase/checks/rollout_status.sql`** (version and a check that it is installed); `tests/policies.test.ts` fails if one is missing.
- **Release order:** migration on staging, verify, then production (owner approval for both), and only then merge the client that needs it. Never reset a shared database. Never use an administrative key to make a failing permission test pass.

## Change workflow

1. **One behaviour per branch**, in its own worktree, from current `origin/main`. State the acceptance test before writing code. Reproduce a bug before fixing it.
2. **Check the real state first:** `git status`, current branch, `gh pr list`, `git log origin/main`. Other agents work in parallel and BACKLOG.md can lag.
3. **Test what you changed** (commands in [CLAUDE.md](CLAUDE.md#commands)):

   | Change                               | Run                                                                               |
   | ------------------------------------ | --------------------------------------------------------------------------------- |
   | Copy or one-line text                | typecheck, unit tests, the one spec for that screen                               |
   | Pure rule or parser                  | typecheck, unit tests with a new case                                             |
   | Screen behaviour, layout, navigation | typecheck, unit tests, guest web build, full Playwright suite                     |
   | SQL                                  | `test:db` with a third account and `anon`; a check script for new roles or grants |
   | Account or RPC client code           | the above plus the account workflow (local Supabase)                              |

4. **Evidence, not claims.** Nothing is "done" without CI run ids or the exact local commands and their result, plus screenshots for visual changes. When Actions has no minutes left, run the same checks locally and say so. Name what you did not test (native, hosted Realtime, real email, Google).
5. **Pull request** with summary, evidence and, for migrations, the rollback. The owner merges, with a merge commit.

## Product and data boundaries

- **Visitors and search engines see no collector, inventory or alias.** Public pages show catalogue facts and anonymous counts only.
- **Areas** are a country or a city from the fixed list, saved only with consent. No GPS, no addresses.
- **No age limit.** Do not add an age gate; questions about minors go to the legal review.
- **Brand Tradio**, independent of package names and album ids (unchanged). Original artwork only, no publisher, league or club marks. Sticker names as printed. The non-affiliation statement stays in the terms and the footer.
- **Privacy text follows the code.** A change to what data is processed updates `src/legalCopy.ts` (en and el) in the same pull request.
- **Third-party code:** the web app loads only Google Identity (after cookie consent) and the Cloudflare Web Analytics beacon, both listed in the CSP in `public/_headers`. Anything else needs an owner decision and a CSP change.
- **Secrets** never enter Git, bundles, logs, prompts or screenshots. Client configuration (`EXPO_PUBLIC_*`) is public by design. Keep emails, tokens, exact places and personal data out of fixtures and evidence; use synthetic data and disposable stacks for destructive tests.
- **Accessibility is a requirement:** contrast ≥ 4.5:1, touch targets ≥ 44 px, visible focus, screen-reader labels on icon buttons, text as well as colour for missing/have/duplicate, no mid-word breaks in Greek at 320 px.
- **Matching and trade rules worth testing:** spares = max(0, quantity − 1 − reserved); each trade direction computed on its own; ranking mutual first, then gaps filled for the viewer, rating, distance band; copies per code conserved across every settlement; two racing accepts never use one spare twice; blocks and a third account always tested.
