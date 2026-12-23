# Username characters

23 December 2026, owner.

**Decision.** A new or changed username uses only Latin letters (accents included), digits, dot, hyphen and underscore. Spaces are refused. `private.check_alias` enforces it (`PT422`) and `src/aliasRules.ts` explains it before saving. It replaces the Greek-letter test of the same day.

**Why.** Names that differ by one or two spaces, or by a look-alike letter of another script, can pass for each other.

**Trade-offs.** Names such as "Nikos P" and symbols such as "!" are no longer possible. Names saved before the rule keep working until they are changed.

**Rollback.** A new migration that restores `private.check_alias()` from `20261223120000_alias_latin.sql`, and the previous client check.
