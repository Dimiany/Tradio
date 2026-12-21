-- Keep the invoker signatures for installed clients. Release only after
-- staging and production both pass checks/owner_access.sql and rollout_status.sql.
-- Rollback after restoring the old client and draining newer installations:
-- grant usage on schema auth to sticker_matcher,sticker_trader,sticker_messenger;
-- alter policy chat_block on private.collector_blocks with check (blocker=(select auth.uid()));
-- Restore the six matching policy predicates from 000300 with ALTER POLICY.
-- grant owner_access to current_user;
-- drop function public.save_collector_profile(uuid,text,text,text,boolean),
--   public.collector_profile(uuid), public.inventory_snapshot(uuid);
-- Drop the owner_access_* policies below, then drop owned by owner_access
-- (only these grants remain), revoke owner_access from current_user and drop role owner_access.

alter policy matching_enroll on private.match_settings
  with check (user_id=(select private.request_uid()));
alter policy matching_confirm on private.match_settings
  using (user_id=(select private.request_uid())) with check (user_id=(select private.request_uid()));
alter policy matching_withdraw on private.match_settings
  using (user_id=(select private.request_uid()));
alter policy matching_blocks on private.collector_blocks
  using ((select private.request_uid()) in (blocker,blocked));
alter policy matching_block on private.collector_blocks
  with check (blocker=(select private.request_uid()));
alter policy matching_requests on private.match_requests
  using (user_id=(select private.request_uid())) with check (user_id=(select private.request_uid()));

alter policy chat_block on private.collector_blocks
  with check (blocker=(select private.request_uid()));

-- Check the installed definitions, including later replacements of early functions.
do $$
begin
  if exists (
    select from pg_proc p join pg_roles r on r.oid=p.proowner
    where r.rolname in ('sticker_matcher','sticker_trader','sticker_messenger')
      and p.prosrc ~* '\mauth\s*\.'
  ) or exists (
    select from pg_policies
    where roles && array['sticker_matcher','sticker_trader','sticker_messenger']::name[]
      and concat_ws(' ',qual,with_check) ~* '\mauth\s*\.'
  ) then raise exception 'Unexpected auth dependency'; end if;
end $$;
revoke usage on schema auth from sticker_matcher,sticker_trader,sticker_messenger;

create role owner_access nologin noinherit nobypassrls;
grant owner_access to current_user;
grant usage on schema private,public to owner_access;
grant execute on function private.request_uid() to owner_access;
grant select(user_id,active,alias,language,avatar,terms_version,email_verified_at),
  update(alias,language) on private.profiles to owner_access;
grant select(version) on private.terms to owner_access;
grant select(user_id,area),insert(user_id,area),delete on private.profile_locations to owner_access;
grant insert(user_id,granted) on private.location_events to owner_access;
grant select(user_id,revision) on public.inventory_versions to owner_access;
grant select(user_id,edition,code,quantity) on private.inventory to owner_access;
grant select(user_id,edition,mode) on private.collection_modes to owner_access;
grant select(user_id,edition,code) on private.missing_stickers to owner_access;

create policy owner_access_profile on private.profiles to owner_access
  using (user_id=(select private.request_uid()) and active)
  with check (user_id=(select private.request_uid()) and active);
create policy owner_access_terms on private.terms for select to owner_access using (true);
create policy owner_access_location on private.profile_locations to owner_access
  using (user_id=(select private.request_uid()))
  with check (user_id=(select private.request_uid()));
create policy owner_access_event on private.location_events for insert to owner_access
  with check (user_id=(select private.request_uid()));
create policy owner_access_inventory_versions on public.inventory_versions for select to owner_access
  using (user_id=(select private.request_uid()));
create policy owner_access_inventory on private.inventory for select to owner_access
  using (user_id=(select private.request_uid()));
create policy owner_access_collection_modes on private.collection_modes for select to owner_access
  using (user_id=(select private.request_uid()));
create policy owner_access_missing_stickers on private.missing_stickers for select to owner_access
  using (user_id=(select private.request_uid()));

create function public.collector_profile(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if p_owner is null or p_owner is distinct from private.request_uid() then
    raise exception 'Session changed' using errcode='42501';
  end if;
  return (
    select jsonb_build_object('alias',p.alias,'language',p.language,'area',l.area,'avatar',p.avatar,
    'termsAccepted',p.terms_version is not distinct from (select max(version) from private.terms),
    'emailVerified',p.email_verified_at is not null)
  from private.profiles p left join private.profile_locations l using(user_id)
  where p.user_id=p_owner
  );
end $$;

create function public.inventory_snapshot(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if p_owner is null or p_owner is distinct from private.request_uid() then
    raise exception 'Session changed' using errcode='42501';
  end if;
  return (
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
 where p.user_id=p_owner
  );
end $$;

create function public.save_collector_profile(
  p_owner uuid,p_alias text,p_language text,p_area text,p_consent boolean
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  prior text;
begin
  if p_owner is null or p_owner is distinct from private.request_uid() then
    raise exception 'Session changed' using errcode='42501';
  end if;
  if nullif(btrim(p_alias),'') is null then
    raise exception 'Alias required' using errcode='22023';
  end if;
  if p_consent is distinct from (p_area is not null) then
    raise exception 'Location requires explicit consent';
  end if;
  update private.profiles set alias=btrim(p_alias), language=p_language where user_id=p_owner;
  if not found then raise exception 'Inactive account' using errcode='42501'; end if;
  select area into prior from private.profile_locations where user_id=p_owner;
  if prior is distinct from p_area then
    delete from private.profile_locations where user_id=p_owner;
    if p_area is not null then
      insert into private.profile_locations(user_id,area) values (p_owner,p_area);
    end if;
    insert into private.location_events(user_id,granted) values(p_owner,p_consent);
  end if;
  return public.collector_profile(p_owner);
end $$;

grant create on schema public to owner_access;
alter function public.collector_profile(uuid) owner to owner_access;
alter function public.inventory_snapshot(uuid) owner to owner_access;
alter function public.save_collector_profile(uuid,text,text,text,boolean) owner to owner_access;
revoke create on schema public from owner_access;
revoke all on function public.collector_profile(uuid),public.inventory_snapshot(uuid),
  public.save_collector_profile(uuid,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.collector_profile(uuid),public.inventory_snapshot(uuid),
  public.save_collector_profile(uuid,text,text,text,boolean) to authenticated;
revoke owner_access from current_user;
