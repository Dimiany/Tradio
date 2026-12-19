# Simple collection modes and one-way matches

Date: 19 December 2026. Status: accepted by the owner.

## Decision

- A collector can keep an album as a full album, as a duplicates-only list or as a missing-only list. Unlisted stickers in a simple list are unknown, never missing or owned.
- Matches include one-way trades (only one side gives). Mutual trades rank first.
- Mode, missing list and stock are written by one RPC, `commit_collection`, under the same revision compare-and-swap as `commit_inventory` (`PT409` when stale). The revision bump reaches other devices through the `inventory_versions` Realtime hint. Stock-only edits keep using `commit_inventory`.
- `commit_collection` is a definer owned by the non-login role `collection_writer`, reads the caller from `private.request_uid()` and reuses `private.apply_inventory` for stock. It is not rate limited, like `commit_inventory`: it only writes the caller's rows and missing-only lists change on every tap.
- Changing mode does not refresh `match_settings.confirmed_at`. Only an explicit opt-in confirms matching.

## Trade-offs

- Hidden stock behind a missing-only list is kept for a later return to a full album and never exposed to matches, cards, search or public spares.
- Two calls (mode then stock) were rejected: a failed second call left a mode with stale stock and no revision bump, so other devices kept the old view.

Migration: `20261219180000_simple_collection_modes`. Rollback: drop `commit_collection`, the role and the two tables, then recreate the replaced functions from their previous migrations.
