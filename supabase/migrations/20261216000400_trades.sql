-- Trade proposals, acceptance, cancellation and expiry. Handover confirmation comes later.
-- Accepting reserves the giver's spare and claims the receiver's gap in one transaction.
create table private.venues (
  id bigint generated always as identity primary key,
  area text not null references private.areas,
  name text not null check (name=btrim(name) and char_length(name) between 2 and 80),
  active boolean not null default true
);
create table private.slots (
  id bigint generated always as identity primary key,
  venue_id bigint not null references private.venues,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check (capacity between 1 and 500),
  booked integer not null default 0,
  check (ends_at>starts_at),
  check (booked between 0 and capacity)
);
create index slots_upcoming on private.slots(starts_at) where booked<capacity;

-- Profiles cannot be deleted while trades reference them. Account deletion must
-- resolve holds first (implementation plan section 7).
create table private.trades (
  id uuid primary key default gen_random_uuid(),
  edition text not null,
  proposer uuid not null references private.profiles,
  recipient uuid not null references private.profiles,
  slot_id bigint not null references private.slots,
  state text not null default 'proposed'
    check (state in ('proposed','accepted','rejected','withdrawn','cancelled','expired')),
  version integer not null default 1 check (version>0),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (proposer<>recipient)
);
create index trades_proposer on private.trades(proposer,created_at);
create index trades_recipient on private.trades(recipient,created_at);
create index trades_open on private.trades(expires_at) where state in ('proposed','accepted');

create table private.trade_items (
  trade_id uuid not null references private.trades on delete cascade,
  edition text not null,
  code text not null,
  giver uuid not null references private.profiles,
  primary key (trade_id,code),
  foreign key (edition,code) references private.sticker_codes
);
create table private.trade_events (
  id uuid primary key default gen_random_uuid(),
  trade_id uuid not null references private.trades on delete cascade,
  actor uuid references private.profiles,
  from_state text,
  to_state text not null,
  recorded_at timestamptz not null default clock_timestamp()
);
create index trade_events_trade on private.trade_events(trade_id,recorded_at);
create table private.trade_commands (
  actor uuid not null references private.profiles on delete cascade,
  request_id uuid not null,
  digest text not null,
  response jsonb,
  created_at timestamptz not null default now(),
  primary key (actor,request_id)
);
-- Claims inserted before this migration have no trade.
alter table private.incoming_claims add column trade_id uuid references private.trades on delete cascade;
create index incoming_claims_trade on private.incoming_claims(trade_id);

alter table private.venues enable row level security;
alter table private.slots enable row level security;
alter table private.trades enable row level security;
alter table private.trade_items enable row level security;
alter table private.trade_events enable row level security;
alter table private.trade_commands enable row level security;
revoke all on private.venues,private.slots,private.trades,private.trade_items,
  private.trade_events,private.trade_commands from public,anon,authenticated;

-- Only the trade functions run as this non-login, non-bypass role.
create role sticker_trader nologin noinherit;
grant usage on schema public,private,auth to sticker_trader;
grant execute on function auth.uid() to sticker_trader;
-- update(user_id) exists only so the role can take the per-account row lock that
-- commit_inventory also uses. The policy below rejects any actual update.
grant select(user_id,match_id,active,alias),update(user_id) on private.profiles to sticker_trader;
grant select(user_id,area) on private.profile_locations to sticker_trader;
grant select(user_id,edition,code,quantity,reserved),update(reserved) on private.inventory to sticker_trader;
grant select on private.area_bands,private.match_settings,private.collector_blocks,private.venues to sticker_trader;
grant select,insert,delete on private.incoming_claims to sticker_trader;
grant select,update(booked) on private.slots to sticker_trader;
grant select,insert,update(state,version,expires_at) on private.trades to sticker_trader;
grant select,insert on private.trade_items,private.trade_events to sticker_trader;
grant select,insert,update(response),delete on private.trade_commands to sticker_trader;
create policy trading_profiles on private.profiles for select to sticker_trader using (true);
create policy trading_profile_lock on private.profiles for update to sticker_trader
  using (true) with check (false);
