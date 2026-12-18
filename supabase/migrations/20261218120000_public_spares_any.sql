-- Public spare totals no longer need three collectors: a sticker that at least
-- one active collector has as an unreserved spare is listed. Still counts only,
-- no usernames or areas. Owner role, grants and security are unchanged because
-- create or replace keeps them.
-- Rollback: recreate public.album_spares(text) from 20261217590000_public_spares.sql
-- (same body, with "having count(*)>=3"); ownership and grants stay as they are.
-- Replacing needs ownership, so the migration role borrows the owner role briefly.
grant album_spares_reader to current_user;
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

revoke album_spares_reader from current_user;
revoke all on function public.album_spares(text) from public,anon,authenticated;
grant execute on function public.album_spares(text) to anon,authenticated;
