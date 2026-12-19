-- Simple collection modes: "I only have duplicates" and "I only need these".
-- Duplicates-only spares reuse private.inventory (quantity = spares + 1, the
-- implicit kept copy), so matches/trades/public spares keep working and
-- unlisted stickers stay unknown instead of reading as missing.
-- Missing-only needs live in private.missing_stickers; hidden inventory rows
-- are preserved for a later merge into a full album but never exposed.
-- Rollback: drop commit_collection, its role collection_writer and the two
-- tables, recreate the replaced functions from their previous migrations.
create table private.collection_modes (
  user_id uuid not null references private.profiles on delete cascade,
  edition text not null,
  mode text not null check (mode in ('duplicates','missing')),
  primary key (user_id,edition)
);
create table private.missing_stickers (
  user_id uuid not null references private.profiles on delete cascade,
  edition text not null,
  code text not null,
  primary key (user_id,edition,code),
  foreign key (edition,code) references private.sticker_codes
);
alter table private.collection_modes enable row level security;
alter table private.missing_stickers enable row level security;
revoke all on private.collection_modes,private.missing_stickers from public,anon,authenticated;
grant select on private.collection_modes,private.missing_stickers to authenticated;
create policy own_collection_modes on private.collection_modes for select to authenticated
  using (user_id=(select auth.uid()));
create policy own_missing_stickers on private.missing_stickers for select to authenticated
  using (user_id=(select auth.uid()));

create function private.collection_mode(p_user uuid,p_edition text) returns text
language sql stable security invoker set search_path='' as $$
  select coalesce((select mode from private.collection_modes
    where user_id=p_user and edition=p_edition),'full')
$$;
-- True only when the collector is known to need the sticker: full albums need
-- unowned codes, missing-only needs listed codes, duplicates-only needs none.
create function private.needs_code(p_user uuid,p_edition text,p_code text) returns boolean
language sql stable security invoker set search_path='' as $$
  select case private.collection_mode(p_user,p_edition)
    when 'duplicates' then false
    when 'missing' then exists(select from private.missing_stickers
      where user_id=p_user and edition=p_edition and code=p_code)
    else not exists(select from private.inventory
      where user_id=p_user and edition=p_edition and code=p_code)
  end
$$;
revoke all on function private.collection_mode(uuid,text),private.needs_code(uuid,text,text)
  from public,anon,authenticated;

-- Mode, missing list and stock change in one transaction behind the same
-- revision compare-and-swap as commit_inventory (PT409 when stale). Another
-- device therefore never reads a duplicates or missing list as a full album,
-- and the revision bump reaches it through the inventory_versions hint.
-- Not rate limited, like commit_inventory: it only writes the caller's rows,
-- and missing-only lists change on every tap.
create role collection_writer nologin noinherit nobypassrls;
grant collection_writer to current_user;
grant usage on schema public,private to collection_writer;
grant execute on function private.request_uid(),private.apply_inventory(uuid,bigint,jsonb)
  to collection_writer;
-- update(user_id) exists only for the per-account row lock commit_inventory takes.
-- The policy rejects any actual update.
grant select(user_id,active),update(user_id) on private.profiles to collection_writer;
create policy collection_profile on private.profiles for select to collection_writer
  using (user_id=private.request_uid());
create policy collection_profile_lock on private.profiles for update to collection_writer
  using (user_id=private.request_uid()) with check (false);
grant select(edition,code) on private.sticker_codes to collection_writer;
create policy collection_codes on private.sticker_codes for select to collection_writer
  using (edition not in ('hoops-demo','special-demo'));
grant select,insert,update(mode),delete on private.collection_modes to collection_writer;
create policy collection_own_modes on private.collection_modes to collection_writer
  using (user_id=private.request_uid()) with check (user_id=private.request_uid());
grant select,insert,delete on private.missing_stickers to collection_writer;
create policy collection_own_missing on private.missing_stickers to collection_writer
  using (user_id=private.request_uid()) with check (user_id=private.request_uid());
grant select,insert,update(revision) on public.inventory_versions to collection_writer;
create policy collection_versions on public.inventory_versions to collection_writer
  using (user_id=private.request_uid()) with check (user_id=private.request_uid());

-- p_states: [{"edition":"...","mode":"full|duplicates|missing","missing":["code",...]}]
-- p_changes: the commit_inventory batch, possibly empty. Returns the new revision.
create function public.commit_collection(
  p_owner uuid,p_revision bigint,p_states jsonb,p_changes jsonb default '[]'::jsonb
) returns bigint language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid := private.request_uid();
  v_current bigint;
  v_state record;
