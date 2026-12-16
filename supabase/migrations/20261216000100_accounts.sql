-- Only the public RPCs are exposed by the Data API. Identity comes from Auth.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table private.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  alias text check (alias = btrim(alias) and char_length(alias) between 2 and 30 and alias !~ '[[:cntrl:]]'),
  language text not null default 'en' check (language in ('en','el')),
  adult_attested_at timestamptz not null default now(),
  active boolean not null default true
);
create unique index profiles_alias on private.profiles(lower(alias));

create table private.areas (
  code text primary key
);
insert into private.areas values ('athens'),('piraeus');

create table private.profile_locations (
  user_id uuid primary key references private.profiles on delete cascade,
  area text not null references private.areas,
  consented_at timestamptz not null default now(),
  consent_version int not null default 1
);
create table private.location_events (
  user_id uuid not null references private.profiles on delete cascade,
  recorded_at timestamptz not null default now(),
  granted boolean not null,
  consent_version int not null default 1
);

-- No user-supplied timestamps, role, owner or account status.
create function private.register_collector() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.raw_user_meta_data -> 'adult') is distinct from 'true'::jsonb then
    raise exception 'Adult attestation required';
  end if;
  insert into private.profiles(user_id,language)
    values (new.id, case when new.raw_user_meta_data ->> 'language'='el' then 'el' else 'en' end);
  return new;
end $$;
revoke all on function private.register_collector() from public, anon, authenticated;
create trigger register_collector after insert on auth.users
  for each row execute function private.register_collector();

alter table private.profiles enable row level security;
alter table private.areas enable row level security;
alter table private.profile_locations enable row level security;
alter table private.location_events enable row level security;

revoke all on private.profiles, private.areas, private.profile_locations, private.location_events
  from public, anon, authenticated;
grant select, update(alias,language) on private.profiles to authenticated;
grant select on private.areas to authenticated;
grant select, insert(user_id,area), delete on private.profile_locations to authenticated;
grant insert(user_id,granted) on private.location_events to authenticated;

create policy self_profile on private.profiles to authenticated
  using (user_id=(select auth.uid()) and active)
  with check (user_id=(select auth.uid()) and active);
create policy area_list on private.areas for select to authenticated using (true);
create policy self_location on private.profile_locations to authenticated
  using (user_id=(select auth.uid()) and exists(select from private.profiles p where p.user_id=(select auth.uid())))
  with check (user_id=(select auth.uid()) and exists(select from private.profiles p where p.user_id=(select auth.uid())));
create policy self_events on private.location_events for insert to authenticated
  with check (user_id=(select auth.uid()) and exists(select from private.profiles p where p.user_id=(select auth.uid())));

create function public.collector_profile() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('alias',p.alias,'language',p.language,'area',l.area)
  from private.profiles p left join private.profile_locations l using(user_id)
  where p.user_id=(select auth.uid());
$$;

create function public.save_collector_profile(
  p_alias text, p_language text, p_area text, p_consent boolean
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  actor uuid := auth.uid();
  prior text;
begin
  if p_consent is distinct from (p_area is not null) then
    raise exception 'Location requires explicit consent';
  end if;
  update private.profiles set alias=nullif(btrim(p_alias),''), language=p_language where user_id=actor;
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
revoke all on function public.collector_profile(), public.save_collector_profile(text,text,text,boolean)
  from public, anon, authenticated;
grant execute on function public.collector_profile(), public.save_collector_profile(text,text,text,boolean)
  to authenticated;