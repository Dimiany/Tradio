-- Discovery is explicit per edition. Removing an area also removes enrollment.
alter table private.profiles add column match_id uuid not null default gen_random_uuid() unique;
create table private.area_bands (
  from_area text references private.areas,
  to_area text references private.areas,
  band smallint not null check (band between 0 and 3),
  primary key (from_area,to_area)
);
-- Pilot bands between broad area centroids. 0=same, 1=5 km, 2=15 km, 3=30 km.
insert into private.area_bands values
  ('athens','athens',0),('piraeus','piraeus',0),
  ('athens','piraeus',2),('piraeus','athens',2);

create table private.match_settings (
  user_id uuid references private.profile_locations on delete cascade,
  edition text not null,
  max_band smallint not null check (max_band between 0 and 3),
  confirmed_at timestamptz not null default now(),
  primary key (user_id,edition)
);
create index match_settings_edition on private.match_settings(edition,confirmed_at,user_id);
create index match_locations_area on private.profile_locations(area,user_id);
create table private.collector_blocks (
  blocker uuid references private.profiles on delete cascade,
  blocked uuid references private.profiles on delete cascade,
  check (blocker<>blocked),
  primary key (blocker,blocked)
);
create index collector_blocks_reverse on private.collector_blocks(blocked,blocker);
create table private.incoming_claims (
  receiver uuid references private.profiles on delete cascade,
  edition text not null,
  code text not null,
  primary key (receiver,edition,code),
  foreign key (edition,code) references private.sticker_codes
);
create table private.match_requests (
  user_id uuid primary key references private.profiles on delete cascade,
  requested_at timestamptz[] not null check (cardinality(requested_at)<=30)
);

alter table private.area_bands enable row level security;
alter table private.match_settings enable row level security;
alter table private.collector_blocks enable row level security;
alter table private.incoming_claims enable row level security;
alter table private.match_requests enable row level security;
revoke all on private.area_bands,private.match_settings,private.collector_blocks,
  private.incoming_claims,private.match_requests from public,anon,authenticated;

-- Only the discovery functions run as this non-login, non-bypass role.
create role sticker_matcher nologin noinherit;
grant sticker_matcher to current_user;
grant usage on schema public,private,auth to sticker_matcher;
grant execute on function auth.uid() to sticker_matcher;
grant select(user_id,match_id,active,alias) on private.profiles to sticker_matcher;
grant select(user_id,area) on private.profile_locations to sticker_matcher;
grant select(user_id,edition,code,quantity,reserved) on private.inventory to sticker_matcher;
grant select(edition) on private.sticker_codes to sticker_matcher;
grant select on private.area_bands,private.incoming_claims to sticker_matcher;
grant select,insert,update,delete on private.match_settings to sticker_matcher;
grant select,insert on private.collector_blocks to sticker_matcher;
grant select,insert,update on private.match_requests to sticker_matcher;
create policy matching_profiles on private.profiles for select to sticker_matcher using (active);
create policy matching_locations on private.profile_locations for select to sticker_matcher using (true);
create policy matching_inventory on private.inventory for select to sticker_matcher using (true);
create policy matching_codes on private.sticker_codes for select to sticker_matcher using (true);
create policy matching_bands on private.area_bands for select to sticker_matcher using (true);
create policy matching_claims on private.incoming_claims for select to sticker_matcher using (true);
create policy matching_enrollments on private.match_settings for select to sticker_matcher using (true);
create policy matching_enroll on private.match_settings for insert to sticker_matcher
  with check (user_id=(select auth.uid()));
create policy matching_confirm on private.match_settings for update to sticker_matcher
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy matching_withdraw on private.match_settings for delete to sticker_matcher
  using (user_id=(select auth.uid()));
create policy matching_blocks on private.collector_blocks for select to sticker_matcher
  using ((select auth.uid()) in (blocker,blocked));
create policy matching_block on private.collector_blocks for insert to sticker_matcher
  with check (blocker=(select auth.uid()));
create policy matching_requests on private.match_requests to sticker_matcher
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

-- Inventory changes confirm only the edited edition, and only after opt-in.
create function private.confirm_edited_stock() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  update private.match_settings set confirmed_at=now()
    where user_id=coalesce(new.user_id,old.user_id) and edition=coalesce(new.edition,old.edition)
      and confirmed_at<>now();
  return null;
end $$;
revoke all on function private.confirm_edited_stock() from public,anon,authenticated;
create trigger confirm_edited_stock after insert or update of quantity or delete on private.inventory
  for each row execute function private.confirm_edited_stock();

