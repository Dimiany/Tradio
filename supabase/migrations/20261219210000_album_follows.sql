-- Additive. Roll back clients first, retain the private rows for recovery,
-- then revoke/drop the RPC before removing its policies, table and role.
create role album_follower nologin noinherit nobypassrls;
create table private.album_follows (
  user_id uuid primary key references auth.users(id) on delete cascade,
  editions text[] not null,
  revision bigint not null default 1
);
alter table private.album_follows enable row level security;
revoke all on private.album_follows from public,anon,authenticated;
grant usage on schema private to album_follower;
grant execute on function private.request_uid(),private.request_actor(uuid) to album_follower;
grant select(user_id,active) on private.profiles to album_follower;
create policy follow_active on private.profiles for select to album_follower
  using (user_id=private.request_uid() and active);
grant select(id,status) on private.albums to album_follower;
create policy follow_available on private.albums for select to album_follower
  using (status in ('live','coming-soon'));
grant select,insert,update(editions,revision) on private.album_follows to album_follower;
create policy follow_self on private.album_follows to album_follower
  using (user_id=private.request_uid()) with check (user_id=private.request_uid());

-- A null seed reads only. An explicit empty seed means an intentionally empty
-- shelf. Compare revisions so stale edits never replace a newer selection.
create function public.album_follows(p_owner uuid, p_seed text[] default null,
  p_expected bigint default null, p_add text[] default '{}', p_remove text[] default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_ids text[]; v_rev bigint; v_next text[];
begin
  perform private.request_actor(p_owner);
  if p_add is null or p_remove is null or p_add && p_remove
    or cardinality(p_seed)>500 or cardinality(p_add)+cardinality(p_remove)>500
    or (p_expected is null and cardinality(p_add)+cardinality(p_remove)>0) then
    raise exception 'Invalid shelf edit' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(62101,pg_catalog.hashtext(p_owner::text));
  select editions,revision into v_ids,v_rev from private.album_follows where user_id=p_owner;
  if not found and p_seed is not null then
    select array(select id from private.albums where id=any(p_seed) order by id) into v_ids;
    if cardinality(v_ids)<>cardinality(p_seed) then
      raise exception 'Invalid shelf seed' using errcode='22023';
    end if;
    insert into private.album_follows(user_id,editions) values(p_owner,v_ids) returning revision into v_rev;
  end if;
  if p_expected is not null then
    if v_rev is distinct from p_expected then
      raise exception 'Shelf changed' using errcode='PT409';
    end if;
    if exists(select from unnest(p_add||p_remove) as x(id)
        where not exists(select from private.albums a where a.id=x.id)) then
      raise exception 'Invalid edition' using errcode='22023';
    end if;
    select array(select distinct id from unnest(v_ids||p_add) as x(id)
      where not (id=any(p_remove)) order by id) into v_next;
    if v_next<>v_ids then
      update private.album_follows set editions=v_next,revision=revision+1 where user_id=p_owner
        returning editions,revision into v_ids,v_rev;
    end if;
  end if;
  return jsonb_build_object('owner',p_owner,'revision',coalesce(v_rev,0),'ids',
    case when v_ids is null then null else array(select id from private.albums where id=any(v_ids) order by id) end);
end $$;
grant album_follower to current_user;
grant create on schema public to album_follower;
alter function public.album_follows(uuid,text[],bigint,text[],text[]) owner to album_follower;
revoke create on schema public from album_follower;
revoke album_follower from current_user;
revoke all on function public.album_follows(uuid,text[],bigint,text[],text[]) from public,anon,authenticated;
grant execute on function public.album_follows(uuid,text[],bigint,text[],text[]) to authenticated;
