# Collector agent pilot

23 December 2026. The owner asked for an assistant over albums and stickers and handed the pilot from Codex to Claude on the same branch (PR #182).

**Decision.** A pilot visible only to the owner's account, behind the build flag `EXPO_PUBLIC_COLLECTOR_AGENT` and the server setting `COLLECTOR_AGENT_OWNER_ID`.

- Declarations ("duplicates S250 ×2, 233–236", "μου λείπουν …") are parsed without a model. The Edge Function `collector-agent` checks every code against the album's catalogue in the database (`collector_agent_catalogue`, role `collector_agent_reader`, read-only) and returns a proposal. Unknown codes are listed and block confirmation.
- The function never writes. The app saves a proposal only after the collector confirms it, through `commit_collection` with its revision check. No service-role key is used anywhere in the path.
- Simple modes stay honest: a duplicates proposal sets spare copies in a duplicates-only list, a missing proposal adds codes to a missing-only list. An album that already tracks in another mode refuses the proposal.
- Free-form questions go to Cloudflare Workers AI (`@cf/meta/llama-3.1-8b-instruct-fp8-fast`) through the AI Gateway `tradio-agent` with payload logging, cache and retries off. The model receives the question, the locale and catalogue counts and printed Extra codes for the selected album. It has no tools; its reply is shown as plain text.
- A budget Worker (`tradio-agent-budget`, one SQLite Durable Object) reserves each model call: 20 per collector per UTC day, 200 in total per day, 2,000 per month. It stores only counters under an HMAC of the account id keyed with a secret the Worker does not hold.

**Trade-offs.** Workers AI is a new processor of collector text; the privacy notice (`src/legalCopy.ts`, el and en) says so. An 8B model is weak in Greek and may be wrong about facts not supplied; it is limited to catalogue questions and cannot act. The Edge Function runs with legacy JWT verification off and checks the session itself with Supabase Auth. The printed Extra codes are written into the migration for Euroleague 2026-27 only; `tests/policies.test.ts` compares them with `displayCode`, and a future album with printed codes needs the catalogue generator to emit them.

**Cost.** Workers AI on Workers Free is limited to 10,000 Neurons a day and cannot be charged. Durable Objects with SQLite storage are included in Workers Free. On Workers Paid both can incur charges; confirm the plan before enabling the model.

**Rollout.** Each step needs the owner's approval: migration on staging, then production; secrets `COLLECTOR_AGENT_OWNER_ID`, `COLLECTOR_AGENT_BUDGET_URL`, `COLLECTOR_AGENT_BUDGET_TOKEN`, `COLLECTOR_AGENT_SUBJECT_KEY`; deploy of the budget Worker; deploy of the lowercase function `collector-agent` and removal of the manually deployed `Collector-agent`; the build flag in Cloudflare.

**Done on 23 December 2026.** With the owner's approval: the migration and the lowercase function on staging and production, and the pilot account on each (a synthetic account on staging, the owner's on production). Tested on staging in a browser with a real session: cancelling wrote nothing; confirming duplicates and missing stickers saved them and they remained after a reload; an unknown code offered no confirmation; a missing list was refused in a duplicates-only album. Not yet tested with a real session on production. Open, each for the owner to decide: the build flag, visual approval and merge, removal of the old `Collector-agent`, and the budget Worker.

**Rollback.** Turn the build flag off and clear `COLLECTOR_AGENT_OWNER_ID`, which makes the function answer 403. Then revoke execute on `public.collector_agent_catalogue` if needed. The `printed_code` column can stay.
