-- Deploy before enabling the new picker. Older clients may reject unfamiliar codes.
-- Roll back only unused additions, removing their self-bands first.
insert into private.areas(code) values
  ('at'),('at_vienna'),('at_graz'),('at_linz'),('at_salzburg'),('at_innsbruck'),
  ('be'),('be_brussels'),('be_antwerp'),('be_ghent'),('be_charleroi'),('be_liege'),('be_bruges'),
  ('bg'),('bg_sofia'),('bg_plovdiv'),('bg_varna'),('bg_burgas'),('bg_ruse'),('bg_stara_zagora'),
  ('hr'),('hr_zagreb'),('hr_split'),('hr_rijeka'),('hr_osijek'),('hr_zadar'),('hr_dubrovnik'),
  ('cz'),('cz_prague'),('cz_brno'),('cz_ostrava'),('cz_plzen'),('cz_liberec'),
  ('dk'),('dk_copenhagen'),('dk_aarhus'),('dk_odense'),('dk_aalborg'),('dk_esbjerg'),
  ('ee'),('ee_tallinn'),('ee_tartu'),('ee_narva'),('ee_parnu'),('ee_kohtla_jarve'),
  ('fi'),('fi_helsinki'),('fi_espoo'),('fi_tampere'),('fi_vantaa'),('fi_oulu'),('fi_turku'),
  ('fr'),('fr_paris'),('fr_marseille'),('fr_lyon'),('fr_toulouse'),('fr_nice'),('fr_nantes'),('fr_montpellier'),('fr_strasbourg'),('fr_bordeaux'),('fr_lille'),
  ('de'),('de_berlin'),('de_hamburg'),('de_munich'),('de_cologne'),('de_frankfurt'),('de_stuttgart'),('de_dusseldorf'),('de_leipzig'),('de_dortmund'),('de_essen'),('de_bremen'),('de_dresden'),('de_hanover'),('de_nuremberg'),
  ('hu'),('hu_budapest'),('hu_debrecen'),('hu_szeged'),('hu_miskolc'),('hu_pecs'),
  ('ie'),('ie_dublin'),('ie_cork'),('ie_limerick'),('ie_galway'),('ie_waterford'),
  ('it'),('it_rome'),('it_milan'),('it_naples'),('it_turin'),('it_palermo'),('it_genoa'),('it_bologna'),('it_florence'),('it_bari'),('it_catania'),('it_venice'),('it_verona'),
  ('lv'),('lv_riga'),('lv_daugavpils'),('lv_liepaja'),('lv_jelgava'),('lv_jurmala'),
  ('lt'),('lt_vilnius'),('lt_kaunas'),('lt_klaipeda'),('lt_siauliai'),('lt_panevezys'),
  ('lu'),('lu_luxembourg_city'),('lu_esch_sur_alzette'),('lu_differdange'),('lu_dudelange'),('lu_ettelbruck'),
  ('mt'),('mt_valletta'),('mt_birkirkara'),('mt_sliema'),('mt_mosta'),('mt_st_pauls_bay'),
  ('nl'),('nl_amsterdam'),('nl_rotterdam'),('nl_the_hague'),('nl_utrecht'),('nl_eindhoven'),('nl_groningen'),('nl_tilburg'),
  ('pl'),('pl_warsaw'),('pl_krakow'),('pl_wroclaw'),('pl_lodz'),('pl_poznan'),('pl_gdansk'),('pl_szczecin'),('pl_lublin'),('pl_katowice'),
  ('pt'),('pt_lisbon'),('pt_porto'),('pt_braga'),('pt_coimbra'),('pt_faro'),('pt_funchal'),
  ('ro'),('ro_bucharest'),('ro_cluj_napoca'),('ro_iasi'),('ro_timisoara'),('ro_constanta'),('ro_brasov'),('ro_craiova'),
  ('sk'),('sk_bratislava'),('sk_kosice'),('sk_presov'),('sk_zilina'),('sk_nitra'),
  ('si'),('si_ljubljana'),('si_maribor'),('si_celje'),('si_kranj'),('si_koper'),
  ('es'),('es_madrid'),('es_barcelona'),('es_valencia'),('es_seville'),('es_zaragoza'),('es_malaga'),('es_murcia'),('es_palma'),('es_bilbao'),('es_alicante'),('es_las_palmas'),
  ('se'),('se_stockholm'),('se_gothenburg'),('se_malmo'),('se_uppsala'),('se_vasteras'),('se_orebro'),
  ('is'),('is_reykjavik'),('is_kopavogur'),('is_hafnarfjordur'),('is_akureyri'),('is_keflavik'),
  ('li'),('li_vaduz'),('li_schaan'),('li_triesen'),('li_balzers'),('li_eschen'),
  ('no'),('no_oslo'),('no_bergen'),('no_trondheim'),('no_stavanger'),('no_kristiansand'),('no_tromso'),
  ('gb'),('gb_london'),('gb_birmingham'),('gb_manchester'),('gb_glasgow'),('gb_liverpool'),('gb_leeds'),('gb_edinburgh'),('gb_bristol'),('gb_sheffield'),('gb_cardiff'),('gb_belfast'),('gb_newcastle_upon_tyne'),('gb_nottingham'),('gb_leicester'),
  ('ch'),('ch_zurich'),('ch_geneva'),('ch_basel'),('ch_lausanne'),('ch_bern'),('ch_lucerne'),('ch_lugano'),
  ('al'),('al_tirana'),('al_durres'),('al_vlore'),('al_shkoder'),('al_elbasan'),('al_korce'),
  ('ba'),('ba_sarajevo'),('ba_banja_luka'),('ba_tuzla'),('ba_zenica'),('ba_mostar'),
  ('xk'),('xk_pristina'),('xk_prizren'),('xk_peja'),('xk_gjilan'),('xk_ferizaj'),
  ('me'),('me_podgorica'),('me_niksic'),('me_bar'),('me_budva'),('me_herceg_novi'),
  ('mk'),('mk_skopje'),('mk_bitola'),('mk_kumanovo'),('mk_tetovo'),('mk_ohrid'),('mk_prilep'),
  ('rs'),('rs_belgrade'),('rs_novi_sad'),('rs_nis'),('rs_kragujevac'),('rs_subotica'),('rs_novi_pazar')
on conflict do nothing;

-- Country choices have no distance. Only city codes have a country prefix.
insert into private.area_bands(from_area,to_area,band)
select code,code,0 from private.areas
where code ~ '^(at|be|bg|hr|cz|dk|ee|fi|fr|de|hu|ie|it|lv|lt|lu|mt|nl|pl|pt|ro|sk|si|es|se|is|li|no|gb|ch|al|ba|xk|me|mk|rs)_'
on conflict do nothing;
