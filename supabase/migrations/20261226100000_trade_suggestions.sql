-- Every collector takes part in trade suggestions. Owner decision of 26 December 2026.
-- Matching was opt-in per album, needed an area and lapsed after 30 days; distance is
-- now only a filter of the viewer. Collector search already listed everyone with the
-- same username, area and stickers, so this shows no new data to anyone.
-- Additive: installed clients keep using collector_matches and save_match_settings.
-- Remove both, and private.match_settings, once no installed client calls them.
-- Rollback after restoring the previous client: grant sticker_trader to current_user,
-- drop function public.trade_suggestions(uuid,text,uuid,smallint), revoke sticker_trader
-- from current_user. No stored data changes.

-- p_match returns one collector with every code. p_band keeps those at most that far.
create function public.trade_suggestions(p_owner uuid,p_edition text,p_match uuid default null,
  p_band smallint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_area text;
  v_terms integer;
begin
  v_actor := private.community_actor(p_owner);
  if p_band not between 0 and 3
  then raise exception 'Unknown distance' using errcode='22023'; end if;
  if not exists(select from private.sticker_codes where edition=p_edition)
  then raise exception 'Unknown edition' using errcode='22023'; end if;
  perform private.limit_requests(v_actor);
  select area into v_area from private.profile_locations where user_id=v_actor;
  select max(version) into v_terms from private.terms;
  return jsonb_build_object('hasArea',v_area is not null,'matches',(
    with candidates as materialized (
      select p.user_id,p.match_id,p.alias,l.area,b.band,
        private.collection_mode(p.user_id,p_edition) mode
      from private.profiles p
      left join private.profile_locations l using(user_id)
      left join private.area_bands b on b.from_area=v_area and b.to_area=l.area
      where p.active and p.alias is not null and p.terms_version=v_terms and p.user_id<>v_actor
        and (p_match is null or p.match_id=p_match)
        and (p_band is null or b.band<=p_band)
        and not exists(select from private.collector_blocks x
          where (x.blocker,x.blocked) in ((v_actor,p.user_id),(p.user_id,v_actor)))
    ), spare as materialized (
      select code from private.inventory
      where user_id=v_actor and edition=p_edition and quantity>reserved+1
        and private.collection_mode(v_actor,p_edition)<>'missing'
    ), wanted as materialized (
      select c.code from private.sticker_codes c
      where c.edition=p_edition and private.needs_code(v_actor,p_edition,c.code)
        and not exists(select from private.incoming_claims x
          where (x.receiver,x.edition,x.code)=(v_actor,p_edition,c.code))
    ), claimed as materialized (
      select receiver,code from private.incoming_claims where edition=p_edition
    ), needed as (
      -- private.needs_code, written as joins: one call per collector and sticker is too slow.
      select c.user_id,s.code from candidates c cross join spare s
      where c.mode not in ('duplicates','missing')
        -- Someone who never opened this album has no gaps in it.
        and exists(select from private.inventory h where h.user_id=c.user_id and h.edition=p_edition)
        and not exists(select from private.inventory h
          where h.user_id=c.user_id and h.edition=p_edition and h.code=s.code)
      union all
      select c.user_id,s.code from candidates c
      join private.missing_stickers h on h.user_id=c.user_id and h.edition=p_edition
      join spare s on s.code=h.code
      where c.mode='missing'
    ), gives as materialized (
      select n.user_id,n.code from needed n
      where not exists(select from claimed x where x.receiver=n.user_id and x.code=n.code)
    ), receives as materialized (
      select c.user_id,i.code from candidates c
      join private.inventory i on i.user_id=c.user_id and i.edition=p_edition and i.quantity>i.reserved+1
      join wanted w on w.code=i.code
      where c.mode<>'missing'
    ), ranked as (
      select c.*,least(coalesce(g.total,0),coalesce(r.total,0)) mutual,
        case when g.total>0 and r.total>0 then least(g.total,r.total)
          else coalesce(g.total,0)+coalesce(r.total,0) end pairs,
        row_number() over (order by least(coalesce(g.total,0),coalesce(r.total,0)) desc,
          coalesce(r.total,0) desc,coalesce(g.total,0) desc,c.band nulls last,c.match_id) n
      from candidates c
      left join (select user_id,count(*) total from gives group by user_id) g using(user_id)
      left join (select user_id,count(*) total from receives group by user_id) r using(user_id)
      where coalesce(g.total,0)+coalesce(r.total,0)>0
    )
    select coalesce(jsonb_agg(jsonb_build_object('id',match_id,'alias',alias,'area',area,'band',band,'pairs',pairs,
      'give',array(select code from gives where user_id=k.user_id order by code
        limit case when p_match is null then least(3,pairs) end),
      'receive',array(select code from receives where user_id=k.user_id order by code
        limit case when p_match is null then least(3,pairs) end)) order by n),'[]'::jsonb)
    from ranked k where n<=20));
end $$;

grant sticker_trader to current_user;
grant create on schema public to sticker_trader;
alter function public.trade_suggestions(uuid,text,uuid,smallint) owner to sticker_trader;
revoke create on schema public from sticker_trader;
revoke all on function public.trade_suggestions(uuid,text,uuid,smallint) from public,anon,authenticated;
grant execute on function public.trade_suggestions(uuid,text,uuid,smallint) to authenticated;
revoke sticker_trader from current_user;
