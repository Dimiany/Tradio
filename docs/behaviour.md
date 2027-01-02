# Product rules in force

What the server enforces today. Reasons are in [decisions/](decisions/); the SQL is in `supabase/migrations/`.

## Accounts

- Email and password (8+ characters with a letter, a digit and a symbol; Auth checks letters and digits, the app adds the symbol) with a [one-time confirmation link](decisions/2026-12-24-signup-link.md) at sign-up and a [reset link](decisions/2026-12-23-password-reset-link.md). Google on the web, production only, through PKCE or the embedded button after cookie consent.
- Sessions persist until **Sign out**. An account switch discards editing state, drafts and undo.
- Search, trades and chat need a username and the current terms (`PT428`). Google accounts accept the terms in the first sign-in wizard. The username is chosen at first sign-in and cannot be cleared.
- Usernames are unique ignoring case, with a [limited character set](decisions/2026-12-23-username-characters.md). A trigger refuses profanity and reserved names in Greek, Greeklish and English (`PT422`). Moderators edit `private.blocked_aliases`.
- An area needs consent. **No area** deletes the location; consent history keeps only the decision and time. Changing or removing the area clears every matching opt-in.
- **Deletion** (`delete_account`, or deleting the Auth user) is refused with `PT409` while a trade is proposed or accepted, or a trade or message report is open. It erases area, consent history, collection, claims, follows, blocks and conversations. A collector with trades, ratings or reports stays as an empty inactive profile, shown as **Deleted collector**; others are removed entirely. Do not restore the old `auth.users` foreign key while such profiles exist.

## Collection

- The first entry in an album, from the album or the duplicates list, [asks whether everything not entered is missing](decisions/2027-01-02-first-entry-question.md). Yes keeps a full album; no counts only what is entered. The album offers the switch to full at any time; a tap never makes it.
- Plus always records one more copy: the first is for the album, the next are spares. It also takes the code off the missing list.
- In the album, a sticker changed under Missing or My duplicates keeps its place until the filter or search changes, so a second tap cannot reach the next one.
- The missing list of a full album is what the album lacks. After typing codes, the collector can say they are all that is missing: every other base sticker is then recorded once. Extra (S, SR) stay as recorded.
- Full albums infer gaps from ownership. With simple lists, both saved spares and declared gaps count regardless of the last list edited. Unlisted codes remain unknown. A code with spare copies cannot be listed as missing.
- One revision covers all albums of an account. `commit_inventory` writes absolute counts, `commit_collection` changes mode or lists. A stale write returns `PT409`: refetch and review before editing again. There is no offline queue.
- A new account follows no album until the collector picks one.
- Guest and signed-in collections never merge automatically.

## Matching and search

- Every collector with a username, the current terms and stickers in an album takes part, with or without an area. Nobody opts in and nothing lapses. Area is a filter of the viewer: all, the same country or the same city ([decision](decisions/2026-12-26-open-suggestions.md)).
- Spares = max(0, quantity − 1 − reserved). Each direction is computed on its own.
- Ranking: mutual first, then gaps filled for the viewer, rating, distance band. One-sided candidates follow.
- Collectors are identified by an opaque discovery id, never a user id. Results never cross a block. Search and cards share 30 requests a minute.

## Trades

| Step     | Rule                                                                                                                                                                      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Propose  | 1–30 lines each way, 1–99 copies a line, unequal totals allowed. Reserves nothing, expires after 24 hours. At most 3 proposals a day and 10 pending trades                |
| Accept   | Rechecks blocks, limits and spares under ordered locks, reserves every line, opens a ten-day window                                                                       |
| Cancel   | Before acceptance one side is enough. After it, both must ask. A block cancels open proposals only                                                                        |
| Complete | The second confirmation moves the copies. After ten days it completes by itself with automatic five-star ratings, unless a report is open                                 |
| Report   | Either party, any time; pauses automatic completion. The owner closes it in the admin site without action or, while the trade is accepted, by completing or cancelling it |
| Rate     | 1–5 stars and up to four tags within 30 days. Hidden until both rate or seven days pass. One rating per rater per 30 days counts                                          |

## Chat, follows and notices

- A collector follows another without approval. Unfollowing ends only your side, and you can remove a follower. At most 50 new follows a day. The database keeps the older name `friendships`.
- [Any two collectors can chat](decisions/2027-01-02-open-chat.md), without a trade or a follow. A block in either direction closes it. The blocker can lift it in Settings; ended follows and cancelled proposals stay ended.
- Messages: 1–1,000 characters, 20 a minute, 300 a day, and at most 10 people a day who have not answered (trade partners and mutual follows do not count). A retry with the same `client_id` returns the stored message.
- Messages are deleted after 90 days unless the pair has an open trade or report. The owner closes message reports in the admin site, without action or by hiding the message from both.
- [Sticker watch](decisions/2026-12-22-notification-email-and-sticker-watch.md) alerts when a collector in the same country gets a free spare. [Web Push](decisions/2026-12-20-web-push.md) is opt-in per device, up to five.
- The [collector assistant](decisions/2026-12-23-collector-agent-chat.md) is visible to the owner's account only and saves nothing without confirmation.
