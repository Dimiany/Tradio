# Legal review brief: terms of use and privacy notice

Status: draft texts, not yet reviewed. External testers must not be invited until this review is done and the placeholders are filled in.

The texts are in [`src/legalCopy.ts`](../src/legalCopy.ts), in English and Greek. The app shows them at `https://tradio.gr/#terms` and `https://tradio.gr/#privacy`. New accounts accept the terms version when they choose a username. When the version changes, the app asks for acceptance again before trading.

## What the service is

Tradio is a free web app for sticker collectors in Athens and Piraeus, run as a pilot. Collectors keep a list of the stickers they have, find other collectors with matching spares and missing stickers, propose swaps, chat, and meet in person to exchange. There is no payment, no shipping and no advertising. Guests can use the collection list without an account, and in that case nothing leaves the device.

## Placeholders to fill in

| Placeholder                                                 | Where                                              | Needed                                                                                                             |
| ----------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `[Controller legal name and address]`                       | Terms "About Tradio", privacy "Who is responsible" | The person or company responsible for the service                                                                  |
| `[privacy@tradio.gr]`                                       | Same places                                        | A working mailbox. Cloudflare Email Routing can forward it                                                         |
| `[email provider]`                                          | Privacy "Who can see it"                           | The SMTP provider chosen for account emails                                                                        |
| `[Hosting region and transfer safeguards to be confirmed.]` | Same section                                       | Supabase project region, and the safeguards for Supabase, Cloudflare and the email provider if data leaves the EEA |

## Facts the reviewer can rely on

These are checked against the code and the database migrations as of 16 December 2026.

- **Account data.** Email, hashed password (held by the authentication provider), account creation time and email confirmation time. There is no age limit and no age declaration since 17 December 2026. Accounts created before then keep the time they declared being 18 or older.
- **Profile.** Username (filtered for offensive and reserved names), one of twelve preset avatars, language, accepted terms version. An optional area (Athens or Piraeus), stored only with consent, with a log of when consent was given or withdrawn. No GPS.
- **Visible to other signed-in collectors.** Username, avatar, area if saved, a distance band, spare and missing stickers per album, rating summary, whether the email is confirmed. Never the email address.
- **Trades.** Proposals expire after 24 hours. Accepted trades reserve the stickers. Cancelling an accepted trade needs both collectors. A trade completes when both confirm, or automatically after ten days unless a report is open. **An automatic completion also gives each side an automatic five-star rating**, which the collector may replace within 30 days. The server counts automatic ratings separately, but the app does not show that count yet. The terms disclose automatic ratings.
- **Chat.** Only between collectors who have traded or are friends. Text only. Messages are deleted after 90 days unless the pair has an open trade or report. Reporting a message keeps a copy of its text for moderators.
- **Moderation.** Either side can report a trade or a message at any time. Today the operator resolves reports directly in the database. There is no moderation screen yet. Messages are not end-to-end encrypted: anyone with database administration access can read them.
- **Account deletion.** In Settings. Refused while a trade is open or a report is pending. Deletion erases email, username, avatar, area, consent log, collection, friends, blocks and all conversations. If the collector has trades, ratings or reports, an empty inactive profile stays so the other side keeps their history, shown as "Deleted collector".
- **On the device.** The sign-in session and preferences are kept in browser local storage or app storage. There are no cookies set by the app, and no analytics or advertising trackers.
- **Processors.** Supabase (database, sign-in, live updates), Cloudflare (hosting, DNS), an SMTP provider (account emails).

## Questions for the reviewer

1. **Controller.** Can a natural person operate the pilot, or is a company needed? What must the terms say about the operator?
2. **Retention.** The texts give no period for completed trades, ratings, reports, the area consent log, or inactive profiles after deletion. What periods should be set? The code can add purge jobs.
3. **Legal bases.** The draft uses contract for the service, consent for the area, and legitimate interest for safety and moderation. Are these right? Is a written legitimate interest assessment needed?
4. **Automatic ratings.** Are automatic five-star ratings acceptable under consumer protection rules on reviews, given the server counts them separately but profiles do not show that yet? Is the disclosure in the terms enough, should profiles show the count, or should automatic ratings be dropped?
5. **Digital Services Act.** As a service that stores user content (usernames, messages, reports), which obligations apply to a small pilot: point of contact, notice and action, statement of reasons when content is hidden or an account suspended, and the description of moderation in the terms?
6. **Minors.** The operator chose no age limit. Under Greek law (Law 4624/2019) children under 15 need parental consent for consent-based processing (here, the optional area). What must the terms and the sign-up say for minors, which Digital Services Act duties for minors apply (chat, in-person meetings), and should the old 18+ declarations of early accounts be kept or erased?
7. **Liability and meetings.** Is the liability wording in "Service and liability" valid towards consumers under Greek law? Is the safety advice for in-person meetings adequate?
8. **Local storage.** Session and preference storage is strictly necessary. Please confirm that no consent banner is required.
9. **Unofficial status.** Is the "unofficial fan app, not affiliated" wording adequate for album and team names? Album checklists are synthetic samples today.
10. **Greek text.** Please review the Greek version as the primary text for Greek users. State which version prevails if they differ.
11. **Usage metrics.** Since migration `20261217510000_activity` the server keeps, per collector, the UTC dates on which they edited their collection, acted on a trade or sent a message, for 30 days (deleted at once on account deletion), to count daily, weekly and monthly active collectors. Daily totals without identifiers are kept indefinitely; breakdowns by city or album will hide groups under ten collectors. The notice gives legitimate interest as the basis. Is a written legitimate interest assessment needed, is indefinite retention of anonymous totals acceptable, and is the notice text adequate?

## After the review

- Replace the placeholders and apply the reviewer's changes in `src/legalCopy.ts`, in both languages.
- Remove the "Draft for legal review" banner.
- If the terms change in substance, add a new terms version in a migration (`private.terms`) so existing accounts accept it again.
- Record the reviewer's decisions on retention and legal bases in `docs/decisions/`.
