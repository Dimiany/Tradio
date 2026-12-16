# Community profiles and flexible trades

16 December 2026 · Accepted by the product owner

## Decision

- Signed-in collectors with an alias and current terms can see each other's alias, avatar, optional area, reputation, available spares and missing codes. Visitors and search engines see nothing. This replaces the earlier rule that inventories stay private until a specific trade.
- The alias is mandatory and unique. Area stays optional. Registration records adult attestation and the terms version.
- A profile is **verified** when its email is confirmed through Auth. There is no SMS check: per-message cost is too high for the pilot.
- Search shows the ten best partners first, then further pages of ten.
- A trade may include several copies of one code and unequal totals.
- A proposal lasts 24 hours. Acceptance reserves the stickers and starts a ten-day window.
- Cancelling an accepted trade requires both parties. Either party can report a problem at any time. An open report pauses automatic completion and goes to a moderator.
- After ten days without an open report, the trade completes automatically with automatic ratings. This follows the product owner's description. Revisit after the pilot if no-show reports are frequent.
- Limits: three proposals per day, ten pending trades per collector.
- Accounts with pending trades or open reports cannot be deleted.
- Meetings will be arranged through in-app chat (sprint 8). The app does not guarantee delivery and must say so on trade screens.

## Trade-offs

- Public inventories make discovery simple but expose collecting activity to every member. The rate limit and sign-in requirement reduce scraping. They do not prevent it.
- Mutual cancellation protects against taking stickers and then cancelling, but one party can keep the other's stickers reserved for up to ten days. Reports and moderator resolution are the remedy.
- Automatic completion can record a trade that never happened if neither party reports. Automatic ratings are labelled so they can be weighed differently.
- Chat requires moderation, blocking and a retention policy before release.

## Not yet built

Chat, image upload for avatars, a scheduler for `private.expire_trades()`, reminder notifications, the "forgot username" email, an admin interface and the new mobile-first screens.
