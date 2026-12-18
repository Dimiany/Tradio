# Euroleague spelling

18 December 2026 · Owner decision

Write "Euroleague", not "EuroLeague", in the names of the `euroleague-2026-27` album: section titles ("Euroleague", "All-Euroleague Teams 2025-26") and sticker names such as "All-Euroleague First Team". Greek titles use the same Latin spelling.

This overrides "catalogue names are shown as printed" for this one word in this album only. Everything else keeps the publisher's spelling, and the 2025-26 album is unchanged. Source titles quoted in `provenance` keep their own spelling.

Implementation: `catalogue/euroleague-2026-27.{csv,json}`, regenerated `src/catalogue.generated.ts` and the upsert migration `20261218100000_catalogue_euroleague_2026_27_spelling`. Codes, counts and sections are untouched; the generator refuses to drop codes. The migration needs owner approval on staging and production before the client with the new names is merged, because `tests/policies.test.ts` requires the database catalogue to equal the client catalogue.

Rollback: run `20261217700000_catalogue_euroleague_2026_27.sql` again (idempotent upsert with the previous spelling) and revert the catalogue files.
