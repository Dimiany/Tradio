# Codex may also take technical work

20 December 2026 · Owner decision. Amends [Visual design by Codex](2026-12-19-design-by-codex.md).

**Decision.** Codex keeps the visual design and may also take technical tasks (database, RPCs, client modules, tests) that the owner assigns to it. Claude keeps the rest of the technical work.

**How it works.**

- Every task names one agent. Each agent works only on its own branches and worktrees.
- The other agent reviews the pull request before the owner merges: Claude reviews Codex's technical PRs for grants and definer order, tests and release order; Codex may review Claude's screen PRs for visual fit.
- All of [AGENTS.md](../../AGENTS.md) applies to Codex's technical work unchanged, including the release order (staging, verify, production, then the client) and owner approval for every hosted change.
- A screen that needs new behaviour and a new design still ships as two PRs.

**Trade-offs.** Two agents can now deliver technical work in parallel. The cost is review time and the risk of overlapping edits; one agent per task and a review on every PR keep that in check. PGlite cannot catch hosted grant-order mistakes, so the check scripts in `supabase/checks/` stay mandatory for new roles.

**Rollback.** Revert this file and the role lines in AGENTS.md, CLAUDE.md and docs/design-guide.md. Technical PRs from Codex that are already open are finished or reviewed by Claude.
