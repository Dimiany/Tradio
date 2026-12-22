-- Rollback after restoring the previous admin client: grant cockpit_reader to current_user,
-- drop function public.admin_collectors(uuid,text,text,integer), revoke select(created_at)
-- on private.profiles and select(user_id) on private.activity_days from cockpit_reader,
-- then revoke cockpit_reader from current_user. No stored data changes.
grant cockpit_reader to current_user;
grant select(created_at) on private.profiles to cockpit_reader;
grant select(user_id) on private.activity_days to cockpit_reader;

create function public.admin_collectors(p_owner uuid,p_search text,p_after text,p_days integer)
returns table(username text,joined date,last_active date,singles bigint,duplicates bigint,available bigint)
language plpgsql stable security definer set search_path='' as $$
declare
  today date := (now() at time zone 'utc')::date;
begin
  perform private.require_cockpit_owner(p_owner);
  if p_search is null or char_length(p_search)>30 or char_length(p_after)>30
     or p_days is null or p_days not in (0,1,7,30) then
    raise exception 'Invalid directory filter' using errcode='22023';
  end if;
  -- Fetch one extra alias to signal the next page. Aggregate stock only for this page.
  return query
    with page as materialized (
      select p.user_id,p.alias,(p.created_at at time zone 'utc')::date as registered
      from private.profiles p
      where p.active and p.alias is not null
        and strpos(lower(p.alias),lower(btrim(p_search)))>0
        and (p_after is null or lower(p.alias)>lower(p_after))
        and (p_days=0 or exists (
          select from private.activity_days d where d.user_id=p.user_id
            and d.day between today-p_days+1 and today))
      order by lower(p.alias) limit 21
    )
    select c.alias,c.registered,
      (select max(d.day) from private.activity_days d where d.user_id=c.user_id
        and d.day between today-29 and today),
      stats.one_copy,stats.extras,stats.free
    from page c cross join lateral (
      select count(*) filter (where i.quantity=1 and m.mode is null) as one_copy,
        coalesce(sum(i.quantity-1),0)::bigint as extras,
        coalesce(sum(greatest(0,i.quantity-1-i.reserved)),0)::bigint as free
      from private.inventory i left join private.collection_modes m
        on m.user_id=i.user_id and m.edition=i.edition
      where i.user_id=c.user_id and i.quantity>0 and (m.mode is null or m.mode='duplicates')
    ) stats order by lower(c.alias);
end $$;

grant create on schema public to cockpit_reader;
alter function public.admin_collectors(uuid,text,text,integer) owner to cockpit_reader;
revoke create on schema public from cockpit_reader;
revoke all on function public.admin_collectors(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.admin_collectors(uuid,text,text,integer) to authenticated;
revoke cockpit_reader from current_user;
