# Visual design by Codex, technical work by Claude

19 December 2026 · Owner decision. Amended on 20 December 2026: [Codex may also take technical work](2026-12-20-codex-technical-work.md).

From now on Codex makes the graphics and the visual design of Tradio (Figma or Stitch designs, Recraft assets, styles in code). Claude takes the technical work: database and RPCs, Auth, matching, trades, chat, behaviour of screens, tests, performance, monitoring and hosting. The owner approves designs, merges, deploys and every change to hosted Supabase, Cloudflare or GitHub secrets.

Why: designing directly in code without a reference produced results the owner found unacceptable, and splitting the roles lets each agent work on its own branches without overlapping edits.

Consequences: [the design guide](../design-guide.md) holds Codex's rules and the hand-off. A screen that needs new behaviour ships in two PRs, behaviour first (Claude), then the approved design (Codex). Claude's earlier visual work stays until Codex replaces it.