begin
  if v_actor is null or v_actor is distinct from p_owner then
    raise exception 'Wrong session' using errcode='42501';
  end if;
  perform from private.profiles where user_id=v_actor and active for update;
  if not found then raise exception 'Inactive account' using errcode='42501'; end if;
  select revision into v_current from public.inventory_versions where user_id=v_actor;
  if p_revision is distinct from coalesce(v_current,0) then
    raise exception 'Stale inventory' using errcode='PT409';
  end if;
  if jsonb_typeof(p_states) is distinct from 'array' or jsonb_array_length(p_states) not between 1 and 20
     or octet_length(p_states::text)>100000 or jsonb_typeof(p_changes) is distinct from 'array'
     or exists(select from jsonb_array_elements(p_states) e group by e->>'edition' having count(*)>1)
  then raise exception 'Invalid collection state' using errcode='22023'; end if;
  for v_state in select e->>'edition' edition,e->>'mode' mode,e->'missing' missing,e body
    from jsonb_array_elements(p_states) e
  loop
    if jsonb_typeof(v_state.body) is distinct from 'object'
       or jsonb_typeof(v_state.body->'edition') is distinct from 'string'
       or v_state.mode is null or v_state.mode not in ('full','duplicates','missing')
       or not exists(select from private.sticker_codes where edition=v_state.edition)
    then raise exception 'Invalid collection state' using errcode='22023'; end if;
    if jsonb_typeof(v_state.missing) is distinct from 'array' or jsonb_array_length(v_state.missing)>1000
       or exists(select from jsonb_array_elements(v_state.missing) c where jsonb_typeof(c)<>'string')
       or exists(select from jsonb_array_elements_text(v_state.missing) c group by c having count(*)>1)
       or exists(select from jsonb_array_elements_text(v_state.missing) c
         where not exists(select from private.sticker_codes s where s.edition=v_state.edition and s.code=c))
    then raise exception 'Invalid missing list' using errcode='22023'; end if;
    if v_state.mode='full' then
      delete from private.collection_modes where user_id=v_actor and edition=v_state.edition;
    else
      insert into private.collection_modes(user_id,edition,mode) values(v_actor,v_state.edition,v_state.mode)
      on conflict(user_id,edition) do update set mode=excluded.mode;
    end if;
    delete from private.missing_stickers where user_id=v_actor and edition=v_state.edition;
    insert into private.missing_stickers(user_id,edition,code)
      select v_actor,v_state.edition,c from jsonb_array_elements_text(v_state.missing) c;
  end loop;
  -- Same lock, same revision: apply_inventory validates the stock and bumps it.
  if jsonb_array_length(p_changes)>0 then
    return private.apply_inventory(p_owner,p_revision,p_changes);
  end if;
  insert into public.inventory_versions(user_id,revision) values(v_actor,p_revision+1)
  on conflict(user_id) do update set revision=excluded.revision;
  return p_revision+1;
