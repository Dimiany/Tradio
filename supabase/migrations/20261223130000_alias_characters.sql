-- Usernames without spaces. Owner decision of 23 December 2026: a new or changed
-- alias uses only Latin letters (accents included), digits, dot, hyphen and
-- underscore, so two names cannot differ by spacing or by look-alike letters.
-- This replaces the Greek-letter test. Existing aliases are checked only when they
-- change, so no saved profile breaks; installed clients already explain PT422.
-- Same function, owner and grants; only the character test changes.
-- Rollback: create or replace private.check_alias() with the body from
-- 20261223120000_alias_latin.sql. No stored data changes.

create or replace function private.check_alias() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_key text := private.alias_key(new.alias);
begin
  if new.alias is null or (tg_op='UPDATE' and new.alias is not distinct from old.alias) then return new; end if;
  if new.alias !~ '^[A-Za-z0-9._\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u024f-]+$' then
    raise exception 'Alias has a refused character' using errcode='PT422';
  end if;
  if char_length(v_key)<2 or exists(
    select from private.blocked_aliases b, lateral (select private.alias_key(b.word) w) k
    where (b.mode='exact' and k.w=v_key) or (b.mode='contains' and strpos(v_key,k.w)>0))
  then raise exception 'Alias not allowed' using errcode='PT422'; end if;
  return new;
end $$;
revoke all on function private.check_alias() from public,anon,authenticated;
