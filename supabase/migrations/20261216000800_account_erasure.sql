-- Account deletion. Product decision of 16 December 2026:
-- - Deleting an account erases email and login (Auth), alias, avatar, area, consent
--   history, collection, friends, blocks, chats and the copies of their reported messages.
-- - A collector with trade history, ratings or reports keeps an inactive, empty profile
--   ("Deleted collector") so the partner's history and ratings stay intact. A collector
--   without such history is removed entirely.
-- - Deletion is refused while a trade is proposed or accepted, or a report is open.
--
-- Profiles no longer cascade from auth.users. A trigger erases the profile before Auth
-- removes the user, whichever path deletes it: delete_account, the dashboard or the
-- admin API.
-- Rollback: drop the trigger and delete_account. Restoring the old foreign key requires
-- removing anonymized profiles first, which would break closed trades, so roll forward.

alter table private.profiles
  drop constraint profiles_user_id_fkey,
  add column deleted_at timestamptz,
  add constraint profiles_deleted_inactive check (deleted_at is null or not active);
-- Moderators keep the outcome of a report about a deleted collector but not the text.
alter table private.message_reports alter column body drop not null;

create function private.deletion_pending(p_user uuid) returns boolean
language sql stable security invoker set search_path='' as $$
  select exists(select from private.trades where p_user in (proposer,recipient) and state in ('proposed','accepted'))
    or exists(select from private.trade_reports r join private.trades t on t.id=r.trade_id
      where r.status='open' and p_user in (t.proposer,t.recipient))
    or exists(select from private.message_reports r where r.status='open' and p_user in (r.reporter,r.reported));
$$;

create or replace function private.guard_account_deletion() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if private.deletion_pending(old.user_id)
  then raise exception 'Resolve pending trades and reports before deleting the account' using errcode='PT409'; end if;
  return old;
end $$;

-- Runs before Auth deletes the user, as the migration owner like register_collector.
create function private.erase_collector() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_user uuid := old.id;
begin
  -- Serializes with trade and chat commands that lock the profile.
  perform from private.profiles where user_id=v_user for update;
  if not found then return old; end if;
  if private.deletion_pending(v_user)
  then raise exception 'Resolve pending trades and reports before deleting the account' using errcode='PT409'; end if;

  -- Deleting conversations removes every message in them, the partner's included.
  -- Without the deleted collector the partner can no longer open them.
  delete from private.conversations where v_user in (user_a,user_b);
  update private.message_reports set body=null,reported=null where reported=v_user;
  delete from private.friendships where v_user in (user_a,user_b);
  delete from private.collector_blocks where v_user in (blocker,blocked);
  delete from public.chat_versions where user_id=v_user;
  delete from private.incoming_claims where receiver=v_user;
  delete from private.inventory where user_id=v_user;
  delete from public.inventory_versions where user_id=v_user;
  delete from private.profile_locations where user_id=v_user;
  delete from private.location_events where user_id=v_user;
  delete from private.match_requests where user_id=v_user;
  delete from private.trade_commands where actor=v_user;

  begin
    delete from private.profiles where user_id=v_user;
  exception when foreign_key_violation then
    -- Trades, ratings or reports still point here. A new match_id breaks old links.
    update private.profiles set alias=null,avatar=null,language='en',terms_version=null,
      terms_accepted_at=null,email_verified_at=null,active=false,deleted_at=now(),
      match_id=gen_random_uuid()
    where user_id=v_user;
  end;
  return old;
end $$;
revoke all on function private.deletion_pending(uuid),private.erase_collector() from public,anon,authenticated;
create trigger erase_collector before delete on auth.users
  for each row execute function private.erase_collector();

-- Collectors cannot delete their Auth user with the publishable key. This function runs
-- as the migration owner because only it may delete from auth.users; it does nothing
-- else. Auth cascades sessions and identities. Issued access tokens stay valid until
-- they expire, but every RPC then sees an inactive or missing profile.
create function public.delete_account(p_owner uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner
  then raise exception 'Wrong session' using errcode='42501'; end if;
  delete from auth.users where id=p_owner;
  if not found then raise exception 'Inactive account' using errcode='42501'; end if;
end $$;
revoke all on function public.delete_account(uuid) from public,anon,authenticated;
grant execute on function public.delete_account(uuid) to authenticated;
