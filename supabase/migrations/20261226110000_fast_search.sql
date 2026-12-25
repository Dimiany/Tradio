-- Same results as before from search_collectors, computed with joins instead of two function
-- calls per collector and sticker. About 10 ms per collector meant a timeout near 800 collectors.
-- Signature, owner, grants, checks and ranking are unchanged; no stored data changes.
-- Rollback: run the definition in 20261219180000_simple_collection_modes.sql again, between
-- the same grant and revoke of sticker_trader.

grant sticker_trader to current_user;
create or replace function public.search_collectors(p_owner uuid,p_edition text,p_page integer default 0) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_area text;
  v_terms integer;
  v_rows jsonb;
begin
  v_actor := private.community_actor(p_owner);
  if p_page is null or p_page not between 0 and 49
  then raise exception 'Invalid page' using errcode='22023'; end if;
  if not exists(select from private.sticker_codes where edition=p_edition)
  then raise exception 'Unknown edition' using errcode='22023'; end if;
  perform private.limit_requests(v_actor);
  select area into v_area from private.profile_locations where user_id=v_actor;
  select max(version) into v_terms from private.terms;
  with spare as materialized (
    select code from private.inventory
    where user_id=v_actor and edition=p_edition and quantity>reserved+1
      and private.collection_mode(v_actor,p_edition)<>'missing'
  ), claimed as materialized (
    select receiver,code from private.incoming_claims where edition=p_edition
  ), wanted as materialized (
    select c.code from private.sticker_codes c
    where c.edition=p_edition and private.needs_code(v_actor,p_edition,c.code)
      and not exists(select from claimed x where x.receiver=v_actor and x.code=c.code)
  ), others as materialized (
    select p.user_id,p.match_id,p.alias,p.avatar,l.area,private.collection_mode(p.user_id,p_edition) mode
    from private.profiles p left join private.profile_locations l using(user_id)
    where p.active and p.alias is not null and p.terms_version=v_terms and p.user_id<>v_actor
      and (exists(select from private.inventory i where i.user_id=p.user_id and i.edition=p_edition)
        or exists(select from private.missing_stickers m where m.user_id=p.user_id and m.edition=p_edition))
      and not exists(select from private.collector_blocks b
        where (b.blocker,b.blocked) in ((v_actor,p.user_id),(p.user_id,v_actor)))
  ), receive as (
    select i.user_id,count(*) n,(array_agg(i.code order by length(i.code),i.code collate "C"))[1:5] codes
    from others o join private.inventory i
      on i.user_id=o.user_id and i.edition=p_edition and i.quantity>i.reserved+1
    join wanted w on w.code=i.code
    where o.mode<>'missing'
    group by i.user_id
  ), needed as (
    -- private.needs_code, written as joins: one call per collector and sticker is too slow.
    select o.user_id,s.code from others o cross join spare s
    where o.mode not in ('duplicates','missing')
      and not exists(select from private.inventory h
        where h.user_id=o.user_id and h.edition=p_edition and h.code=s.code)
    union all
    select o.user_id,s.code from others o
    join private.missing_stickers h on h.user_id=o.user_id and h.edition=p_edition
    join spare s on s.code=h.code
    where o.mode='missing'
  ), give as (
    select n.user_id,count(*) n,(array_agg(n.code order by length(n.code),n.code collate "C"))[1:5] codes
    from needed n
    where not exists(select from claimed x where x.receiver=n.user_id and x.code=n.code)
    group by n.user_id
  ), scored as (
    select o.user_id,o.match_id,o.alias,o.avatar,o.area,b.band,
      coalesce(r.n,0)::integer can_receive,coalesce(g.n,0)::integer can_give,
      least(coalesce(r.n,0),coalesce(g.n,0))::integer mutual,
      coalesce(r.codes,'{}') receive_codes,coalesce(g.codes,'{}') give_codes,
      private.reputation(o.user_id) rep
    from others o left join receive r using(user_id) left join give g using(user_id)
    left join private.area_bands b on b.from_area=v_area and b.to_area=o.area
    where coalesce(r.n,0)+coalesce(g.n,0)>0
  ), page as (
    select *,row_number() over (order by mutual desc,can_receive desc,
      (rep->>'rating')::numeric desc nulls last,band nulls last,match_id) n
    from scored
    order by n offset p_page*10 limit 11
  )
  select jsonb_agg(private.trust_stats(user_id,rep) || jsonb_build_object('id',match_id,'alias',alias,'avatar',avatar,'area',area,'band',band,
      'mutual',mutual,'canReceive',can_receive,'canGive',can_give,
      'receive',to_jsonb(receive_codes),'give',to_jsonb(give_codes),'reputation',rep) order by n)
  into v_rows from page;
  v_rows := coalesce(v_rows,'[]'::jsonb);
  return jsonb_build_object('page',p_page,'hasMore',jsonb_array_length(v_rows)>10,
    'results',coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(v_rows) with ordinality x(e,i)
      where i<=10),'[]'::jsonb));
end $$;
revoke sticker_trader from current_user;
