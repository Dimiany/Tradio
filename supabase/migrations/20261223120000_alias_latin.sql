-- Usernames in Latin script. Owner decision of 23 December 2026: a new or changed
-- alias may not contain Greek letters (with or without accents). The client checks
-- first and explains; this keeps the rule for every client. Existing aliases are
-- checked only when they change, as before, so no saved profile breaks.
-- Same function, owner and grants; only the body gains the Greek test.
-- Rollback: create or replace private.check_alias() with the body from
-- 20261216001000_alias_policy.sql. No stored data changes.

create or replace function private.check_alias() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_key text := private.alias_key(new.alias);
begin
  if new.alias is null or (tg_op='UPDATE' and new.alias is not distinct from old.alias) then return new; end if;
  if new.alias ~ '[\u0370-\u03ff\u1f00-\u1fff]' then
    raise exception 'Alias must not use Greek letters' using errcode='PT422';
  end if;
  if char_length(v_key)<2 or exists(
    select from private.blocked_aliases b, lateral (select private.alias_key(b.word) w) k
    where (b.mode='exact' and k.w=v_key) or (b.mode='contains' and strpos(v_key,k.w)>0))
  then raise exception 'Alias not allowed' using errcode='PT422'; end if;
  return new;
end $$;
revoke all on function private.check_alias() from public,anon,authenticated;
