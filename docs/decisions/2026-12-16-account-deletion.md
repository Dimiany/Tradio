# Account deletion by anonymization

16 December 2026 · Accepted by the product owner

## Decision

- Deleting an account erases email and login (Auth), alias, avatar, area, consent history, collection, friends, blocks and chats. Copies of the collector's messages kept in resolved reports are erased too.
- Closed trades and ratings stay linked to an inactive, empty profile that clients show as **Deleted collector**. A collector without trades, ratings or reports is removed entirely.
- Deletion is refused while a trade is proposed or accepted, or a trade or message report is open.
- Collectors delete their own account with `delete_account`. Deleting the Auth user from the dashboard or the admin API has the same effect, because a trigger on `auth.users` does the erasure.

## Trade-offs

- Keeping the empty profile preserves the partner's trade history and the rating averages. The cost is one row per deleted collector with a user ID, join date and adult attestation time, but no contact or identifying data.
- Deleting the whole conversation also removes the partner's own messages. The partner could no longer open the chat anyway, and keeping half a conversation would retain context about the deleted collector.
- Reports filed by the deleted collector stay for moderation. Message reports they filed are removed with the profile when nothing else keeps it.
- `delete_account` is a definer function owned by the migration role, not a dedicated role, because only that role may delete from `auth.users`. It does nothing but the session check and the delete. The alternative is an Edge Function with the service-role key, which adds a deployment and a secret.
- Issued access tokens remain valid until expiry. All RPCs check for an active profile, so they can no longer read or change data.

## Not included

A grace period or undo, data export before deletion, and the client screen.