create function public.save_match_settings(p_owner uuid,p_edition text,p_band smallint)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner
    or not exists(select from private.profiles where user_id=p_owner)
  then raise exception 'Wrong or inactive session' using errcode='42501'; end if;
  if not exists(select from private.sticker_codes where edition=p_edition)
  then raise exception 'Unknown edition' using errcode='22023'; end if;
  if p_band is null then
    delete from private.match_settings where user_id=p_owner and edition=p_edition;
  else
    if not exists(select from private.profiles p join private.profile_locations l using(user_id)
        where p.user_id=p_owner and p.alias is not null)
    then raise exception 'Set an alias and a swap area first' using errcode='42501'; end if;
    insert into private.match_settings(user_id,edition,max_band)
      values (p_owner,p_edition,p_band)
    on conflict (user_id,edition) do update set max_band=excluded.max_band,confirmed_at=now();
  end if;
end $$;

create function private.reciprocal_matches(p_owner uuid,p_edition text,p_match uuid)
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
    where not exists(select from private.inventory x where (x.user_id,x.edition,x.code)=(c.user_id,p_edition,i.code))
      and not exists(select from private.incoming_claims x where (x.receiver,x.edition,x.code)=(c.user_id,p_edition,i.code))
  ), receives as (
    select c.user_id,i.code from candidates c
    join private.inventory i on i.user_id=c.user_id and i.edition=p_edition and i.quantity>i.reserved+1
    where not exists(select from private.inventory x where (x.user_id,x.edition,x.code)=(p_owner,p_edition,i.code))
      and not exists(select from private.incoming_claims x where (x.receiver,x.edition,x.code)=(p_owner,p_edition,i.code))
  ), ranked as (
    select c.*, least(g.total,r.total) pairs
    from candidates c
    join (select user_id,count(*) total from gives group by user_id) g using(user_id)
    join (select user_id,count(*) total from receives group by user_id) r using(user_id)
    order by pairs desc,band,confirmed_at desc,user_id
    limit 20
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',match_id,'alias',alias,'band',band,'pairs',pairs,
    'give',array(select code from gives where user_id=r.user_id order by code limit case when p_match is null then least(3,pairs) end),
    'receive',array(select code from receives where user_id=r.user_id order by code limit case when p_match is null then least(3,pairs) end))
    order by pairs desc,band,confirmed_at desc,user_id),'[]'::jsonb) from ranked r
$$;
grant execute on function private.reciprocal_matches(uuid,text,uuid) to sticker_matcher;
revoke all on function private.reciprocal_matches(uuid,text,uuid) from public,anon,authenticated;

create function public.collector_matches(p_owner uuid,p_edition text,p_match uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  band smallint;
  fresh boolean;
  can_enable boolean;
  requested timestamptz := statement_timestamp();
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner
    or not exists(select from private.profiles where user_id=p_owner)
  then raise exception 'Wrong or inactive session' using errcode='42501'; end if;
  if not exists(select from private.sticker_codes where edition=p_edition)
  then raise exception 'Unknown edition' using errcode='22023'; end if;
  insert into private.match_requests as rate(user_id,requested_at) values (p_owner,array[requested])
    on conflict (user_id) do update set requested_at=array(
      select stamp from unnest(rate.requested_at) stamp where stamp>requested-interval '60 seconds'
    ) || requested
    where (select count(*) from unnest(rate.requested_at) stamp where stamp>requested-interval '60 seconds')<30;
  if not found then raise exception 'Match request limit' using errcode='PT429'; end if;

  select exists(select from private.profiles p join private.profile_locations l using(user_id)
    where p.user_id=p_owner and p.alias is not null) into can_enable;
  select max_band,confirmed_at>now()-interval '30 days' into band,fresh
    from private.match_settings where user_id=p_owner and edition=p_edition;
  return jsonb_build_object('canEnable',can_enable,'maxBand',band,'fresh',coalesce(fresh,false),
    'matches',case when can_enable and fresh then private.reciprocal_matches(p_owner,p_edition,p_match)
      else '[]'::jsonb end);
end $$;

create function public.block_collector_match(p_owner uuid,p_edition text,p_match uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if p_match is null or jsonb_array_length(public.collector_matches(p_owner,p_edition,p_match)->'matches')=0
  then return false; end if;
  insert into private.collector_blocks(blocker,blocked)
    select p_owner,user_id from private.profiles where match_id=p_match
    on conflict do nothing;
  return found;
end $$;

-- Ownership transfer requires temporary CREATE on the containing schema.
grant create on schema public to sticker_matcher;
alter function public.collector_matches(uuid,text,uuid) owner to sticker_matcher;
alter function public.save_match_settings(uuid,text,smallint) owner to sticker_matcher;
alter function public.block_collector_match(uuid,text,uuid) owner to sticker_matcher;
revoke create on schema public from sticker_matcher;
revoke all on function public.collector_matches(uuid,text,uuid),
  public.save_match_settings(uuid,text,smallint),public.block_collector_match(uuid,text,uuid)
  from public,anon,authenticated;
grant execute on function public.collector_matches(uuid,text,uuid),
  public.save_match_settings(uuid,text,smallint),public.block_collector_match(uuid,text,uuid)
  to authenticated;
-- Drop the temporary membership last: on hosted Postgres the migration role is not a
-- superuser and can grant or revoke on these functions only while it is a member.
revoke sticker_matcher from current_user;
