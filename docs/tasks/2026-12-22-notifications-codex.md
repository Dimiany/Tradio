# Task: sticker watch and notification email

**Owner of the task:** Codex. **Reviewer:** Claude. **Decision:** [notification email and sticker watch](../decisions/2026-12-22-notification-email-and-sticker-watch.md). **Backlog:** S-01, S-18.

Read [AGENTS.md](../../AGENTS.md) first. Database rules, release order and the evidence standard apply in full. Every migration and every hosted change needs the owner's approval, staging before production.

## Goal

Give collectors a reason to come back:

1. **Watch.** A collector who still needs a sticker can ask to be told when someone in their country has a free spare of it.
2. **Email.** Collectors who are not in the app hear about new proposals within the day and get a weekly summary of what is waiting for them.

## What already exists

Build on these; do not duplicate them.

| Piece | Where |
| --- | --- |
| Bell notifications, one table | `private.notifications` ([migration](../../supabase/migrations/20261217600000_notifications.sql)), `src/notifications.ts`, `notificationParse.ts`, `NotificationBell.tsx` |
| Web Push, delivery records, minute job, Edge sender | [decision](../decisions/2026-12-20-web-push.md), `supabase/functions/push-deliveries`, `src/push.ts`, `src/pushCopy.ts` |
| Who may see whose spares | `public.search_collectors` in [simple_collection_modes](../../supabase/migrations/20261219180000_simple_collection_modes.sql): active, alias, current terms, blocks both ways, `collection_mode <> 'missing'`, `quantity > reserved + 1`, `incoming_claims`, `needs_code` |
| Areas | `private.areas`, `src/areas.ts`. A profile's area is a country code (`gr`, `cy`, …) or a city. Greek cities have no prefix (`athens`); other cities do (`rs_belgrade`). There is **no country column yet**. |
| Collector language | `private.profiles.language` (`en`/`el`). Check that it follows the language the collector uses; fix it if it does not. |
| Mail | Resend, sender `Tradio <no-reply@tradio.gr>`, already used by Auth over SMTP. API key file `$HOME/.tradio-resend-api-key` (never print). |
| Earlier email draft | Draft [#91](https://github.com/Dimiany/Tradio/pull/91), branch `feat/email-notifications`. It follows the old per-event plan. Reuse ideas, but do not push to that branch; start your own from `origin/main`. Close #91 with a link to your PR when yours supersedes it. |

## Pull requests, in this order

Each PR is one behaviour, from current `origin/main`, with its own acceptance tests. Behaviour ships with the existing styles first; the visual design follows in its own PR (you own both).

### 1. Watch: database and RPCs

- Add `country` to `private.areas` and backfill it for every existing code. Countries map to themselves; cities map to their country. Keep the client list in `src/areas.ts` in sync. Add a test that every area has a country and that client and server lists agree.
- Add `private.sticker_watches (user_id, edition, code, created_at, notified_at)`. Rows are only for codes the collector still needs (`needs_code`). Cap at 50 watches per album (`PT429` beyond, or a new code if you argue for one in the PR). Delete the row when the collector no longer needs the code.
- RPCs, each with `p_owner` and the `42501` session check:
  - `watch_sticker`, `unwatch_sticker`, both idempotent;
  - `my_watches(p_edition)`, which also returns, per code, whether a spare is available now.
- Alerting:
  - Inventory has no change timestamp, so do not scan all stock.
  - Capture the moments a spare becomes free: a statement-level trigger or the existing write paths enqueue `(edition, code, holder)` into a small queue table. That covers `commit_inventory`, `commit_collection`, trade cancel, expiry and completion.
  - A job every few minutes matches the queue against watches. It applies the same visibility rules as `search_collectors`, plus **same country** (the watcher's and the holder's area country), and skips the watcher's own stock.
- Inserts into `private.notifications`:
  - new event `spare_available`, with `edition` and `code` (extend the checks);
  - the holder is **not** named in the push payload;
  - limits: at most one alert per watch per 7 days (`notified_at`) and at most 5 per collector per day.
- Push: extend the push claim so `spare_available` is delivered like trade events. The click opens collector search for that album.
- Roles: a dedicated definer role, column-level grants, the grant order from AGENTS.md, a check script in `supabase/checks/`, a `rollout_status.sql` row and a rollback header.
- `test:db` must cover:
  - a third account and `anon`;
  - the other country is silent;
  - a block in either direction;
  - a reserved spare is not an alert, and becomes one when the trade is cancelled;
  - a missing-only holder never alerts;
  - the 7-day and daily caps;
  - the 50-watch cap;
  - unwatch, and an automatic unwatch when the collector adds the code;
  - account deletion removes watches.

### 2. Watch: screens

- On a tile the collector still needs (full album and missing-only list), add a "Notify me" control, separate from the tile tap that adds a copy. It needs:
  - a screen-reader label with the code, for example "Notify me about FWC 5";
  - a 44 px target;
  - a state readable as text, not only colour;
  - an outline-versus-filled bell is fine if it also has text.
- When a collector watches their first sticker and push is off on this device:
  - explain once that alerts arrive by push, with an "Enable notifications" action that uses the existing `push.ts` opt-in;
  - on iOS outside the installed app, explain that they must add Tradio to the Home Screen;
  - if they decline, tell them that alerts will appear in the weekly email.
- Settings gets a "Stickers I'm watching" list, grouped by album, with "available now" and a remove action.
- The bell shows `spare_available` with the sticker code and album and opens collector search for that album.
- Copy goes in `*Copy.ts`, in Greek and English. Check Greek at 320 px.
- Playwright:
  - guest-safe parts in the normal suite;
  - account parts in `tests/multiuser.spec.ts`: Delta watches FWC 3, Gamma frees a spare, and Delta's bell shows the alert after the job runs. Add a test-only way to run the job on the local stack, never in production.

### 3. Email: preferences and the proposal email

- Store two settings:
  - weekly digest, **on by default**;
  - proposal email, **on by default**.
- Show them in Settings. Every email carries:
  - a signed, single-purpose unsubscribe token;
  - `List-Unsubscribe` and `List-Unsubscribe-Post` headers (one click, no sign-in).

  The link turns off only that category.
- Proposal email:
  - for a `proposed` event still unread **10 minutes** after creation;
  - at most one per collector per day;
  - not after the proposal expired or was answered;
  - in the collector's language;
  - no message text and no partner email;
  - the link opens the trade.
- Delivery copies the push pattern:
  - delivery records;
  - claim and complete RPCs, executable only by the service role;
  - a 10-minute claim lease and at most 5 attempts;
  - an Edge Function `notification-emails` that sends through the Resend API with an idempotency key per delivery;
  - Vault holds only the URL and a shared secret;
  - the function never logs keys, addresses or provider bodies.
- Read the recipient address from `auth.users` with the narrowest possible grant. Explain the grant in the PR.
- Add the processing to `src/legalCopy.ts` (en and el): purpose, basis, the opt-out and the processor (Resend). Add an item to [legal-review.md](../legal-review.md) for M-01.

### 4. Email: weekly digest

- Monday 09:00 Europe/Athens, only to collectors with something waiting. Skip empty digests.
- Content, counts and short lists only, never message text:
  - proposals waiting for you;
  - accepted trades waiting for your confirmation;
  - trades to rate;
  - unread conversations (count);
  - friend requests;
  - watched stickers now available, for collectors without push on any device.
- Same delivery machinery, idempotent per collector per week.

## Acceptance for the whole task

- Release order:
  1. migrations on staging, verified with the check scripts;
  2. owner approval;
  3. production;
  4. merge the client.

  Emails stay off in production (no Vault secret) until the owner confirms M-01.
- Evidence in each PR: CI run ids or the exact local commands, `test:db` output, screenshots in Greek and English at 320, 390 and 1280 px for screens, and a real email received on staging, with headers, for PRs 3 and 4.
- Name what you did not test: real devices, iOS push, Gmail and Outlook rendering.
- Update [architecture.md](../architecture.md) (notifications, roles, jobs) and the rule pages you change.

## Out of scope

Immediate email for anything except proposals, SMS, native push, quiet hours (later), and a "watch all missing" switch.

## Questions to settle in the first PR, with a recommendation

- Event name and payload shape for `spare_available`.
- Error code for the watch cap (reuse `PT429` or propose one).
- How often the alert job runs (5 minutes recommended), with a measured cost at 250 inventory rows per user (see M-08).