end $$;
-- Hosted Postgres requires CREATE on the schema to hand a function to a new owner.
grant create on schema public to collection_writer;
alter function public.commit_collection(uuid,bigint,jsonb,jsonb) owner to collection_writer;
revoke create on schema public from collection_writer;
revoke all on function public.commit_collection(uuid,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.commit_collection(uuid,bigint,jsonb,jsonb) to authenticated;
revoke collection_writer from current_user;

create or replace function public.inventory_snapshot() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('owner',p.user_id,'revision',coalesce(v.revision,0),
   'library',coalesce((
     select jsonb_object_agg(i.edition,i.stock) from (
       select edition,jsonb_object_agg(code,quantity) stock from private.inventory
       where user_id=p.user_id group by edition
     ) i
   ),'{}'::jsonb),
   'modes',coalesce((select jsonb_object_agg(edition,mode) from private.collection_modes
     where user_id=p.user_id),'{}'::jsonb),
   'missing',coalesce((
     select jsonb_object_agg(m.edition,m.codes) from (
       select edition,jsonb_agg(code order by length(code),code collate "C") codes
       from private.missing_stickers where user_id=p.user_id group by edition
     ) m
   ),'{}'::jsonb))
 from private.profiles p left join public.inventory_versions v using(user_id)
 where p.user_id=(select auth.uid())
$$;

-- Matcher/trader roles read modes and missing lists through RLS policies.
grant sticker_matcher to current_user;
grant sticker_trader to current_user;
grant select on private.collection_modes,private.missing_stickers to sticker_matcher,sticker_trader;
grant delete on private.missing_stickers to sticker_trader;
grant execute on function private.collection_mode(uuid,text),private.needs_code(uuid,text,text)
  to sticker_matcher,sticker_trader;
create policy matching_modes on private.collection_modes for select to sticker_matcher using (true);
create policy matching_missing on private.missing_stickers for select to sticker_matcher using (true);
create policy trading_modes on private.collection_modes for select to sticker_trader using (true);
create policy trading_missing on private.missing_stickers for select to sticker_trader using (true);
create policy trading_missing_delete on private.missing_stickers for delete to sticker_trader using (true);

-- One-way matches for simple modes; pairs counts useful stickers either way.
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
    where private.collection_mode(p_owner,p_edition)<>'missing'
      and private.needs_code(c.user_id,p_edition,i.code)
      and not exists(select from private.incoming_claims x where (x.receiver,x.edition,x.code)=(c.user_id,p_edition,i.code))
  ), receives as (
    select c.user_id,i.code from candidates c
    join private.inventory i on i.user_id=c.user_id and i.edition=p_edition and i.quantity>i.reserved+1
    where private.collection_mode(c.user_id,p_edition)<>'missing'
      and private.needs_code(p_owner,p_edition,i.code)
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
      'duplicates',case when private.collection_mode(v_user,p_edition)='missing' then '[]'::jsonb
        else coalesce((select jsonb_agg(jsonb_build_object('code',i.code,'available',i.quantity-1-i.reserved)
          order by length(i.code),i.code collate "C")
        from private.inventory i where i.user_id=v_user and i.edition=p_edition and i.quantity>i.reserved+1),'[]'::jsonb) end,
      'missing',case private.collection_mode(v_user,p_edition)
        when 'duplicates' then '[]'::jsonb
        when 'missing' then coalesce((select jsonb_agg(m.code order by length(m.code),m.code collate "C")
          from private.missing_stickers m where m.user_id=v_user and m.edition=p_edition),'[]'::jsonb)
        else coalesce((select jsonb_agg(s.code order by length(s.code),s.code collate "C")
          from private.sticker_codes s where s.edition=p_edition
            and not exists(select from private.inventory i where (i.user_id,i.edition,i.code)=(v_user,p_edition,s.code))),
          '[]'::jsonb) end)
    from private.profiles p left join private.profile_locations l using(user_id) where p.user_id=v_user);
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
  with mine as (
    select code,quantity-1-reserved spare from private.inventory where user_id=v_actor and edition=p_edition
  ), others as (
    select p.user_id,p.match_id,p.alias,p.avatar,l.area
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
    where private.collection_mode(i.user_id,p_edition)<>'missing'
      and private.needs_code(v_actor,p_edition,i.code)
      and not exists(select from private.incoming_claims c where (c.receiver,c.edition,c.code)=(v_actor,p_edition,i.code))
    group by i.user_id
  ), give as (
    select o.user_id,count(*) n,(array_agg(m.code order by length(m.code),m.code collate "C"))[1:5] codes
    from others o join mine m on m.spare>0
    where private.collection_mode(v_actor,p_edition)<>'missing'
      and private.needs_code(o.user_id,p_edition,m.code)
      and not exists(select from private.incoming_claims c where (c.receiver,c.edition,c.code)=(o.user_id,p_edition,m.code))
    group by o.user_id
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
  -- Simple modes: a duplicates-only collector never receives, a missing-only
  -- collector only receives listed codes and never gives spares.
  if private.collection_mode(v_actor,p_edition)='missing' and jsonb_array_length(p_give)>0
     or private.collection_mode(v_partner,p_edition)='missing' and jsonb_array_length(p_receive)>0
     or (private.collection_mode(v_partner,p_edition)<>'full' and exists(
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
    or private.collection_mode(t.giver,v_trade.edition)='missing'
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

create or replace function private.settle_trade(p_trade uuid,p_actor uuid,p_how text) returns void
language plpgsql security invoker set search_path='' as $$
declare
  v private.trades;
  v_lines integer;
  v_moved integer;
begin
  select * into v from private.trades where id=p_trade;
  perform from private.inventory i join private.trade_items t on i.edition=v.edition and i.code=t.code
    where t.trade_id=p_trade and i.user_id in (v.proposer,v.recipient)
    order by i.user_id,i.code collate "C" for update of i;
  select count(*) into v_lines from private.trade_items where trade_id=p_trade;
  update private.inventory i set quantity=i.quantity-t.units,reserved=i.reserved-t.units
    from private.trade_items t
    where t.trade_id=p_trade and (i.user_id,i.edition,i.code)=(t.giver,v.edition,t.code) and i.reserved>=t.units;
  get diagnostics v_moved = row_count;
  if v_moved<>v_lines then raise exception 'Hold invariant violated for trade %',p_trade; end if;
  insert into private.inventory(user_id,edition,code,quantity)
    select case when t.giver=v.proposer then v.recipient else v.proposer end,v.edition,t.code,t.units
    from private.trade_items t where t.trade_id=p_trade
  on conflict (user_id,edition,code) do update set quantity=private.inventory.quantity+excluded.quantity;
  delete from private.incoming_claims where trade_id=p_trade;
  delete from private.missing_stickers m using private.trade_items t
    where t.trade_id=p_trade and m.edition=v.edition and m.code=t.code
      and m.user_id=case when t.giver=v.proposer then v.recipient else v.proposer end;
  -- Both devices refetch. Their next write must start from the settled counts.
  insert into public.inventory_versions as iv(user_id,revision)
    select u,1 from unnest(array[v.proposer,v.recipient]) u
  on conflict (user_id) do update set revision=iv.revision+1;
  update private.trades set completed_at=now(),completion=p_how where id=p_trade;
  perform private.move_trade(p_trade,p_actor,'completed');
end $$;

revoke sticker_matcher from current_user;
revoke sticker_trader from current_user;

-- Public spares exclude missing-only hidden inventory.
grant album_spares_reader to current_user;
grant select on private.collection_modes to album_spares_reader;
grant execute on function private.collection_mode(uuid,text) to album_spares_reader;
create policy spares_modes on private.collection_modes for select to album_spares_reader using (true);
create or replace function public.album_spares(p_album text)
returns table(code text, collectors bigint, spares bigint)
language sql stable security definer set search_path='' as $$
  select i.code, count(*), sum(i.quantity - i.reserved - 1)
  from private.inventory i
  join private.profiles p on p.user_id=i.user_id
  join private.albums a on a.id=i.edition
  where i.edition=p_album and i.quantity>i.reserved+1
    and private.collection_mode(i.user_id,i.edition)<>'missing'
    and a.status='live' and p.active and p.deleted_at is null
  group by i.code
  order by i.code limit 1000
$$;
revoke album_spares_reader from current_user;
revoke all on function public.album_spares(text) from public,anon,authenticated;
grant execute on function public.album_spares(text) to anon,authenticated;

create or replace function private.erase_collector() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_user uuid := old.id;
begin
  -- Serializes with trade and chat commands that lock the profile.
  perform from private.profiles where user_id=v_user for update;
  if not found then return old; end if;
  if private.deletion_pending(v_user)
  then raise exception 'Resolve pending trades and reports before deleting the account' using errcode='PT409'; end if;

  -- Deleting conversations removes every message in them, the partner's included.
  -- Without the deleted collector the partner can no longer open them.
  delete from private.conversations where v_user in (user_a,user_b);
  update private.message_reports set body=null,reported=null where reported=v_user;
  delete from private.friendships where v_user in (user_a,user_b);
  delete from private.collector_blocks where v_user in (blocker,blocked);
  delete from public.chat_versions where user_id=v_user;
  delete from private.incoming_claims where receiver=v_user;
  delete from private.missing_stickers where user_id=v_user;
  delete from private.collection_modes where user_id=v_user;
  delete from private.inventory where user_id=v_user;
  delete from public.inventory_versions where user_id=v_user;
  delete from private.profile_locations where user_id=v_user;
  delete from private.location_events where user_id=v_user;
  delete from private.match_requests where user_id=v_user;
  delete from private.trade_commands where actor=v_user;

  begin
    delete from private.profiles where user_id=v_user;
  exception when foreign_key_violation then
    -- Trades, ratings or reports still point here. A new match_id breaks old links.
    update private.profiles set alias=null,avatar=null,language='en',terms_version=null,
      terms_accepted_at=null,email_verified_at=null,active=false,deleted_at=now(),
      match_id=gen_random_uuid()
    where user_id=v_user;
  end;
  return old;
end $$;
