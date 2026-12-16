-- Fixes two problems that only appear on hosted Supabase, where the migration role
-- is not a superuser (PGlite tests run as one and did not catch them):
-- 1. The sticker_* definer roles have no USAGE on schema auth, so calling auth.uid()
--    from their functions failed with "permission denied for schema auth".
--    private.request_uid() reads the same JWT claim without touching schema auth.
-- 2. Migrations 000300-000600 dropped the temporary role membership before revoking
--    and granting on the functions those roles own. Hosted Postgres then skipped the
--    statements with a warning, leaving EXECUTE granted to PUBLIC. The migrations now
--    keep the membership until the end; this reapplies the grants on databases that
--    ran the earlier versions. Every statement here is idempotent.
-- Rollback: keep this migration. Reverting it would restore the broken grants.
grant sticker_matcher,sticker_trader,sticker_messenger to current_user;

-- Same result as auth.uid(): the sub claim of the verified request JWT.
create or replace function private.request_uid() returns uuid
language sql stable security invoker set search_path='' as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub',true),''),
    nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub'
  )::uuid;
$$;
revoke all on function private.request_uid() from public,anon,authenticated;
grant execute on function private.request_uid() to sticker_matcher,sticker_trader,sticker_messenger;

create or replace function private.trade_actor(p_owner uuid) returns uuid
language plpgsql stable security invoker set search_path='' as $$
begin
  if private.request_uid() is null or private.request_uid() is distinct from p_owner
    or not exists(select from private.profiles where user_id=p_owner and active)
  then raise exception 'Wrong or inactive session' using errcode='42501'; end if;
  return p_owner;
end $$;

create or replace function public.save_match_settings(p_owner uuid,p_edition text,p_band smallint)
returns void language plpgsql security definer set search_path='' as $$
begin
  if private.request_uid() is null or private.request_uid() is distinct from p_owner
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

create or replace function public.collector_matches(p_owner uuid,p_edition text,p_match uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  band smallint;
  fresh boolean;
  can_enable boolean;
  requested timestamptz := statement_timestamp();
begin
  if private.request_uid() is null or private.request_uid() is distinct from p_owner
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

-- Matching (000300).
revoke all on function public.collector_matches(uuid,text,uuid),
  public.save_match_settings(uuid,text,smallint),public.block_collector_match(uuid,text,uuid)
  from public,anon,authenticated;
grant execute on function public.collector_matches(uuid,text,uuid),
  public.save_match_settings(uuid,text,smallint),public.block_collector_match(uuid,text,uuid)
  to authenticated;

-- Trades and community (000400, 000500).
revoke all on function public.trade_slots(uuid),public.my_trades(uuid),
  public.propose_trade(uuid,uuid,text,uuid,jsonb,jsonb,bigint),
  public.accept_trade(uuid,uuid,uuid,integer),public.cancel_trade(uuid,uuid,uuid,integer),
  public.collector_card(uuid,uuid,text),public.search_collectors(uuid,text,integer),
  public.confirm_trade(uuid,uuid,uuid,integer),public.report_trade(uuid,uuid,text),
  public.rate_trade(uuid,uuid,integer,text[]),
  private.expire_trades(),private.cancel_blocked_trades(),private.resolve_report(uuid,text)
  from public,anon,authenticated;
grant execute on function public.trade_slots(uuid),public.my_trades(uuid),
  public.propose_trade(uuid,uuid,text,uuid,jsonb,jsonb,bigint),
  public.accept_trade(uuid,uuid,uuid,integer),public.cancel_trade(uuid,uuid,uuid,integer),
  public.collector_card(uuid,uuid,text),public.search_collectors(uuid,text,integer),
  public.confirm_trade(uuid,uuid,uuid,integer),public.report_trade(uuid,uuid,text),
  public.rate_trade(uuid,uuid,integer,text[])
  to authenticated;
grant execute on function private.expire_trades(),private.resolve_report(uuid,text) to current_user;

-- Chat (000600).
revoke all on function public.send_message(uuid,uuid,uuid,text),
  public.chat_messages(uuid,uuid,bigint,integer),public.chat_conversations(uuid),
  public.mark_chat_read(uuid,uuid,bigint),public.report_message(uuid,bigint,text),
  public.request_friend(uuid,uuid),public.remove_friend(uuid,uuid),public.my_friends(uuid),
  public.block_collector(uuid,uuid),private.end_blocked_friendship(),private.post_trade_event(),
  private.resolve_message_report(uuid,text),private.purge_messages()
  from public,anon,authenticated;
grant execute on function public.send_message(uuid,uuid,uuid,text),
  public.chat_messages(uuid,uuid,bigint,integer),public.chat_conversations(uuid),
  public.mark_chat_read(uuid,uuid,bigint),public.report_message(uuid,bigint,text),
  public.request_friend(uuid,uuid),public.remove_friend(uuid,uuid),public.my_friends(uuid),
  public.block_collector(uuid,uuid)
  to authenticated;
grant execute on function private.resolve_message_report(uuid,text),private.purge_messages() to current_user;

revoke sticker_matcher,sticker_trader,sticker_messenger from current_user;
