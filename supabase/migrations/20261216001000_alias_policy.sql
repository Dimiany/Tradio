-- Usernames. Product decision of 16 December 2026: collectors sign in with email only
-- and choose a username (alias) at first sign-in. The server rejects profanity and
-- reserved names in Greek, Greeklish and English.
-- Matching normalizes case, Greek accents, final sigma, common digit and symbol
-- substitutions, separators and repeated letters. 'contains' words match anywhere in
-- the alias, 'exact' words only the whole alias, to avoid rejecting innocent names.
-- Existing aliases are checked only when they change.
-- Rollback: drop the trigger. Moderators can edit the list without a migration.

create function private.alias_key(p_alias text) returns text
language sql immutable set search_path='' as $$
  select regexp_replace(regexp_replace(
    translate(lower(p_alias),'άέήίϊΐόύϋΰώς0134578@$!','αεηιιιουυυωσoieastbasi'),
    '[^a-zα-ω]','','g'),'(.)\1+','\1','g');
$$;

create table private.blocked_aliases (
  word text primary key check (word=btrim(word) and word<>''),
  mode text not null check (mode in ('contains','exact'))
);
alter table private.blocked_aliases enable row level security;
revoke all on private.blocked_aliases from public,anon,authenticated;

insert into private.blocked_aliases(word,mode) values
  -- English
  ('fuck','contains'),('shit','contains'),('cunt','contains'),('bitch','contains'),
  ('whore','contains'),('slut','contains'),('nigger','contains'),('nigga','contains'),
  ('faggot','contains'),('retard','contains'),('porn','contains'),('hitler','contains'),
  ('asshole','contains'),('bastard','contains'),('wanker','contains'),('pussy','contains'),
  ('dick','exact'),('cock','exact'),('ass','exact'),('fag','exact'),('rape','exact'),
  ('rapist','contains'),('nazi','exact'),('penis','contains'),('vagina','contains'),
  -- Greek
  ('μαλακ','contains'),('πουστ','contains'),('γαμω','contains'),('γαμησ','contains'),
  ('γαμιεσ','contains'),('μουνι','contains'),('μουνο','contains'),('καριολ','contains'),
  ('πουταν','contains'),('πουτσ','contains'),('αρχιδ','contains'),('κωλο','contains'),
  ('σκατα','contains'),('τσουλα','contains'),('πορνη','contains'),('κερατα','contains'),
  ('βυζι','exact'),('κωλ','exact'),
  -- Greeklish
  ('malak','contains'),('poust','contains'),('gamw','contains'),('gamo','exact'),
  ('gamhs','contains'),('gamis','contains'),('gamies','contains'),('mouni','contains'),
  ('mouno','contains'),('kariol','contains'),('poutan','contains'),('pouts','contains'),
  ('arxid','contains'),('skata','contains'),('tsoula','contains'),('kerata','contains'),
  -- Reserved names that impersonate the service or staff
  ('admin','exact'),('administrator','contains'),('moderator','contains'),
  ('support','exact'),('staff','exact'),('official','exact'),('system','exact'),
  ('mod','exact'),('διαχειριστ','contains'),('συντονιστ','contains'),
  ('deletedcollector','exact'),('διαγραμμενοσσυλεκτησ','exact'),
  ('διαγραμμενοσ','exact');

create function private.check_alias() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_key text := private.alias_key(new.alias);
begin
  if new.alias is null or (tg_op='UPDATE' and new.alias is not distinct from old.alias) then return new; end if;
  if char_length(v_key)<2 or exists(
    select from private.blocked_aliases b, lateral (select private.alias_key(b.word) w) k
    where (b.mode='exact' and k.w=v_key) or (b.mode='contains' and strpos(v_key,k.w)>0))
  then raise exception 'Alias not allowed' using errcode='PT422'; end if;
  return new;
end $$;
revoke all on function private.check_alias(),private.alias_key(text) from public,anon,authenticated;
create trigger check_alias before insert or update of alias on private.profiles
  for each row when (new.alias is not null) execute function private.check_alias();
