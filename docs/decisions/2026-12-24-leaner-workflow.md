# Leaner documents and checks

24 December 2026. The owner asked for faster changes, tests and deployments and a shorter knowledge base.

**Decision.**

- One command, `npm run check`, picks the checks from the diff and runs them in parallel.
- Pull requests start as drafts. CI skips drafts, because both workflows ran on 78 of the last 80 pushes, about 8 of the 2,000 monthly minutes each time.
- The account workflow runs on broad folders instead of a hand-kept list of files.
- Database tests migrate once per file and copy the result per test. The SEO scans read each page once.
- AGENTS.md and CLAUDE.md keep rules only. Product rules moved to `docs/behaviour.md`, finished plans and reports to `docs/archive/`. The backlog holds open work only.

**Trade-offs.** A draft shows no CI result, so a problem that only Linux or the account stack reveals appears when it is marked ready. Each test runs on a physical copy of a migrated database instead of a fresh migration; the full migration list still runs from zero once per test file.

**Unchanged.** Owner approvals, release order, database rules and test coverage.

**Rollback.** Revert the pull request. No hosted setting changed.
