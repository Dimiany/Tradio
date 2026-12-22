-- Rollback after reverting the admin client: grant cockpit_reader to current_user,
-- drop public.admin_stock(uuid), drop policies cockpit_modes and cockpit_activity
-- on their respective tables, revoke the three column grants below and finally
-- revoke cockpit_reader from current_user. No stored metrics change.
grant cockpit_reader to current_user;
grant select(user_id,edition,reserved) on private.inventory to cockpit_reader;
grant select(user_id,edition,mode) on private.collection_modes to cockpit_reader;
grant select(day) on private.activity_days to cockpit_reader;
create policy cockpit_modes on private.collection_modes for select to cockpit_reader using (true);
create policy cockpit_activity on private.activity_days for select to cockpit_reader using (true);

create function public.admin_stock(p_owner uuid)
returns table(active_today bigint, holders bigint, spare_holders bigint,
  singles bigint, kept bigint, duplicates bigint, reserved_copies bigint, available bigint)
language plpgsql stable security definer set search_path='' as $$
begin
  perform private.require_cockpit_owner(p_owner);
  return query
    with stock as (
      select i.user_id, m.mode is null as full_album, i.quantity, i.reserved
      from private.inventory i
      join private.profiles p on p.user_id=i.user_id and p.active
      left join private.collection_modes m on m.edition=i.edition and m.user_id=i.user_id
      where i.quantity>0 and (m.mode is null or (m.mode='duplicates' and i.quantity>1))
    )
    select (select count(*) from private.activity_days where day=(now() at time zone 'utc')::date),
      count(distinct s.user_id),
      count(distinct s.user_id) filter (where s.quantity>1+s.reserved),
      count(*) filter (where s.full_album and s.quantity=1),
      count(*) filter (where s.full_album),
      coalesce(sum(s.quantity-1),0)::bigint, coalesce(sum(s.reserved),0)::bigint,
      coalesce(sum(greatest(0,s.quantity-1-s.reserved)),0)::bigint
    from stock s;
end $$;

grant create on schema public to cockpit_reader;
alter function public.admin_stock(uuid) owner to cockpit_reader;
revoke create on schema public from cockpit_reader;
revoke all on function public.admin_stock(uuid) from public, anon, authenticated;
grant execute on function public.admin_stock(uuid) to authenticated;
revoke cockpit_reader from current_user;