create policy trading_locations on private.profile_locations for select to sticker_trader using (true);
create policy trading_inventory on private.inventory for select to sticker_trader using (true);
create policy trading_holds on private.inventory for update to sticker_trader using (true) with check (true);
create policy trading_bands on private.area_bands for select to sticker_trader using (true);
create policy trading_enrollments on private.match_settings for select to sticker_trader using (true);
create policy trading_blocks on private.collector_blocks for select to sticker_trader using (true);
create policy trading_claims on private.incoming_claims to sticker_trader using (true) with check (true);
create policy trading_venues on private.venues for select to sticker_trader using (true);
create policy trading_slots on private.slots to sticker_trader using (true) with check (true);
create policy trading_trades on private.trades to sticker_trader using (true) with check (true);
create policy trading_items on private.trade_items to sticker_trader using (true) with check (true);
create policy trading_events on private.trade_events to sticker_trader using (true) with check (true);
create policy trading_commands on private.trade_commands to sticker_trader using (true) with check (true);
grant execute on function private.reciprocal_matches(uuid,text,uuid) to sticker_trader;

-- Internal helpers run with the calling trade function's privileges.
create function private.trade_actor(p_owner uuid) returns uuid
language plpgsql stable security invoker set search_path='' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner
    or not exists(select from private.profiles where user_id=p_owner and active)
  then raise exception 'Wrong or inactive session' using errcode='42501'; end if;
  return p_owner;
end $$;

-- A concurrent duplicate waits on the primary key, then replays the stored response.
-- Failed commands roll back their row, so a retry runs again against current state.
create function private.begin_trade_command(p_actor uuid,p_request uuid,p_digest text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  v_stored record;
begin
  if p_request is null then raise exception 'Missing request ID' using errcode='22023'; end if;
  insert into private.trade_commands(actor,request_id,digest) values (p_actor,p_request,p_digest)
    on conflict do nothing;
  if found then return null; end if;
  select c.digest,c.response into v_stored from private.trade_commands c
    where c.actor=p_actor and c.request_id=p_request;
  if v_stored.digest is distinct from p_digest then
    raise exception 'Request ID reused for a different command' using errcode='22023';
  end if;
  return v_stored.response;
end $$;

create function private.finish_trade_command(p_actor uuid,p_request uuid,p_response jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  update private.trade_commands set response=p_response
    where actor=p_actor and request_id=p_request
  returning response;
$$;

-- Lock both accounts in user ID order. Returns how many are active.
create function private.lock_parties(p_a uuid,p_b uuid) returns integer
language sql security invoker set search_path='' as $$
  select count(*) filter (where active)::integer from (
    select active from private.profiles where user_id in (p_a,p_b) order by user_id for update
  ) locked;
$$;

create function private.move_trade(p_trade uuid,p_actor uuid,p_to text,p_expires timestamptz default null)
returns void language sql security invoker set search_path='' as $$
  insert into private.trade_events(trade_id,actor,from_state,to_state)
    select id,p_actor,state,p_to from private.trades where id=p_trade;
  update private.trades set state=p_to,version=version+1,expires_at=coalesce(p_expires,expires_at)
    where id=p_trade;
$$;

-- Caller holds the trade, both account locks and the slot lock.
create function private.release_trade(p_trade uuid) returns void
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
  update private.inventory i set reserved=i.reserved-1 from private.trade_items t
    where t.trade_id=p_trade and (i.user_id,i.edition,i.code)=(t.giver,v_edition,t.code) and i.reserved>0;
  get diagnostics v_released = row_count;
  if v_released<>v_lines then raise exception 'Hold invariant violated for trade %',p_trade; end if;
  delete from private.incoming_claims where trade_id=p_trade;
  update private.slots set booked=booked-1
    where id=(select slot_id from private.trades where id=p_trade);
end $$;

-- Party view. Exposes the partner's opaque discovery ID and alias, never a user ID.
create function private.trade_json(p_trade uuid,p_viewer uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'id',t.id,'edition',t.edition,'state',t.state,'version',t.version,'expiresAt',t.expires_at,
    'role',case when t.proposer=p_viewer then 'proposer' else 'recipient' end,
    'partner',jsonb_build_object('id',p.match_id,'alias',p.alias),
    'slot',jsonb_build_object('id',s.id,'venue',v.name,'area',v.area,'startsAt',s.starts_at,'endsAt',s.ends_at),
    'give',coalesce((select jsonb_agg(i.code order by i.code collate "C") from private.trade_items i
      where i.trade_id=t.id and i.giver=p_viewer),'[]'::jsonb),
    'receive',coalesce((select jsonb_agg(i.code order by i.code collate "C") from private.trade_items i
      where i.trade_id=t.id and i.giver<>p_viewer),'[]'::jsonb))
  from private.trades t
  join private.profiles p on p.user_id=case when t.proposer=p_viewer then t.recipient else t.proposer end
  join private.slots s on s.id=t.slot_id
  join private.venues v on v.id=s.venue_id
  where t.id=p_trade and p_viewer in (t.proposer,t.recipient);
$$;

create function public.trade_slots(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform private.trade_actor(p_owner);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id',s.id,'venue',v.name,'area',v.area,
      'startsAt',s.starts_at,'endsAt',s.ends_at,'available',s.capacity-s.booked) order by s.starts_at,s.id)
    from private.slots s join private.venues v on v.id=s.venue_id
    where v.active and s.booked<s.capacity and s.starts_at>now() and s.starts_at<=now()+interval '72 hours'
  ),'[]'::jsonb);
