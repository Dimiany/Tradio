-- More swap areas: Greek and Cypriot cities, plus country-only choices for
-- collectors who prefer not to name a city. Additive: existing codes, bands
-- and saved locations are unchanged, and installed clients that know only
-- athens/piraeus keep working (they reject unknown areas on read, so release
-- the client that knows the new codes before people can save them).
--
-- Only cities get a proximity band (to themselves). Country-only codes have no
-- bands, so they are never matched by distance.
--
-- Rollback, only while no profile, venue or band uses them:
--   delete from private.area_bands where from_area in (<new codes>);
--   delete from private.areas where code in (<new codes>);
insert into private.areas values
  ('gr'),('cy'),('other'),
  ('thessaloniki'),('patras'),('heraklion'),('larissa'),('volos'),
  ('ioannina'),('chania'),('rhodes'),('kalamata'),('kavala'),
  ('nicosia'),('limassol'),('larnaca'),('paphos')
on conflict do nothing;

insert into private.area_bands values
  ('thessaloniki','thessaloniki',0),('patras','patras',0),
  ('heraklion','heraklion',0),('larissa','larissa',0),('volos','volos',0),
  ('ioannina','ioannina',0),('chania','chania',0),('rhodes','rhodes',0),
  ('kalamata','kalamata',0),('kavala','kavala',0),
  ('nicosia','nicosia',0),('limassol','limassol',0),
  ('larnaca','larnaca',0),('paphos','paphos',0)
on conflict do nothing;
