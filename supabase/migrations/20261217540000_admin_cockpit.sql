-- Owner grants are manual. Account erasure must remain possible.
create table private.admin_roles (
  user_id uuid primary key references private.profiles(user_id) on delete cascade,
  role text not null check (role = 'owner'),
  granted_at timestamptz not null default now(),
  granted_by uuid references private.profiles(user_id) on delete set null
);
alter table private.admin_roles enable row level security;
revoke all on private.admin_roles from public, anon, authenticated;

-- An invoker would require giving every collector access to the source tables.
create role cockpit_reader nologin noinherit nobypassrls;
grant usage on schema private to cockpit_reader;
grant execute on function private.request_uid() to cockpit_reader;
grant select (user_id, role) on private.admin_roles to cockpit_reader;
grant select (user_id, active, alias) on private.profiles to cockpit_reader;
grant select (status) on private.albums, private.trade_reports, private.message_reports to cockpit_reader;
grant select (quantity) on private.inventory to cockpit_reader;
grant select (state) on private.trades to cockpit_reader;
grant select (day,dau,wau,mau,registrations,trades_proposed,trades_accepted,
              trades_completed,messages_sent,computed_at) on private.daily_metrics to cockpit_reader;
create policy cockpit_roles on private.admin_roles for select to cockpit_reader
  using (user_id = private.request_uid());
create policy cockpit_profiles on private.profiles for select to cockpit_reader using (active);
create policy cockpit_albums on private.albums for select to cockpit_reader using (true);
create policy cockpit_inventory on private.inventory for select to cockpit_reader using (true);
create policy cockpit_trades on private.trades for select to cockpit_reader using (true);
create policy cockpit_trade_reports on private.trade_reports for select to cockpit_reader using (true);
create policy cockpit_message_reports on private.message_reports for select to cockpit_reader using (true);
create policy cockpit_daily on private.daily_metrics for select to cockpit_reader using (true);

create function private.require_cockpit_owner(p_owner uuid) returns void
language plpgsql stable security invoker set search_path='' as $$
begin
  if p_owner is null or private.request_uid() is distinct from p_owner or not exists (
    select from private.admin_roles r join private.profiles p using (user_id)
    where r.user_id=p_owner and r.role='owner' and p.active
  ) then
    raise exception 'Owner access required' using errcode='42501';
  end if;
end $$;
revoke all on function private.require_cockpit_owner(uuid) from public, anon, authenticated;
grant execute on function private.require_cockpit_owner(uuid) to cockpit_reader;

create function public.admin_metrics(p_owner uuid, p_from date, p_to date)
returns table(day date, dau integer, wau integer, mau integer, registrations integer,
  trades_proposed integer, trades_accepted integer, trades_completed integer,
  messages_sent integer, computed_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  perform private.require_cockpit_owner(p_owner);
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to)
     or p_to < p_from or p_to - p_from >= 400 then
    raise exception 'Expected 1 to 400 inclusive days' using errcode='22023';
  end if;
  return query select d.day,d.dau,d.wau,d.mau,d.registrations,d.trades_proposed,
    d.trades_accepted,d.trades_completed,d.messages_sent,d.computed_at
    from private.daily_metrics d where d.day between p_from and p_to order by d.day;
end $$;

create function public.admin_totals(p_owner uuid)
returns table(collectors bigint, live_albums bigint, inventory_rows bigint,
  open_trades bigint, completed_trades bigint, open_reports bigint)
language plpgsql stable security definer set search_path='' as $$
begin
  perform private.require_cockpit_owner(p_owner);
  return query select
    (select count(*) from private.profiles where active and alias is not null),
    (select count(*) from private.albums where status='live'),
    (select count(*) from private.inventory where quantity>0),
    count(*) filter (where state in ('proposed','accepted')),
    count(*) filter (where state='completed'),
    (select count(*) from private.trade_reports where status='open') +
    (select count(*) from private.message_reports where status='open')
  from private.trades;
end $$;

-- Keep temporary membership through the ACL changes (001200_definer_fixes).
grant cockpit_reader to current_user;
grant create on schema public to cockpit_reader;
alter function public.admin_metrics(uuid,date,date) owner to cockpit_reader;
alter function public.admin_totals(uuid) owner to cockpit_reader;
revoke create on schema public from cockpit_reader;
revoke all on function public.admin_metrics(uuid,date,date), public.admin_totals(uuid)
  from public, anon, authenticated;
grant execute on function public.admin_metrics(uuid,date,date), public.admin_totals(uuid)
  to authenticated;
revoke cockpit_reader from current_user;
