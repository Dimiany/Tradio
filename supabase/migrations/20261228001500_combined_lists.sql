-- Both simple lists are declarations. Mode still remembers the last editor for installed
-- clients. Never infer gaps in a simple list. A spare cannot also be a need for that code.
-- Rollback: restore the functions below with CREATE OR REPLACE from 20261219180000,
-- except trade_suggestions (20261226100000), search_collectors (20261226110000)
-- and watch_available (20261222153000). Recreate reveal_spares from 20261222153000.
-- No data rewrite. Existing owners, signatures and grants are retained.
grant sticker_matcher,sticker_trader,album_spares_reader,sticker_watcher to current_user;

create or replace function private.needs_code(p_user uuid,p_edition text,p_code text) returns boolean
language sql stable security invoker set search_path='' as $$
  select case private.collection_mode(p_user,p_edition)
    when 'full' then not exists(select from private.inventory
      where user_id=p_user and edition=p_edition and code=p_code)
    else exists(select from private.missing_stickers
      where user_id=p_user and edition=p_edition and code=p_code)
      and not exists(select from private.inventory
        where user_id=p_user and edition=p_edition and code=p_code and quantity>1)
  end
$$;

create or replace function private.reciprocal_matches(p_owner uuid,p_edition text,p_match uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  with viewer as (
    select l.area,s.max_band from private.match_settings s
    join private.profile_locations l using(user_id)
    join private.profiles p using(user_id)
    where s.user_id=p_owner and s.edition=p_edition and p.alias is not null
      and s.confirmed_at>now()-interval '30 days'
  ), candidates as materialized (
    select s.user_id,p.match_id,p.alias,b.band,s.confirmed_at
    from viewer v join private.area_bands b on b.from_area=v.area and b.band<=v.max_band
    join private.profile_locations l on l.area=b.to_area
    join private.match_settings s on s.user_id=l.user_id and s.edition=p_edition and b.band<=s.max_band
    join private.profiles p on p.user_id=s.user_id and p.alias is not null
    where s.user_id<>p_owner and s.confirmed_at>now()-interval '30 days'
      and (p_match is null or p.match_id=p_match)
      and not exists(select from private.collector_blocks where blocker=p_owner and blocked=s.user_id)
      and not exists(select from private.collector_blocks where blocker=s.user_id and blocked=p_owner)
  ), gives as (
    select c.user_id,i.code from candidates c
    join private.inventory i on i.user_id=p_owner and i.edition=p_edition and i.quantity>i.reserved+1
    where private.needs_code(c.user_id,p_edition,i.code)
      and not exists(select from private.incoming_claims x where (x.receiver,x.edition,x.code)=(c.user_id,p_edition,i.code))
  ), receives as (
    select c.user_id,i.code from candidates c
    join private.inventory i on i.user_id=c.user_id and i.edition=p_edition and i.quantity>i.reserved+1
    where private.needs_code(p_owner,p_edition,i.code)
      and not exists(select from private.incoming_claims x where (x.receiver,x.edition,x.code)=(p_owner,p_edition,i.code))
  ), ranked as (
    select c.*, case when coalesce(g.total,0)>0 and coalesce(r.total,0)>0 then least(g.total,r.total) else coalesce(g.total,0)+coalesce(r.total,0) end pairs
    from candidates c
    left join (select user_id,count(*) total from gives group by user_id) g using(user_id)
    left join (select user_id,count(*) total from receives group by user_id) r using(user_id)
    where coalesce(g.total,0)+coalesce(r.total,0)>0
    order by pairs desc,band,confirmed_at desc,user_id
    limit 20
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',match_id,'alias',alias,'band',band,'pairs',pairs,
    'give',array(select code from gives where user_id=r.user_id order by code limit case when p_match is null then least(3,pairs) end),
    'receive',array(select code from receives where user_id=r.user_id order by code limit case when p_match is null then least(3,pairs) end))
    order by pairs desc,band,confirmed_at desc,user_id),'[]'::jsonb) from ranked r
$$;

