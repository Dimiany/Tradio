-- No age limit (product decision of 17 December 2026). Sign-up no longer needs
-- the adult flag in the Auth metadata, so email and OAuth sign-ups are treated
-- the same. The account still needs a username and the current terms before
-- search, trades and chat open.
--
-- adult_attested_at also served as the join date on collector cards. It moves
-- to a new created_at column, backfilled from it. New profiles leave
-- adult_attested_at empty. Existing values stay until the legal review decides
-- whether to keep or erase them.
--
-- Installed clients: older clients still send adult=true at sign-up, which is
-- now ignored. No RPC signature or response shape changes.
--
-- Rollback (only if every profile can be given a value):
--   update private.profiles set adult_attested_at=created_at where adult_attested_at is null;
--   alter table private.profiles alter column adult_attested_at set default now(),
--     alter column adult_attested_at set not null;
--   then restore register_collector and reputation from 000500.
-- Keep created_at: dropping it loses the join date of profiles created since.

alter table private.profiles add column created_at timestamptz;
update private.profiles set created_at=adult_attested_at;
alter table private.profiles
  alter column created_at set default now(),
  alter column created_at set not null,
  alter column adult_attested_at drop not null,
  alter column adult_attested_at drop default;
grant select(created_at) on private.profiles to sticker_trader;

create or replace function private.register_collector() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  current_terms integer := (select max(version) from private.terms);
  accepted boolean := (new.raw_user_meta_data -> 'terms') is not distinct from to_jsonb(current_terms);
begin
  insert into private.profiles(user_id,language,terms_version,terms_accepted_at,email_verified_at)
    values (new.id, case when new.raw_user_meta_data ->> 'language'='el' then 'el' else 'en' end,
      case when accepted then current_terms end, case when accepted then now() end,
      new.email_confirmed_at);
  return new;
end $$;
revoke all on function private.register_collector() from public, anon, authenticated;

-- Same as 000500 except the join date.
create or replace function private.reputation(p_user uuid) returns jsonb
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
    'verified',p.email_verified_at is not null,
    'joinedAt',date_trunc('day',p.created_at))
  from private.profiles p,counts c where p.user_id=p_user;
$$;