end $$;

create function public.my_trades(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform private.trade_actor(p_owner);
  return coalesce((
    select jsonb_agg(private.trade_json(t.id,p_owner) order by t.created_at desc,t.id)
    from (select id,created_at from private.trades where p_owner in (proposer,recipient)
      order by created_at desc,id limit 50) t
  ),'[]'::jsonb);
end $$;

-- Proposals reserve nothing. Lines must be a subset of the current reciprocal match,
-- which rechecks discovery consent, bands, blocks, holds and claims.
create function public.propose_trade(
  p_owner uuid,p_request uuid,p_edition text,p_match uuid,p_slot bigint,p_give text[],p_receive text[]
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_prior jsonb;
  v_offer jsonb;
  v_partner uuid;
  v_missing text[];
  v_starts timestamptz;
  v_trade uuid;
begin
  v_actor := private.trade_actor(p_owner);
  v_prior := private.begin_trade_command(v_actor,p_request,
    md5(jsonb_build_array('propose',p_edition,p_match,p_slot,p_give,p_receive)::text));
  if v_prior is not null then return v_prior; end if;
  if p_match is null or p_give is null or p_receive is null
    or coalesce(array_ndims(p_give),0)<>1 or coalesce(array_ndims(p_receive),0)<>1
    or cardinality(p_give) not between 1 and 30 or cardinality(p_give)<>cardinality(p_receive)
    or array_position(p_give,null) is not null or array_position(p_receive,null) is not null
    or (select count(distinct c) from unnest(p_give||p_receive) c)<>2*cardinality(p_give)
  then raise exception 'Choose 1 to 30 distinct stickers, the same number each way' using errcode='22023'; end if;
  if (select count(*) from private.trades where proposer=v_actor and created_at>now()-interval '1 day')>=20
  then raise exception 'Daily proposal limit' using errcode='PT429'; end if;

  v_offer := private.reciprocal_matches(v_actor,p_edition,p_match)->0;
  select user_id into v_partner from private.profiles where match_id=p_match and active;
  if v_offer is null or v_partner is null
  then raise exception 'Match unavailable' using errcode='PT409'; end if;
  select array_agg(c order by c collate "C") into v_missing from (
    select c from unnest(p_give) c where not (v_offer->'give') ? c
    union all
    select c from unnest(p_receive) c where not (v_offer->'receive') ? c
  ) x;
  if v_missing is not null then
    raise exception 'No longer available: %',array_to_string(v_missing,', ')
      using errcode='PT409',detail=array_to_json(v_missing)::text;
  end if;
  if (select count(*) from private.trades where state in ('proposed','accepted')
      and least(proposer,recipient)=least(v_actor,v_partner)
      and greatest(proposer,recipient)=greatest(v_actor,v_partner))>=5
  then raise exception 'Too many open trades with this collector' using errcode='PT429'; end if;

  select s.starts_at into v_starts from private.slots s join private.venues v on v.id=s.venue_id
    where s.id=p_slot and v.active and s.booked<s.capacity
      and s.starts_at>now() and s.starts_at<=now()+interval '72 hours';
  if not found then raise exception 'Choose an upcoming public slot' using errcode='22023'; end if;

  insert into private.trades(edition,proposer,recipient,slot_id,expires_at)
    values (p_edition,v_actor,v_partner,p_slot,least(now()+interval '24 hours',v_starts))
    returning id into v_trade;
  insert into private.trade_items(trade_id,edition,code,giver)
    select v_trade,p_edition,c,v_actor from unnest(p_give) c
    union all
    select v_trade,p_edition,c,v_partner from unnest(p_receive) c;
  insert into private.trade_events(trade_id,actor,from_state,to_state)
    values (v_trade,v_actor,null,'proposed');
  return private.finish_trade_command(v_actor,p_request,private.trade_json(v_trade,v_actor));
end $$;

-- Lock order everywhere: trade, both accounts by user ID, slot, inventory by (user, code).
create function public.accept_trade(p_owner uuid,p_request uuid,p_trade uuid,p_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_prior jsonb;
  v_trade private.trades;
  v_slot private.slots;
  v_stale text[];
begin
  v_actor := private.trade_actor(p_owner);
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
  select * into v_slot from private.slots where id=v_trade.slot_id for update;
  if v_slot.booked>=v_slot.capacity or v_slot.starts_at<=now()
  then raise exception 'Slot unavailable' using errcode='PT409'; end if;
  perform from private.inventory i join private.trade_items t
    on (i.user_id,i.edition,i.code)=(t.giver,v_trade.edition,t.code)
    where t.trade_id=p_trade order by i.user_id,i.code collate "C" for update of i;

  select array_agg(t.code order by t.code collate "C") into v_stale
  from (select code,giver,case when giver=v_trade.proposer then v_trade.recipient else v_trade.proposer end receiver
        from private.trade_items where trade_id=p_trade) t
  where not exists(select from private.inventory i
          where (i.user_id,i.edition,i.code)=(t.giver,v_trade.edition,t.code) and i.quantity>i.reserved+1)
     or exists(select from private.inventory i where (i.user_id,i.edition,i.code)=(t.receiver,v_trade.edition,t.code))
     or exists(select from private.incoming_claims c where (c.receiver,c.edition,c.code)=(t.receiver,v_trade.edition,t.code));
  if v_stale is not null then
    raise exception 'No longer available: %',array_to_string(v_stale,', ')
      using errcode='PT409',detail=array_to_json(v_stale)::text;
  end if;

  update private.inventory i set reserved=i.reserved+1 from private.trade_items t
    where t.trade_id=p_trade and (i.user_id,i.edition,i.code)=(t.giver,v_trade.edition,t.code);
  insert into private.incoming_claims(receiver,edition,code,trade_id)
    select case when giver=v_trade.proposer then v_trade.recipient else v_trade.proposer end,
      v_trade.edition,code,p_trade
    from private.trade_items where trade_id=p_trade;
  update private.slots set booked=booked+1 where id=v_slot.id;
  perform private.move_trade(p_trade,v_actor,'accepted',v_slot.ends_at+interval '12 hours');
  return private.finish_trade_command(v_actor,p_request,private.trade_json(p_trade,v_actor));
end $$;

-- Proposed: proposer withdraws or recipient rejects. Accepted: either party cancels
-- and the holds are released. Confirmed handovers will freeze cancellation later.
create function public.cancel_trade(p_owner uuid,p_request uuid,p_trade uuid,p_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_prior jsonb;
  v_trade private.trades;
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
  if v_trade.state='proposed' then
    perform private.move_trade(p_trade,v_actor,
      case when v_actor=v_trade.proposer then 'withdrawn' else 'rejected' end);
  else
    perform private.lock_parties(v_trade.proposer,v_trade.recipient);
    perform from private.slots where id=v_trade.slot_id for update;
    perform private.release_trade(p_trade);
    perform private.move_trade(p_trade,v_actor,'cancelled');
  end if;
  return private.finish_trade_command(v_actor,p_request,private.trade_json(p_trade,v_actor));
end $$;

-- For a scheduled job. Commands also refuse expired trades if the job runs late.
create function private.expire_trades() returns integer
language plpgsql security definer set search_path='' as $$
declare
  v record;
  v_count integer := 0;
begin
  for v in select id,state,proposer,recipient,slot_id from private.trades
    where state in ('proposed','accepted') and expires_at<=now()
    order by id for update skip locked
  loop
    if v.state='accepted' then
      perform private.lock_parties(v.proposer,v.recipient);
      perform from private.slots where id=v.slot_id for update;
      perform private.release_trade(v.id);
    end if;
    perform private.move_trade(v.id,null,'expired');
    v_count := v_count+1;
  end loop;
  delete from private.trade_commands where created_at<now()-interval '7 days';
  return v_count;
end $$;

-- A block cancels open arrangements between the pair and releases holds.
create function private.cancel_blocked_trades() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v record;
begin
  for v in select id,state,proposer,recipient,slot_id from private.trades
    where state in ('proposed','accepted')
      and least(proposer,recipient)=least(new.blocker,new.blocked)
      and greatest(proposer,recipient)=greatest(new.blocker,new.blocked)
    order by id for update
  loop
    if v.state='accepted' then
      perform private.lock_parties(v.proposer,v.recipient);
      perform from private.slots where id=v.slot_id for update;
      perform private.release_trade(v.id);
    end if;
    perform private.move_trade(v.id,new.blocker,'cancelled');
  end loop;
  return null;
end $$;
create trigger cancel_blocked_trades after insert on private.collector_blocks
  for each row execute function private.cancel_blocked_trades();

revoke all on function private.trade_actor(uuid),private.begin_trade_command(uuid,uuid,text),
  private.finish_trade_command(uuid,uuid,jsonb),private.lock_parties(uuid,uuid),
  private.move_trade(uuid,uuid,text,timestamptz),private.release_trade(uuid),private.trade_json(uuid,uuid),
  private.expire_trades(),private.cancel_blocked_trades()
  from public,anon,authenticated;
grant execute on function private.trade_actor(uuid),private.begin_trade_command(uuid,uuid,text),
  private.finish_trade_command(uuid,uuid,jsonb),private.lock_parties(uuid,uuid),
  private.move_trade(uuid,uuid,text,timestamptz),private.release_trade(uuid),private.trade_json(uuid,uuid)
  to sticker_trader;

-- Ownership transfer requires temporary membership and CREATE on the containing schemas.
grant sticker_trader to current_user;
grant create on schema public,private to sticker_trader;
alter function public.trade_slots(uuid) owner to sticker_trader;
alter function public.my_trades(uuid) owner to sticker_trader;
alter function public.propose_trade(uuid,uuid,text,uuid,bigint,text[],text[]) owner to sticker_trader;
alter function public.accept_trade(uuid,uuid,uuid,integer) owner to sticker_trader;
alter function public.cancel_trade(uuid,uuid,uuid,integer) owner to sticker_trader;
alter function private.expire_trades() owner to sticker_trader;
alter function private.cancel_blocked_trades() owner to sticker_trader;
revoke create on schema public,private from sticker_trader;
-- The migration role schedules the expiry job.
grant execute on function private.expire_trades() to current_user;
revoke all on function public.trade_slots(uuid),public.my_trades(uuid),
  public.propose_trade(uuid,uuid,text,uuid,bigint,text[],text[]),
  public.accept_trade(uuid,uuid,uuid,integer),public.cancel_trade(uuid,uuid,uuid,integer)
  from public,anon,authenticated;
grant execute on function public.trade_slots(uuid),public.my_trades(uuid),
  public.propose_trade(uuid,uuid,text,uuid,bigint,text[],text[]),
  public.accept_trade(uuid,uuid,uuid,integer),public.cancel_trade(uuid,uuid,uuid,integer)
  to authenticated;
-- Drop the temporary membership last: on hosted Postgres the migration role is not a
-- superuser and can grant or revoke on these functions only while it is a member.
revoke sticker_trader from current_user;
