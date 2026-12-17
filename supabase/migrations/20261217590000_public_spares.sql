-- Anonymous and signed-in viewers see the same bounded live-album totals.
-- Rollback: drop album_spares(text), its three policies, then drop owned by
-- album_spares_reader and drop the role. No inventory data is changed.
create role album_spares_reader nologin noinherit nobypassrls;
grant usage on schema private to album_spares_reader;
grant select (edition,code,user_id,quantity,reserved) on private.inventory to album_spares_reader;
grant select (user_id,active,deleted_at) on private.profiles to album_spares_reader;
grant select (id,status) on private.albums to album_spares_reader;
create policy public_spare_rows on private.inventory for select to album_spares_reader
  using (quantity > reserved + 1);
create policy public_spare_profiles on private.profiles for select to album_spares_reader
  using (active and deleted_at is null);
create policy public_spare_albums on private.albums for select to album_spares_reader
  using (status='live');

-- Inventory's primary key allows one row per collector, edition and code.
create function public.album_spares(p_album text)
returns table(code text, collectors bigint, spares bigint)
language sql stable security definer set search_path='' as $$
  select i.code, count(*), sum(i.quantity - i.reserved - 1)
  from private.inventory i
  join private.profiles p on p.user_id=i.user_id
  join private.albums a on a.id=i.edition
  where i.edition=p_album and i.quantity>i.reserved+1
    and a.status='live' and p.active and p.deleted_at is null
  group by i.code having count(*)>=3
  order by i.code limit 1000
$$;

grant album_spares_reader to current_user;
grant create on schema public to album_spares_reader;
alter function public.album_spares(text) owner to album_spares_reader;
revoke create on schema public from album_spares_reader;
revoke all on function public.album_spares(text) from public,anon,authenticated;
grant execute on function public.album_spares(text) to anon,authenticated;
revoke album_spares_reader from current_user;
