-- Apply as one transaction. Keep all catalogue keys for installed clients.
-- Lock writers before counting so a concurrent commit cannot slip past the guard.
do $$
declare
  demos constant text[] := array['hoops-demo','special-demo'];
  stock bigint;
  holds bigint;
  lines bigint;
  trades bigint;
  claims bigint;
  settings bigint;
begin
  lock table private.trades, private.trade_items, private.inventory,
    private.incoming_claims, private.match_settings in share row exclusive mode;
  select count(*) filter (where quantity>0), count(*) filter (where reserved>0)
    into stock, holds from private.inventory where edition=any(demos);
  select count(*) into lines from private.trade_items where edition=any(demos);
  select count(*) into trades from private.trades where edition=any(demos);
  select count(*) into claims from private.incoming_claims where edition=any(demos);
  select count(*) into settings from private.match_settings where edition=any(demos);
  if stock+holds+lines+trades+claims+settings>0 then
    raise exception 'Demo retirement blocked: inventory %, holds %, lines %, trades %, claims %, settings %',
      stock, holds, lines, trades, claims, settings;
  end if;
  update private.albums set status='retired', updated_at=now() where id=any(demos);
end $$;

-- Existing matching, card, search and proposal RPCs validate against sticker_codes
-- under these non-bypass roles. Do not grant them access to private.albums.
create policy exclude_demo_codes on private.sticker_codes as restrictive
  for select to sticker_matcher, sticker_trader
  using (edition not in ('hoops-demo','special-demo'));

-- The inventory definer owns the table and bypasses RLS. Also protect writes
-- from commands that checked the catalogue before retirement acquired its locks.
create function private.reject_demo_edition() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.edition in ('hoops-demo','special-demo') then
    raise exception 'Retired edition' using errcode='22023';
  end if;
  return new;
end $$;
revoke all on function private.reject_demo_edition() from public, anon, authenticated;

create trigger reject_demo before insert or update of edition on private.inventory
  for each row execute function private.reject_demo_edition();
create trigger reject_demo before insert or update of edition on private.match_settings
  for each row execute function private.reject_demo_edition();
create trigger reject_demo before insert or update of edition on private.trades
  for each row execute function private.reject_demo_edition();
create trigger reject_demo before insert or update of edition on private.trade_items
  for each row execute function private.reject_demo_edition();
create trigger reject_demo before insert or update of edition on private.incoming_claims
  for each row execute function private.reject_demo_edition();