create or replace function public.trade_suggestions(p_owner uuid,p_edition text,p_match uuid default null,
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
      where c.mode in ('duplicates','missing')
        and not exists(select from private.inventory i
          where i.user_id=c.user_id and i.edition=p_edition and i.code=s.code and i.quantity>1)
    ), gives as materialized (
      select n.user_id,n.code from needed n
      where not exists(select from claimed x where x.receiver=n.user_id and x.code=n.code)
    ), receives as materialized (
      select c.user_id,i.code from candidates c
      join private.inventory i on i.user_id=c.user_id and i.edition=p_edition and i.quantity>i.reserved+1
      join wanted w on w.code=i.code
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
    where o.mode in ('duplicates','missing')
      and not exists(select from private.inventory i
        where i.user_id=o.user_id and i.edition=p_edition and i.code=s.code and i.quantity>1)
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

create or replace function public.collector_card(p_owner uuid,p_id uuid,p_edition text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_user uuid;
begin
  v_actor := private.community_actor(p_owner);
  if not exists(select from private.sticker_codes where edition=p_edition)
  then raise exception 'Unknown edition' using errcode='22023'; end if;
  perform private.limit_requests(v_actor);
  select p.user_id into v_user from private.profiles p
    where p.match_id=p_id and p.active and p.alias is not null
      and not exists(select from private.collector_blocks b
        where (b.blocker,b.blocked) in ((v_actor,p.user_id),(p.user_id,v_actor)));
  if v_user is null then raise exception 'Collector not found' using errcode='PT404'; end if;
  return (
    select private.trust_stats(p.user_id,private.reputation(p.user_id)) ||
      jsonb_build_object('id',p.match_id,'alias',p.alias,'avatar',p.avatar,'area',l.area,
      'band',(select b.band from private.profile_locations me
        join private.area_bands b on b.from_area=me.area and b.to_area=l.area where me.user_id=v_actor),
      'reputation',private.reputation(p.user_id),
      'mode',private.collection_mode(v_user,p_edition),
      'duplicates',coalesce((select jsonb_agg(jsonb_build_object('code',i.code,'available',i.quantity-1-i.reserved)
          order by length(i.code),i.code collate "C")
        from private.inventory i where i.user_id=v_user and i.edition=p_edition and i.quantity>i.reserved+1),'[]'::jsonb),
      'missing',case when private.collection_mode(v_user,p_edition)<>'full' then coalesce((select jsonb_agg(m.code order by length(m.code),m.code collate "C")
          from private.missing_stickers m where m.user_id=v_user and m.edition=p_edition
            and private.needs_code(v_user,p_edition,m.code)),'[]'::jsonb)
        else coalesce((select jsonb_agg(s.code order by length(s.code),s.code collate "C")
          from private.sticker_codes s where s.edition=p_edition
            and not exists(select from private.inventory i where (i.user_id,i.edition,i.code)=(v_user,p_edition,s.code))),
          '[]'::jsonb) end)
    from private.profiles p left join private.profile_locations l using(user_id) where p.user_id=v_user);
end $$;

create or replace function public.propose_trade(
  p_owner uuid,p_request uuid,p_edition text,p_match uuid,p_give jsonb,p_receive jsonb,p_slot bigint default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_prior jsonb;
  v_partner uuid;
  v_missing text[];
  v_starts timestamptz;
  v_trade uuid;
begin
  v_actor := private.community_actor(p_owner);
  v_prior := private.begin_trade_command(v_actor,p_request,
    md5(jsonb_build_array('propose',p_edition,p_match,p_give,p_receive,p_slot)::text));
  if v_prior is not null then return v_prior; end if;
  perform private.trade_lines(p_give);
  perform private.trade_lines(p_receive);
  if (select count(distinct x.code) from (select code from private.trade_lines(p_give)
      union all select code from private.trade_lines(p_receive)) x)
    <> jsonb_array_length(p_give)+jsonb_array_length(p_receive)
  then raise exception 'Each sticker may appear once in a trade' using errcode='22023'; end if;
  if exists(select from (select code from private.trade_lines(p_give)
      union all select code from private.trade_lines(p_receive)) x
    where not exists(select from private.sticker_codes s where s.edition=p_edition and s.code=x.code))
  then raise exception 'Unknown sticker' using errcode='22023'; end if;
  if (select count(*) from private.trades where proposer=v_actor and created_at>now()-interval '1 day')>=3
  then raise exception 'Daily proposal limit' using errcode='PT429'; end if;
  if private.pending_trades(v_actor)>=10
  then raise exception 'Too many pending trades' using errcode='PT429'; end if;

  select p.user_id into v_partner from private.profiles p
    where p.match_id=p_match and p.active and p.alias is not null and p.user_id<>v_actor
      and p.terms_version=(select max(version) from private.terms)
      and not exists(select from private.collector_blocks b
        where (b.blocker,b.blocked) in ((v_actor,p.user_id),(p.user_id,v_actor)));
  if v_partner is null then raise exception 'Collector unavailable' using errcode='PT409'; end if;
  if (private.collection_mode(v_partner,p_edition)<>'full' and exists(
       select from private.trade_lines(p_give) g where not private.needs_code(v_partner,p_edition,g.code)))
     or (private.collection_mode(v_actor,p_edition)<>'full' and exists(
       select from private.trade_lines(p_receive) r where not private.needs_code(v_actor,p_edition,r.code)))
  then raise exception 'Not needed in simple list' using errcode='22023'; end if;
  select array_agg(x.code order by x.code collate "C") into v_missing from (
    select g.code,g.units,v_actor giver from private.trade_lines(p_give) g
    union all
    select r.code,r.units,v_partner from private.trade_lines(p_receive) r
  ) x
  where not exists(select from private.inventory i
    where (i.user_id,i.edition,i.code)=(x.giver,p_edition,x.code) and i.quantity-1-i.reserved>=x.units);
  if v_missing is not null then
    raise exception 'No longer available: %',array_to_string(v_missing,', ')
      using errcode='PT409',detail=array_to_json(v_missing)::text;
  end if;
  if p_slot is not null then
    select s.starts_at into v_starts from private.slots s join private.venues v on v.id=s.venue_id
      where s.id=p_slot and v.active and s.booked<s.capacity
        and s.starts_at>now() and s.starts_at<=now()+interval '10 days';
    if not found then raise exception 'Choose an upcoming public slot' using errcode='22023'; end if;
  end if;

  insert into private.trades(edition,proposer,recipient,slot_id,expires_at)
    values (p_edition,v_actor,v_partner,p_slot,least(now()+interval '24 hours',coalesce(v_starts,'infinity')))
    returning id into v_trade;
  insert into private.trade_items(trade_id,edition,code,units,giver)
    select v_trade,p_edition,g.code,g.units,v_actor from private.trade_lines(p_give) g
    union all
    select v_trade,p_edition,r.code,r.units,v_partner from private.trade_lines(p_receive) r;
  insert into private.trade_events(trade_id,actor,from_state,to_state)
    values (v_trade,v_actor,null,'proposed');
  return private.finish_trade_command(v_actor,p_request,private.trade_json(v_trade,v_actor));
end $$;

create or replace function public.accept_trade(p_owner uuid,p_request uuid,p_trade uuid,p_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_prior jsonb;
  v_trade private.trades;
  v_slot private.slots;
  v_stale text[];
begin
  v_actor := private.community_actor(p_owner);
  v_prior := private.begin_trade_command(v_actor,p_request,
    md5(jsonb_build_array('accept',p_trade,p_version)::text));
  if v_prior is not null then return v_prior; end if;
  select * into v_trade from private.trades where id=p_trade for update;
  if not found or v_actor not in (v_trade.proposer,v_trade.recipient)
  then raise exception 'Trade not found' using errcode='PT404'; end if;
  if v_actor<>v_trade.recipient
  then raise exception 'Only the recipient can accept' using errcode='42501'; end if;
  if v_trade.state<>'proposed' or v_trade.version<>p_version
  then raise exception 'Trade changed' using errcode='PT409'; end if;
  if v_trade.expires_at<=now() then raise exception 'Trade expired' using errcode='PT410'; end if;

  if private.lock_parties(v_trade.proposer,v_trade.recipient)<>2
    or exists(select from private.collector_blocks b
      where (b.blocker,b.blocked) in ((v_trade.proposer,v_trade.recipient),(v_trade.recipient,v_trade.proposer)))
  then raise exception 'Collector unavailable' using errcode='PT409'; end if;
  if private.pending_trades(v_actor)>=10
  then raise exception 'Too many pending trades' using errcode='PT429'; end if;
  if v_trade.slot_id is not null then
    select * into v_slot from private.slots where id=v_trade.slot_id for update;
    if v_slot.booked>=v_slot.capacity or v_slot.starts_at<=now()
    then raise exception 'Slot unavailable' using errcode='PT409'; end if;
  end if;
  perform from private.inventory i join private.trade_items t
    on (i.user_id,i.edition,i.code)=(t.giver,v_trade.edition,t.code)
    where t.trade_id=p_trade order by i.user_id,i.code collate "C" for update of i;

  select array_agg(t.code order by t.code collate "C") into v_stale
  from private.trade_items t
  where t.trade_id=p_trade and (not exists(select from private.inventory i
    where (i.user_id,i.edition,i.code)=(t.giver,v_trade.edition,t.code) and i.quantity-1-i.reserved>=t.units)
    or (private.collection_mode(case when t.giver=v_trade.proposer then v_trade.recipient else v_trade.proposer end,v_trade.edition)<>'full'
      and not private.needs_code(case when t.giver=v_trade.proposer then v_trade.recipient else v_trade.proposer end,v_trade.edition,t.code)));
  if v_stale is not null then
    raise exception 'No longer available: %',array_to_string(v_stale,', ')
      using errcode='PT409',detail=array_to_json(v_stale)::text;
  end if;

  update private.inventory i set reserved=i.reserved+t.units from private.trade_items t
    where t.trade_id=p_trade and (i.user_id,i.edition,i.code)=(t.giver,v_trade.edition,t.code);
  insert into private.incoming_claims(receiver,edition,code,trade_id)
    select x.receiver,v_trade.edition,x.code,p_trade
    from (select code,case when giver=v_trade.proposer then v_trade.recipient else v_trade.proposer end receiver
          from private.trade_items where trade_id=p_trade) x
    where not exists(select from private.inventory i where (i.user_id,i.edition,i.code)=(x.receiver,v_trade.edition,x.code));
  if v_trade.slot_id is not null then
    update private.slots set booked=booked+1 where id=v_trade.slot_id;
  end if;
  update private.trades set accepted_at=now() where id=p_trade;
  perform private.move_trade(p_trade,v_actor,'accepted',now()+interval '10 days');
  return private.finish_trade_command(v_actor,p_request,private.trade_json(p_trade,v_actor));
end $$;

create or replace function public.album_spares(p_album text)
returns table(code text, collectors bigint, spares bigint)
language sql stable security definer set search_path='' as $$
  select i.code, count(*), sum(i.quantity - i.reserved - 1)
  from private.inventory i
  join private.profiles p on p.user_id=i.user_id
  join private.albums a on a.id=i.edition
  where i.edition=p_album and i.quantity>i.reserved+1
    and a.status='live' and p.active and p.deleted_at is null
  group by i.code
  order by i.code limit 1000
$$;

create or replace function private.watch_available(p_user uuid,p_edition text,p_code text,p_holder uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select from private.sticker_watches w
    join private.profiles me on me.user_id=w.user_id
    join private.profile_locations ml on ml.user_id=me.user_id
    join private.areas ma on ma.code=ml.area
    join private.inventory i on i.edition=w.edition and i.code=w.code and i.user_id<>me.user_id
    join private.profiles h on h.user_id=i.user_id
    join private.profile_locations hl on hl.user_id=h.user_id
    join private.areas ha on ha.code=hl.area and ha.country=ma.country and ma.country<>'other'
    where (w.user_id,w.edition,w.code)=(p_user,p_edition,p_code)
      and (p_holder is null or i.user_id=p_holder) and i.quantity>i.reserved+1
      and me.active and h.active and me.alias is not null and h.alias is not null
      and me.terms_version=(select max(version) from private.terms) and h.terms_version=me.terms_version
      and private.needs_code(p_user,p_edition,p_code)
      and not exists(select from private.incoming_claims c where (c.receiver,c.edition,c.code)=(p_user,p_edition,p_code))
      and not exists(select from private.collector_blocks b
        where (b.blocker,b.blocked) in ((p_user,h.user_id),(h.user_id,p_user)))
  )
$$;

-- Switching editors no longer reveals stock. Only an actual increase queues a spare.
drop trigger reveal_spares on private.collection_modes;

revoke sticker_matcher,sticker_trader,album_spares_reader,sticker_watcher from current_user;
