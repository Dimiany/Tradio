-- The owner opens one collector in the admin directory: account email, stock per
-- album and trade counts. Additive: installed clients do not call this function.
-- Rollback after restoring the previous admin client: grant cockpit_reader to
-- current_user, drop function public.admin_collector(uuid,text),
-- private.account_contact(uuid), drop policy cockpit_codes on private.sticker_codes,
-- revoke select(edition) on private.sticker_codes and select(id,title_en,title_el)
-- on private.albums from cockpit_reader, revoke cockpit_reader from current_user.
-- No stored data changes.
grant cockpit_reader to current_user;
grant select(id,title_en,title_el) on private.albums to cockpit_reader;
grant select(edition) on private.sticker_codes to cockpit_reader;
create policy cockpit_codes on private.sticker_codes for select to cockpit_reader using (true);

-- Runs as the migration owner, because Auth grants its tables to no other role.
-- It returns two columns of one account, and only the cockpit may call it.
create function private.account_contact(p_user uuid)
returns table(email text,confirmed boolean)
language sql stable security definer set search_path='' as $$
  select u.email::text,u.email_confirmed_at is not null from auth.users u where u.id=p_user
$$;

create function public.admin_collector(p_owner uuid,p_username text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  v_user uuid;
begin
  perform private.require_cockpit_owner(p_owner);
  select p.user_id into v_user from private.profiles p where p.active and p.alias=p_username;
  if v_user is null then raise exception 'Collector not found' using errcode='PT404'; end if;
  return (
    select jsonb_build_object('email',c.email,'confirmed',c.confirmed,
      'openTrades',(select count(*) from private.trades t
        where v_user in (t.proposer,t.recipient) and t.state in ('proposed','accepted')),
      'completedTrades',(select count(*) from private.trades t
        where v_user in (t.proposer,t.recipient) and t.state='completed'),
      -- The same rules as admin_collectors, so the albums add up to its totals.
      'albums',coalesce((select jsonb_agg(to_jsonb(a) order by a.album) from (
        select i.edition as album,
          (select b.title_en from private.albums b where b.id=i.edition) as en,
          (select b.title_el from private.albums b where b.id=i.edition) as el,
          coalesce(max(m.mode),'full') as mode,
          (select count(*) from private.sticker_codes s where s.edition=i.edition) as total,
          count(*) filter (where m.mode is null) as stickers,
          count(*) filter (where i.quantity=1 and m.mode is null) as singles,
          coalesce(sum(i.quantity-1),0) as duplicates,
          coalesce(sum(greatest(0,i.quantity-1-i.reserved)),0) as available
        from private.inventory i left join private.collection_modes m
          on m.user_id=i.user_id and m.edition=i.edition
        where i.user_id=v_user and i.quantity>0 and (m.mode is null or m.mode='duplicates')
        group by i.edition) a),'[]'::jsonb))
    from private.account_contact(v_user) c);
end $$;

grant create on schema public to cockpit_reader;
alter function public.admin_collector(uuid,text) owner to cockpit_reader;
revoke create on schema public from cockpit_reader;
revoke all on function private.account_contact(uuid) from public,anon,authenticated;
grant execute on function private.account_contact(uuid) to cockpit_reader;
revoke all on function public.admin_collector(uuid,text) from public,anon,authenticated;
grant execute on function public.admin_collector(uuid,text) to authenticated;
revoke cockpit_reader from current_user;
