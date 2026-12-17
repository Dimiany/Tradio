-- Every Greek regional-unit seat plus a few large towns, and Paralimni for
-- Cyprus, as swap areas. Additive: existing codes, bands and saved locations
-- are unchanged. Installed clients reject unknown areas on read, so apply this
-- before the client that offers the new cities is merged.
--
-- Like the cities in 001300, each new city has a band only to itself.
--
-- Rollback, only while no profile, venue or band uses them:
--   delete from private.area_bands where from_area in (<new codes>);
--   delete from private.areas where code in (<new codes>);
insert into private.areas values
  ('katerini'),('veria'),('edessa'),('giannitsa'),('kilkis'),
  ('serres'),('polygyros'),('drama'),('xanthi'),('komotini'),
  ('alexandroupoli'),('orestiada'),('kozani'),('ptolemaida'),('florina'),
  ('kastoria'),('grevena'),('arta'),('preveza'),('igoumenitsa'),
  ('trikala'),('karditsa'),('lamia'),('chalkida'),('livadeia'),
  ('thebes'),('amfissa'),('karpenisi'),('agrinio'),('missolonghi'),
  ('pyrgos'),('tripoli'),('sparti'),('nafplio'),('argos'),
  ('corinth'),('corfu'),('zakynthos'),('kefalonia'),('lefkada'),
  ('mytilene'),('chios'),('samos'),('lemnos'),('syros'),
  ('naxos'),('paros'),('santorini'),('mykonos'),('andros'),
  ('tinos'),('milos'),('kos'),('kalymnos'),('karpathos'),
  ('rethymno'),('agios_nikolaos'),('ierapetra'),('paralimni')
on conflict do nothing;

insert into private.area_bands values
  ('katerini','katerini',0),('veria','veria',0),('edessa','edessa',0),('giannitsa','giannitsa',0),('kilkis','kilkis',0),
  ('serres','serres',0),('polygyros','polygyros',0),('drama','drama',0),('xanthi','xanthi',0),('komotini','komotini',0),
  ('alexandroupoli','alexandroupoli',0),('orestiada','orestiada',0),('kozani','kozani',0),('ptolemaida','ptolemaida',0),('florina','florina',0),
  ('kastoria','kastoria',0),('grevena','grevena',0),('arta','arta',0),('preveza','preveza',0),('igoumenitsa','igoumenitsa',0),
  ('trikala','trikala',0),('karditsa','karditsa',0),('lamia','lamia',0),('chalkida','chalkida',0),('livadeia','livadeia',0),
  ('thebes','thebes',0),('amfissa','amfissa',0),('karpenisi','karpenisi',0),('agrinio','agrinio',0),('missolonghi','missolonghi',0),
  ('pyrgos','pyrgos',0),('tripoli','tripoli',0),('sparti','sparti',0),('nafplio','nafplio',0),('argos','argos',0),
  ('corinth','corinth',0),('corfu','corfu',0),('zakynthos','zakynthos',0),('kefalonia','kefalonia',0),('lefkada','lefkada',0),
  ('mytilene','mytilene',0),('chios','chios',0),('samos','samos',0),('lemnos','lemnos',0),('syros','syros',0),
  ('naxos','naxos',0),('paros','paros',0),('santorini','santorini',0),('mykonos','mykonos',0),('andros','andros',0),
  ('tinos','tinos',0),('milos','milos',0),('kos','kos',0),('kalymnos','kalymnos',0),('karpathos','karpathos',0),
  ('rethymno','rethymno',0),('agios_nikolaos','agios_nikolaos',0),('ierapetra','ierapetra',0),('paralimni','paralimni',0)
on conflict do nothing;
