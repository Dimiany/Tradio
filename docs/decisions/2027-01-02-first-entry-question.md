# The first entry asks whether the rest is missing

**Decision (owner, 2 January 2027).** At the first entry in an album the collector answers whether everything they do not enter is missing. "Yes" is the full album. "No" stores the existing `duplicates` mode: recorded copies show, everything else is unknown. After typing missing codes, they can confirm that they have all the others.

**Why.** One tap after a duplicates list used to turn hundreds of stickers into gaps. The missing list was separate from the album, so an album with 358 gaps showed an empty list.

**Trade-offs.**

- One more tap before the first sticker is saved.
- Collectors who already track a duplicates list see single copies that were hidden before, and a tap on an unlisted sticker no longer makes the album full.
- The assistant still treats single copies in such a list as not listed.

**Rollback.** Revert the client. No stored format or database function changed.
