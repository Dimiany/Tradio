@AGENTS.md

Those rules apply in full. This file adds only what is specific to Claude and this machine.

## Working with the owner

- Talk to the owner in Greek. Code, commits, pull requests and documents are in English.
- Build behaviour with the existing styles; leave restyling to Codex. Review Codex's pull requests for accessibility, regressions, grants and definer order.
- Merge (merge commit), push to `main` or change a hosted environment only when the owner asks in the current conversation.

## Commands

| Goal | Command |
| --- | --- |
| Checks for this diff, in parallel | `npm run check` (logs in `test-results/check/`) |
| Every local check | `npm run check -- all` |
| One browser spec, with a fresh build | `npm run check -- tests/<name>.spec.ts` |
| One browser spec, `dist/` already built | `PORT=4300 npx playwright test tests/<name>.spec.ts` |
| One unit or database test | `npx tsx --test tests/<name>.test.ts` |
| Fix formatting | `npm run format:fix` |

- `npm run check` compares with your local `origin/main`, so `git fetch` first. It builds in guest mode (`EXPO_PUBLIC_GUEST_MODE=1`), which the browser specs need.
- Docker is not available here. Account specs and Realtime run only in the `Account integration` workflow; report them as untested until it passes.
- A new `*.test.ts` file must be added to `test` or `test:db` in `package.json`, a new account spec to `accounts.yml`.
- If Actions has no minutes left, jobs fail within seconds. Use the local output as evidence and say so.

## Worktrees

- `git fetch && git worktree add C:/src/tradio-wt/<task> -b <branch> origin/main`, then `npm ci --prefer-offline`. Never in the scratchpad, which is wiped.
- Before removing one, copy evidence from `test-results/` to `C:/src/tradio-wt/_evidence/<task>/`. If `(Get-Item <wt>\node_modules -Force).LinkType` shows a junction, unlink it first with `cmd /c rmdir <wt>\node_modules`; otherwise the main checkout's `node_modules` is emptied.

## Machine

- Windows. The Bash tool is Git Bash: forward slashes. Python writes CRLF unless files are opened with `newline=''`.
- Do not read secrets from `.env.local` or `private/`, or paste their contents.
- PGlite needs explicit casts where a parameter's type cannot be inferred (`$2::text is not null`).
- Hosted Supabase commands and project ids are in [supabase/README.md](supabase/README.md); Cloudflare and build variables in [docs/hosting.md](docs/hosting.md). Claude's Cloudflare token is read-only.
