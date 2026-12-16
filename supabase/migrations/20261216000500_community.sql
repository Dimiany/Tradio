-- Sprint 7. Signed-in collectors see each other's spares and gaps, search for partners,
-- agree flexible trades, cancel only by mutual consent, confirm or auto-complete after
-- ten days, report problems at any time and rate completed trades.
-- Product decisions of 16 December 2026 supersede the private-inventory design.
grant sticker_trader to current_user;

-- Terms, avatars and verification.
create table private.terms (
  version integer primary key check (version>0),
  published_at timestamptz not null default now()
);
insert into private.terms(version) values (1);
alter table private.profiles
  add column avatar text check (avatar ~ '^a(0[1-9]|1[0-2])$'),
  add column terms_version integer references private.terms,
  add column terms_accepted_at timestamptz,
  add column email_verified_at timestamptz,
  add column phone_verified_at timestamptz;
alter table private.terms enable row level security;
revoke all on private.terms from public,anon,authenticated;
grant select on private.terms to authenticated,sticker_trader;
create policy terms_read on private.terms for select to authenticated,sticker_trader using (true);
grant update(avatar,terms_version,terms_accepted_at) on private.profiles to authenticated;

create or replace function private.register_collector() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  current_terms integer := (select max(version) from private.terms);
  accepted boolean := (new.raw_user_meta_data -> 'terms') is not distinct from to_jsonb(current_terms);
begin
  if (new.raw_user_meta_data -> 'adult') is distinct from 'true'::jsonb then
    raise exception 'Adult attestation required';
  end if;
  insert into private.profiles(user_id,language,terms_version,terms_accepted_at,email_verified_at,phone_verified_at)
    values (new.id, case when new.raw_user_meta_data ->> 'language'='el' then 'el' else 'en' end,
      case when accepted then current_terms end, case when accepted then now() end,
      new.email_confirmed_at, case when coalesce(new.phone,'')<>'' then new.phone_confirmed_at end);
  return new;
end $$;

-- Auth owns email and phone confirmation. Profiles keep only the timestamps.
create function private.sync_verification() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update private.profiles set email_verified_at=new.email_confirmed_at,
    phone_verified_at=case when coalesce(new.phone,'')<>'' then new.phone_confirmed_at end
  where user_id=new.id;
  return new;
end $$;
revoke all on function private.sync_verification() from public,anon,authenticated;
create trigger sync_verification after update of email_confirmed_at,phone,phone_confirmed_at on auth.users
  for each row execute function private.sync_verification();

create function public.accept_terms(p_owner uuid,p_version integer) returns void
language plpgsql security invoker set search_path='' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner
  then raise exception 'Wrong session' using errcode='42501'; end if;
  if p_version is distinct from (select max(version) from private.terms)
  then raise exception 'Outdated terms' using errcode='22023'; end if;
  update private.profiles set terms_version=p_version,terms_accepted_at=now() where user_id=p_owner;
  if not found then raise exception 'Inactive account' using errcode='42501'; end if;
end $$;

create function public.save_avatar(p_owner uuid,p_avatar text) returns void
language plpgsql security invoker set search_path='' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner
  then raise exception 'Wrong session' using errcode='42501'; end if;
  update private.profiles set avatar=p_avatar where user_id=p_owner;
  if not found then raise exception 'Inactive account' using errcode='42501'; end if;
end $$;

