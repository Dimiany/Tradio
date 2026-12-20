@AGENTS.md

The rules above apply to Claude in full. This file adds only what Claude needs day to day: language, local setup, commands and the hosted environments. The code map is in [docs/architecture.md](docs/architecture.md).

## Working with the owner

- Talk to the owner in Greek. Code, commits, pull requests and documents are in English.
- Codex does the visual design and the technical tasks the owner gives it; Claude does the rest of the technical work (see AGENTS.md). Build behaviour with the existing styles and leave restyling to Codex. Review Codex's visual pull requests for accessibility and regressions, and its technical pull requests as you would your own: grants and definer order, `test:db` with a third account and `anon`, a check script for new roles, and the release order.
- Before proposing a merge or a migration, check `gh pr list`, `gh pr checks <n>` and `git log origin/main`. Merge (merge commit) or push to `main` only when the owner asks for it in the current conversation.
- When a decision is made, record it in `docs/decisions/YYYY-MM-DD-<topic>.md` (decision, trade-offs, rollback) and update the rule or the architecture page it changes.

## Worktrees

- One task, one branch, one worktree: `git fetch`, `git worktree add C:/src/tradio-wt/<task-id> -b <branch> origin/main`, `npm ci`. Never in the scratchpad: a restart wipes it.
- Keep evidence in the worktree's `test-results/` and copy it to `C:/src/tradio-wt/_evidence/<task-id>/` before removing the worktree.
- Before `git worktree remove`, check `(Get-Item <wt>\node_modules -Force).LinkType`. If it is a junction, remove only the link first (`cmd /c rmdir <wt>\node_modules`), or the main checkout's `node_modules` is emptied.

## Commands

| Check     | Command                                                                                    | Notes                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Types     | `npm run typecheck`                                                                        | `strict` + `noUncheckedIndexedAccess`; covers `src`, `tests`, `scripts`, `admin`                                               |
| Format    | `npm run format`                                                                           | Prettier check only; fix with `npx prettier --write <files>`                                                                   |
| Unit      | `npm test`                                                                                 | `tests/domain.test.ts`, `tests/publicStats.test.ts` (pure modules, guest fixtures)                                             |
| Database  | `npm run test:db`                                                                          | Every migration in in-memory PGlite with simulated `auth`, roles and Storage; no Docker                                        |
| Web build | `npm run build:web`                                                                        | Then `scripts/seo.mjs` and `scripts/pwa.mjs` run. Guest suites need `EXPO_PUBLIC_GUEST_MODE=1 npm run build:web`               |
| Browser   | `npm run test:e2e`                                                                         | Playwright against `dist/` on port 4173. Account specs skip unless `LOCAL_ACCOUNTS_TEST=1` against a disposable local Supabase |
| One spec  | `npx playwright test tests/<name>.spec.ts`                                                 |                                                                                                                                |
| Admin     | `npm run build:admin`, then `node tests/admin-browser.mjs`                                 |                                                                                                                                |
| Catalogue | `npm run catalogue`; `npx tsx scripts/catalogue.ts --sql <YYYYMMDDHHMMSS_name> <album>...` |                                                                                                                                |

CI: `checks.yml` runs gitleaks, `npm audit --audit-level=high`, format, typecheck, unit, guest build and e2e (skipped for Markdown and `docs/` only). `accounts.yml` runs `test:db`, a real local Supabase stack and the account specs, only on pull requests that touch its path list. When you add a file that calls RPCs or Auth, add it to that list. The repository is private with 2,000 Actions minutes a month and no payment method; when the minutes run out, jobs fail within seconds and local runs are the evidence. Docker and the Supabase CLI stack are not available on this machine: report account and Realtime flows as untested unless they actually ran.

## Build variables

| Variable                                                           | Effect                                                                                       |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Account backend; without them the app has no accounts                                        |
| `EXPO_PUBLIC_AUTH_EMAIL_MODE`                                      | `code` (8-digit codes, production) or `link` (hosted email links)                            |
| `EXPO_PUBLIC_AUTH_GOOGLE`                                          | `1` shows Google sign-in on the web (provider must be enabled in Auth)                       |
| `EXPO_PUBLIC_VAPID_PUBLIC_KEY`                                     | Web Push public key; builds against production Supabase default to the key in `src/push.ts`  |
| `EXPO_PUBLIC_GUEST_MODE`                                           | `1` lets signed-out visitors use the app locally and loads the demo albums; test builds only |

## Hosted environments

- **Web:** Cloudflare Worker `tradio` (static assets, `wrangler.jsonc`) builds `main` and deploys it to https://tradio.gr. Other branches get preview builds that use production Supabase; their result appears only as a GitHub check. The admin site is a separate Worker, `tradio-admin` ([docs/admin.md](docs/admin.md)). Build variables are set by the owner in the Cloudflare dashboard. Claude's Cloudflare token is read-only.
- **Supabase:** production `zztwmvjrddrvnxcpnvba` (Frankfurt), staging `bdbvleiixcpfplpuyepx` (the CLI link).
  - Apply migrations: `npx supabase db push --remote[=<ref>]`. Production also needs `-p` with the password from `$HOME/.tradio-production-db-password`. Never print it.
  - Read state: `npx supabase db query --remote[=<ref>] -f <file>`. `--read-only` hides rows of `private.*` behind RLS, so use plain `select` statements without it.
  - Auth settings: `config diff`, then `config push --remote=<ref> --workdir <scratch dir> --yes`, with a minimal `supabase/config.jsonc` that declares only the properties to change. Secrets go in as `env(NAME)` read from files under `$HOME` (Google: `.tradio-google-oauth-secret`, Resend: `.tradio-resend-api-key`).
  - Every hosted change needs the owner's approval first.
- **Auth today:** email and password (8+ characters with a letter, a digit and a symbol; Auth itself checks `letters_digits`, the app adds the symbol) with 8-digit email codes, and Google on the web (production only). Site URL `https://tradio.gr`, redirects `https://tradio.gr/**`. Mail goes out through Resend SMTP as `Tradio <no-reply@tradio.gr>`. The `info@tradio.gr` mailbox is hosted at Papaki.
- **Backups:** `.github/workflows/backup.yml` dumps both projects daily, encrypted. The owner sets GitHub secrets.

## Machine notes

- The shell is Windows. The Bash tool is Git Bash: use forward slashes and repo-relative paths. Python writes CRLF unless files are opened with `newline=''`.
- Port 4173 may be taken; pick another for ad-hoc servers.
- `.env.local`, `private/`, `dist/` and `test-results/` are ignored and may hold local data. Do not read secrets from them or paste their contents.
- PGlite tests need explicit casts on parameters whose type cannot be inferred (`$2::text is not null`). Indexed access needs non-null handling to pass `typecheck`.