-- The alias is now mandatory once chosen and cannot be cleared.
create or replace function public.save_collector_profile(
  p_alias text, p_language text, p_area text, p_consent boolean
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  actor uuid := auth.uid();
  prior text;
begin
  if nullif(btrim(p_alias),'') is null then
    raise exception 'Alias required' using errcode='22023';
  end if;
  if p_consent is distinct from (p_area is not null) then
    raise exception 'Location requires explicit consent';
  end if;
  update private.profiles set alias=btrim(p_alias), language=p_language where user_id=actor;
  if not found then raise exception 'Inactive account' using errcode='42501'; end if;
  select area into prior from private.profile_locations where user_id=actor;
  if prior is distinct from p_area then
    delete from private.profile_locations where user_id=actor;
    if p_area is not null then
      insert into private.profile_locations(user_id,area) values (actor,p_area);
    end if;
    insert into private.location_events(user_id,granted) values(actor,p_consent);
  end if;
  return public.collector_profile();
end $$;

create or replace function public.collector_profile() returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('alias',p.alias,'language',p.language,'area',l.area,'avatar',p.avatar,
    'termsAccepted',p.terms_version is not distinct from (select max(version) from private.terms),
    'emailVerified',p.email_verified_at is not null,'phoneVerified',p.phone_verified_at is not null)
  from private.profiles p left join private.profile_locations l using(user_id)
  where p.user_id=(select auth.uid());
$$;

-- Trades: free composition, optional slot, confirmations, mutual cancellation.
alter table private.trades
  alter column slot_id drop not null,
  drop constraint trades_state_check,
  add constraint trades_state_check
    check (state in ('proposed','accepted','completed','rejected','withdrawn','cancelled','expired')),
  add column accepted_at timestamptz,
  add column completed_at timestamptz,
  add column completion text check (completion in ('confirmed','automatic','moderator')),
  add column proposer_confirmed_at timestamptz,
  add column recipient_confirmed_at timestamptz,
  add column proposer_cancel_at timestamptz,
  add column recipient_cancel_at timestamptz;
alter table private.trade_items add column units integer not null default 1 check (units between 1 and 99);
-- Several accepted trades may bring the same missing code.
alter table private.incoming_claims drop constraint incoming_claims_pkey,
  add constraint incoming_claims_unique unique nulls not distinct (receiver,edition,code,trade_id);

create table private.trade_reports (
  id uuid primary key default gen_random_uuid(),
  trade_id uuid not null references private.trades,
  reporter uuid not null references private.profiles,
  reason text not null check (reason in ('no_show','wrong_stickers','damaged','behaviour','other')),
  status text not null default 'open' check (status in ('open','resolved')),
  resolution text check (resolution in ('dismissed','completed','cancelled')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index trade_reports_open on private.trade_reports(trade_id,reporter) where status='open';
create table private.trade_ratings (
  trade_id uuid not null references private.trades,
  rater uuid not null references private.profiles,
  ratee uuid not null references private.profiles,
  stars smallint not null check (stars between 1 and 5),
  tags text[] not null default '{}' check (cardinality(tags)<=4
    and tags <@ array['punctual','friendly','as_described','fast','late','no_show','rude']),
  automatic boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (trade_id,rater),
  check (rater<>ratee)
);
create index trade_ratings_ratee on private.trade_ratings(ratee,created_at);
alter table private.trade_reports enable row level security;
alter table private.trade_ratings enable row level security;
revoke all on private.trade_reports,private.trade_ratings from public,anon,authenticated;

grant select(avatar,adult_attested_at,terms_version,email_verified_at,phone_verified_at)
  on private.profiles to sticker_trader;
grant select(edition,code) on private.sticker_codes to sticker_trader;
grant insert(user_id,edition,code,quantity),update(quantity) on private.inventory to sticker_trader;
grant update(confirmed_at) on private.match_settings to sticker_trader;
grant select,insert,update(revision) on public.inventory_versions to sticker_trader;
grant select,insert,update on private.match_requests to sticker_trader;
grant update(accepted_at,completed_at,completion,proposer_confirmed_at,recipient_confirmed_at,
  proposer_cancel_at,recipient_cancel_at) on private.trades to sticker_trader;
grant select,insert,update(status,resolution,resolved_at) on private.trade_reports to sticker_trader;
grant select,insert,update(stars,tags,automatic,created_at) on private.trade_ratings to sticker_trader;
create policy trading_codes on private.sticker_codes for select to sticker_trader using (true);
create policy trading_stock_insert on private.inventory for insert to sticker_trader with check (true);
create policy trading_confirm_stock on private.match_settings for update to sticker_trader
  using (true) with check (true);
create policy trading_versions on public.inventory_versions to sticker_trader using (true) with check (true);
create policy trading_requests on private.match_requests to sticker_trader using (true) with check (true);
create policy trading_reports on private.trade_reports to sticker_trader using (true) with check (true);
create policy trading_ratings on private.trade_ratings to sticker_trader using (true) with check (true);

-- Helpers. They run with the privileges of the calling trade function.
create function private.community_actor(p_owner uuid) returns uuid
language plpgsql stable security invoker set search_path='' as $$
begin
  perform private.trade_actor(p_owner);
  if not exists(select from private.profiles p where p.user_id=p_owner and p.alias is not null
      and p.terms_version=(select max(version) from private.terms))
  then raise exception 'Accept the current terms and choose an alias first' using errcode='PT428'; end if;
  return p_owner;
end $$;

-- Pending means proposals a collector sent that are still open, plus accepted trades.
-- Incoming proposals do not count, so others cannot exhaust someone's allowance.
create function private.pending_trades(p_user uuid) returns integer
language sql stable security invoker set search_path='' as $$
  select count(*)::integer from private.trades
  where (proposer=p_user and state='proposed') or (p_user in (proposer,recipient) and state='accepted');
$$;

create function private.trade_lines(p_items jsonb) returns table(code text,units integer)
language plpgsql immutable security invoker set search_path='' as $$
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30
    or exists(select from jsonb_array_elements(p_items) e
      where jsonb_typeof(e->'code') is distinct from 'string'
        or jsonb_typeof(e->'units') is distinct from 'number'
        or coalesce((e->>'units') !~ '^[1-9][0-9]?$',true))
  then raise exception 'Choose 1 to 30 stickers each way, 1 to 99 copies each' using errcode='22023'; end if;
  return query select e->>'code',(e->>'units')::integer from jsonb_array_elements(p_items) e;
end $$;

create function private.limit_requests(p_user uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare
  requested timestamptz := statement_timestamp();
begin
  insert into private.match_requests as rate(user_id,requested_at) values (p_user,array[requested])
    on conflict (user_id) do update set requested_at=array(
      select stamp from unnest(rate.requested_at) stamp where stamp>requested-interval '60 seconds'
    ) || requested
    where (select count(*) from unnest(rate.requested_at) stamp where stamp>requested-interval '60 seconds')<30;
  if not found then raise exception 'Match request limit' using errcode='PT429'; end if;
end $$;

-- Ratings stay hidden until both sides rate or seven days pass. One rating per rater
-- and 30-day period counts, so a pair cannot inflate each other with repeat trades.
create function private.reputation(p_user uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  with visible as (
    select distinct on (r.rater,floor(extract(epoch from r.created_at)/2592000)) r.stars,r.automatic
    from private.trade_ratings r
    where r.ratee=p_user and (r.created_at<now()-interval '7 days'
      or exists(select from private.trade_ratings o where o.trade_id=r.trade_id and o.rater=r.ratee))
    order by r.rater,floor(extract(epoch from r.created_at)/2592000),r.created_at
  ), counts as (
    select count(*) filter (where state='completed') completed,
      count(*) filter (where state='cancelled') cancelled
    from private.trades where p_user in (proposer,recipient)
  )
  select jsonb_build_object(
    'rating',(select round(avg(stars),1) from visible),
    'ratings',(select count(*) from visible),
    'automaticRatings',(select count(*) filter (where automatic) from visible),
    'completed',c.completed,'cancelled',c.cancelled,'newCollector',c.completed<3,
    'verified',p.email_verified_at is not null and p.phone_verified_at is not null,
    'joinedAt',date_trunc('day',p.adult_attested_at))
  from private.profiles p,counts c where p.user_id=p_user;
$$;

create or replace function private.trade_json(p_trade uuid,p_viewer uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'id',t.id,'edition',t.edition,'state',t.state,'version',t.version,'expiresAt',t.expires_at,
    'acceptedAt',t.accepted_at,'completedAt',t.completed_at,'completion',t.completion,
    'role',case when t.mine then 'proposer' else 'recipient' end,
    'confirmed',jsonb_build_object(
      'me',(case when t.mine then t.proposer_confirmed_at else t.recipient_confirmed_at end) is not null,
      'partner',(case when t.mine then t.recipient_confirmed_at else t.proposer_confirmed_at end) is not null),
    'cancelRequested',jsonb_build_object(
      'me',(case when t.mine then t.proposer_cancel_at else t.recipient_cancel_at end) is not null,
      'partner',(case when t.mine then t.recipient_cancel_at else t.proposer_cancel_at end) is not null),
    'reported',exists(select from private.trade_reports r
      where r.trade_id=t.id and r.reporter=p_viewer and r.status='open'),
    'partner',jsonb_build_object('id',p.match_id,'alias',p.alias,'avatar',p.avatar,
      'verified',p.email_verified_at is not null and p.phone_verified_at is not null),
    'slot',case when s.id is null then null else jsonb_build_object('id',s.id,'venue',v.name,'area',v.area,
      'startsAt',s.starts_at,'endsAt',s.ends_at) end,
    'give',coalesce((select jsonb_agg(jsonb_build_object('code',i.code,'units',i.units) order by i.code collate "C")
      from private.trade_items i where i.trade_id=t.id and i.giver=p_viewer),'[]'::jsonb),
    'receive',coalesce((select jsonb_agg(jsonb_build_object('code',i.code,'units',i.units) order by i.code collate "C")
      from private.trade_items i where i.trade_id=t.id and i.giver<>p_viewer),'[]'::jsonb))
  from (select *,proposer=p_viewer mine from private.trades
        where id=p_trade and p_viewer in (proposer,recipient)) t
  join private.profiles p on p.user_id=case when t.mine then t.recipient else t.proposer end
  left join private.slots s on s.id=t.slot_id
  left join private.venues v on v.id=s.venue_id;
$$;

-- Caller holds the trade, both account locks and any slot lock.
create or replace function private.release_trade(p_trade uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare
  v_edition text;
  v_lines integer;
  v_released integer;
begin
  select edition into v_edition from private.trades where id=p_trade;
  select count(*) into v_lines from private.trade_items where trade_id=p_trade;
  perform from private.inventory i join private.trade_items t
    on (i.user_id,i.edition,i.code)=(t.giver,v_edition,t.code)
    where t.trade_id=p_trade order by i.user_id,i.code collate "C" for update of i;
  update private.inventory i set reserved=i.reserved-t.units from private.trade_items t
    where t.trade_id=p_trade and (i.user_id,i.edition,i.code)=(t.giver,v_edition,t.code) and i.reserved>=t.units;
  get diagnostics v_released = row_count;
  if v_released<>v_lines then raise exception 'Hold invariant violated for trade %',p_trade; end if;
  delete from private.incoming_claims where trade_id=p_trade;
  update private.slots set booked=booked-1
    where id=(select slot_id from private.trades where id=p_trade);
end $$;

-- Moves every line from giver to receiver. Caller holds the trade and both account locks.
create function private.settle_trade(p_trade uuid,p_actor uuid,p_how text) returns void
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
  -- Both devices refetch. Their next write must start from the settled counts.
  insert into public.inventory_versions as iv(user_id,revision)
    select u,1 from unnest(array[v.proposer,v.recipient]) u
  on conflict (user_id) do update set revision=iv.revision+1;
  update private.trades set completed_at=now(),completion=p_how where id=p_trade;
  perform private.move_trade(p_trade,p_actor,'completed');
end $$;

revoke all on function private.community_actor(uuid),private.pending_trades(uuid),
  private.trade_lines(jsonb),private.limit_requests(uuid),private.reputation(uuid),
  private.settle_trade(uuid,uuid,text) from public,anon,authenticated;
grant execute on function private.community_actor(uuid),private.pending_trades(uuid),
  private.trade_lines(jsonb),private.limit_requests(uuid),private.reputation(uuid),
  private.settle_trade(uuid,uuid,text) to sticker_trader;

-- Discovery. Every collector with an alias and current terms is visible to signed-in
-- collectors, except across a block. Area is shown only when the collector saved one.
create function public.collector_card(p_owner uuid,p_id uuid,p_edition text) returns jsonb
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
    select jsonb_build_object('id',p.match_id,'alias',p.alias,'avatar',p.avatar,'area',l.area,
      'band',(select b.band from private.profile_locations me
        join private.area_bands b on b.from_area=me.area and b.to_area=l.area where me.user_id=v_actor),
      'reputation',private.reputation(p.user_id),
      'duplicates',coalesce((select jsonb_agg(jsonb_build_object('code',i.code,'available',i.quantity-1-i.reserved)
          order by length(i.code),i.code collate "C")
        from private.inventory i where i.user_id=v_user and i.edition=p_edition and i.quantity>i.reserved+1),'[]'::jsonb),
      'missing',coalesce((select jsonb_agg(s.code order by length(s.code),s.code collate "C")
        from private.sticker_codes s where s.edition=p_edition
          and not exists(select from private.inventory i where (i.user_id,i.edition,i.code)=(v_user,p_edition,s.code))),
        '[]'::jsonb))
    from private.profiles p left join private.profile_locations l using(user_id) where p.user_id=v_user);
end $$;

-- Ten results per page. Rank by reciprocal count, then how many of my gaps they fill,
-- then rating, then distance band. One-sided candidates follow the reciprocal ones.
create function public.search_collectors(p_owner uuid,p_edition text,p_page integer default 0) returns jsonb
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
      and exists(select from private.inventory i where i.user_id=p.user_id and i.edition=p_edition)
      and not exists(select from private.collector_blocks b
        where (b.blocker,b.blocked) in ((v_actor,p.user_id),(p.user_id,v_actor)))
  ), receive as (
    select i.user_id,count(*) n,(array_agg(i.code order by length(i.code),i.code collate "C"))[1:5] codes
    from others o join private.inventory i
      on i.user_id=o.user_id and i.edition=p_edition and i.quantity>i.reserved+1
    where not exists(select from mine m where m.code=i.code)
      and not exists(select from private.incoming_claims c where (c.receiver,c.edition,c.code)=(v_actor,p_edition,i.code))
    group by i.user_id
  ), give as (
    select o.user_id,count(*) n,(array_agg(m.code order by length(m.code),m.code collate "C"))[1:5] codes
    from others o join mine m on m.spare>0
    where not exists(select from private.inventory i where (i.user_id,i.edition,i.code)=(o.user_id,p_edition,m.code))
      and not exists(select from private.incoming_claims c where (c.receiver,c.edition,c.code)=(o.user_id,p_edition,m.code))
    group by o.user_id
  ), scored as (
    select o.match_id,o.alias,o.avatar,o.area,b.band,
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
  select jsonb_agg(jsonb_build_object('id',match_id,'alias',alias,'avatar',avatar,'area',area,'band',band,
      'mutual',mutual,'canReceive',can_receive,'canGive',can_give,
      'receive',to_jsonb(receive_codes),'give',to_jsonb(give_codes),'reputation',rep) order by n)
  into v_rows from page;
  v_rows := coalesce(v_rows,'[]'::jsonb);
  return jsonb_build_object('page',p_page,'hasMore',jsonb_array_length(v_rows)>10,
    'results',coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(v_rows) with ordinality x(e,i)
      where i<=10),'[]'::jsonb));
end $$;

-- Proposals reserve nothing and expire after 24 hours. Either side may include several
-- copies of a code and the totals may differ. Spares are rechecked at acceptance.
drop function public.propose_trade(uuid,uuid,text,uuid,bigint,text[],text[]);
create function public.propose_trade(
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

-- Acceptance reserves every line and starts the ten-day completion window.
-- Lock order everywhere: trade, both accounts by user ID, slot, inventory by (user, code).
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
  where t.trade_id=p_trade and not exists(select from private.inventory i
    where (i.user_id,i.edition,i.code)=(t.giver,v_trade.edition,t.code) and i.quantity-1-i.reserved>=t.units);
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

-- Proposed: the proposer withdraws or the recipient rejects. Accepted: each party asks
-- to cancel and the holds are released only when both have asked.
create or replace function public.cancel_trade(p_owner uuid,p_request uuid,p_trade uuid,p_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_prior jsonb;
  v_trade private.trades;
  v_mine boolean;
begin
  v_actor := private.trade_actor(p_owner);
  v_prior := private.begin_trade_command(v_actor,p_request,
    md5(jsonb_build_array('cancel',p_trade,p_version)::text));
  if v_prior is not null then return v_prior; end if;
  select * into v_trade from private.trades where id=p_trade for update;
  if not found or v_actor not in (v_trade.proposer,v_trade.recipient)
  then raise exception 'Trade not found' using errcode='PT404'; end if;
  if v_trade.state not in ('proposed','accepted') or v_trade.version<>p_version
  then raise exception 'Trade changed' using errcode='PT409'; end if;
  v_mine := v_actor=v_trade.proposer;
  if v_trade.state='proposed' then
    perform private.move_trade(p_trade,v_actor,case when v_mine then 'withdrawn' else 'rejected' end);
  elsif (case when v_mine then v_trade.recipient_cancel_at else v_trade.proposer_cancel_at end) is not null then
    perform private.lock_parties(v_trade.proposer,v_trade.recipient);
    perform from private.slots where id=v_trade.slot_id for update;
    perform private.release_trade(p_trade);
    perform private.move_trade(p_trade,v_actor,'cancelled');
  else
    insert into private.trade_events(trade_id,actor,from_state,to_state)
      values (p_trade,v_actor,'accepted','cancel_requested');
    update private.trades set version=version+1,
      proposer_cancel_at=case when v_mine then coalesce(proposer_cancel_at,now()) else proposer_cancel_at end,
      recipient_cancel_at=case when v_mine then recipient_cancel_at else coalesce(recipient_cancel_at,now()) end
    where id=p_trade;
  end if;
  return private.finish_trade_command(v_actor,p_request,private.trade_json(p_trade,v_actor));
end $$;

-- Each party confirms after receiving. The second confirmation settles the trade.
create function public.confirm_trade(p_owner uuid,p_request uuid,p_trade uuid,p_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_prior jsonb;
  v_trade private.trades;
  v_mine boolean;
begin
  v_actor := private.trade_actor(p_owner);
  v_prior := private.begin_trade_command(v_actor,p_request,
    md5(jsonb_build_array('confirm',p_trade,p_version)::text));
  if v_prior is not null then return v_prior; end if;
  select * into v_trade from private.trades where id=p_trade for update;
  if not found or v_actor not in (v_trade.proposer,v_trade.recipient)
  then raise exception 'Trade not found' using errcode='PT404'; end if;
  if v_trade.state<>'accepted' or v_trade.version<>p_version
  then raise exception 'Trade changed' using errcode='PT409'; end if;
  v_mine := v_actor=v_trade.proposer;
  if (case when v_mine then v_trade.recipient_confirmed_at else v_trade.proposer_confirmed_at end) is not null then
    update private.trades set
      proposer_confirmed_at=coalesce(proposer_confirmed_at,now()),
      recipient_confirmed_at=coalesce(recipient_confirmed_at,now())
    where id=p_trade;
    perform private.lock_parties(v_trade.proposer,v_trade.recipient);
    perform private.settle_trade(p_trade,v_actor,'confirmed');
  else
    insert into private.trade_events(trade_id,actor,from_state,to_state)
      values (p_trade,v_actor,'accepted','confirmed');
    update private.trades set version=version+1,
      proposer_confirmed_at=case when v_mine then coalesce(proposer_confirmed_at,now()) else proposer_confirmed_at end,
      recipient_confirmed_at=case when v_mine then recipient_confirmed_at else coalesce(recipient_confirmed_at,now()) end
    where id=p_trade;
  end if;
  return private.finish_trade_command(v_actor,p_request,private.trade_json(p_trade,v_actor));
end $$;

-- A party may report at any time. An open report pauses automatic completion.
create function public.report_trade(p_owner uuid,p_trade uuid,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
begin
  v_actor := private.trade_actor(p_owner);
  if not exists(select from private.trades where id=p_trade and v_actor in (proposer,recipient))
  then raise exception 'Trade not found' using errcode='PT404'; end if;
  if p_reason is null or p_reason not in ('no_show','wrong_stickers','damaged','behaviour','other')
  then raise exception 'Choose a report reason' using errcode='22023'; end if;
  insert into private.trade_reports(trade_id,reporter,reason) values (p_trade,v_actor,p_reason)
    on conflict (trade_id,reporter) where status='open' do nothing;
  return private.trade_json(p_trade,v_actor);
end $$;

create function public.rate_trade(p_owner uuid,p_trade uuid,p_stars integer,p_tags text[] default '{}')
returns void language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_trade private.trades;
begin
  v_actor := private.trade_actor(p_owner);
  select * into v_trade from private.trades
    where id=p_trade and v_actor in (proposer,recipient) and state='completed';
  if not found then raise exception 'Completed trade not found' using errcode='PT404'; end if;
  if v_trade.completed_at<now()-interval '30 days'
  then raise exception 'Rating window closed' using errcode='PT409'; end if;
  if p_stars is null or p_stars not between 1 and 5 or p_tags is null
  then raise exception 'Choose 1 to 5 stars' using errcode='22023'; end if;
  insert into private.trade_ratings(trade_id,rater,ratee,stars,tags)
    values (p_trade,v_actor,case when v_actor=v_trade.proposer then v_trade.recipient else v_trade.proposer end,
      p_stars,p_tags)
  on conflict (trade_id,rater) do update set stars=excluded.stars,tags=excluded.tags,automatic=false,created_at=now()
    where private.trade_ratings.automatic;
  if not found then raise exception 'Already rated' using errcode='PT409'; end if;
end $$;

-- For a scheduled job. Proposals expire after 24 hours. Accepted trades complete
-- automatically after ten days with automatic ratings, unless a report is open.
create or replace function private.expire_trades() returns integer
language plpgsql security definer set search_path='' as $$
declare
  v record;
  v_count integer := 0;
begin
  for v in select id,state,proposer,recipient from private.trades
    where state in ('proposed','accepted') and expires_at<=now()
    order by id for update skip locked
  loop
    if v.state='proposed' then
      perform private.move_trade(v.id,null,'expired');
      v_count := v_count+1;
    elsif not exists(select from private.trade_reports where trade_id=v.id and status='open') then
      perform private.lock_parties(v.proposer,v.recipient);
      perform private.settle_trade(v.id,null,'automatic');
      insert into private.trade_ratings(trade_id,rater,ratee,stars,automatic)
        values (v.id,v.proposer,v.recipient,5,true),(v.id,v.recipient,v.proposer,5,true)
      on conflict do nothing;
      v_count := v_count+1;
    end if;
  end loop;
  delete from private.trade_commands where created_at<now()-interval '7 days';
  return v_count;
end $$;

-- A block cancels open proposals only. Accepted trades still need mutual cancellation,
-- a confirmation, a report or the ten-day completion.
create or replace function private.cancel_blocked_trades() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v record;
begin
  for v in select id from private.trades
    where state='proposed'
      and least(proposer,recipient)=least(new.blocker,new.blocked)
      and greatest(proposer,recipient)=greatest(new.blocker,new.blocked)
    order by id for update
  loop
    perform private.move_trade(v.id,new.blocker,'cancelled');
  end loop;
  return null;
end $$;

-- Moderators resolve reports from the SQL console until an admin interface exists.
create function private.resolve_report(p_report uuid,p_outcome text) returns text
language plpgsql security definer set search_path='' as $$
declare
  v_trade private.trades;
begin
  if p_outcome is null or p_outcome not in ('dismissed','completed','cancelled')
  then raise exception 'Unknown outcome' using errcode='22023'; end if;
  select t.* into v_trade from private.trades t join private.trade_reports r on r.trade_id=t.id
    where r.id=p_report and r.status='open' for update of t;
  if not found then raise exception 'Open report not found' using errcode='PT404'; end if;
  if p_outcome='dismissed' then
    update private.trade_reports set status='resolved',resolution='dismissed',resolved_at=now() where id=p_report;
    return v_trade.state;
  end if;
  if v_trade.state<>'accepted'
  then raise exception 'Only accepted trades can be completed or cancelled' using errcode='PT409'; end if;
  perform private.lock_parties(v_trade.proposer,v_trade.recipient);
  if p_outcome='completed' then
    perform private.settle_trade(v_trade.id,null,'moderator');
  else
    perform from private.slots where id=v_trade.slot_id for update;
    perform private.release_trade(v_trade.id);
    perform private.move_trade(v_trade.id,null,'cancelled');
  end if;
  update private.trade_reports set status='resolved',resolution=p_outcome,resolved_at=now()
    where trade_id=v_trade.id and status='open';
  return p_outcome;
end $$;

-- Accounts with open trades or reports cannot be deleted.
create function private.guard_account_deletion() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select from private.trades where old.user_id in (proposer,recipient) and state in ('proposed','accepted'))
    or exists(select from private.trade_reports r join private.trades t on t.id=r.trade_id
      where r.status='open' and old.user_id in (t.proposer,t.recipient))
  then raise exception 'Resolve pending trades and reports before deleting the account' using errcode='PT409'; end if;
  return old;
end $$;
revoke all on function private.guard_account_deletion() from public,anon,authenticated;
create trigger guard_account_deletion before delete on private.profiles
  for each row execute function private.guard_account_deletion();

grant create on schema public,private to sticker_trader;
alter function public.collector_card(uuid,uuid,text) owner to sticker_trader;
alter function public.search_collectors(uuid,text,integer) owner to sticker_trader;
alter function public.propose_trade(uuid,uuid,text,uuid,jsonb,jsonb,bigint) owner to sticker_trader;
alter function public.confirm_trade(uuid,uuid,uuid,integer) owner to sticker_trader;
alter function public.report_trade(uuid,uuid,text) owner to sticker_trader;
alter function public.rate_trade(uuid,uuid,integer,text[]) owner to sticker_trader;
alter function private.resolve_report(uuid,text) owner to sticker_trader;
revoke create on schema public,private from sticker_trader;
revoke all on function public.collector_card(uuid,uuid,text),public.search_collectors(uuid,text,integer),
  public.propose_trade(uuid,uuid,text,uuid,jsonb,jsonb,bigint),public.confirm_trade(uuid,uuid,uuid,integer),
  public.report_trade(uuid,uuid,text),public.rate_trade(uuid,uuid,integer,text[]),
  public.accept_terms(uuid,integer),public.save_avatar(uuid,text),private.resolve_report(uuid,text)
  from public,anon,authenticated;
grant execute on function public.collector_card(uuid,uuid,text),public.search_collectors(uuid,text,integer),
  public.propose_trade(uuid,uuid,text,uuid,jsonb,jsonb,bigint),public.confirm_trade(uuid,uuid,uuid,integer),
  public.report_trade(uuid,uuid,text),public.rate_trade(uuid,uuid,integer,text[]),
  public.accept_terms(uuid,integer),public.save_avatar(uuid,text)
  to authenticated;
revoke sticker_trader from current_user;
grant execute on function private.resolve_report(uuid,text) to current_user;
