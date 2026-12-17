-- Notifications for the bell (owner request of 17 December 2026).
-- - One row per collector and event: trade events and reports concerning them, friend
--   requests addressed to them and accepted friend requests they sent. Chat text is not
--   copied here; the inbox keeps its own unread counts.
-- - Triggers write the rows inside the transaction of the action, so every RPC that
--   records a trade event or changes a friendship notifies without client changes.
--   The actor is never notified of their own action. Scheduled events (expiry,
--   automatic completion) have no actor and notify both parties.
-- - Rows carry identifiers and event codes only; clients translate the codes. The
--   partner appears only while they are active and keep an alias.
-- - Clients learn about new rows from the existing chat_versions Realtime hint: every
--   source action already bumps it for both collectors.
-- - Rows older than 90 days are deleted daily. Deactivating or erasing an account
--   deletes its rows at once.
-- - A later migration will add email delivery through the same rows (policy: trades
--   immediately with opt-out, friends batched).
-- Rollback: select cron.unschedule('purge-notifications'); drop the five triggers,
-- the functions public.my_notifications(uuid,bigint,integer),
-- public.mark_notifications_read(uuid,bigint), private.notify_trade_event(),
-- private.notify_friendship(), private.forget_notifications(),
-- private.purge_notifications(), private.add_notification(uuid,text,uuid,uuid),
-- then the table. The new grants to sticker_messenger go with them. Older clients
-- never call these functions.

create table private.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references private.profiles on delete cascade,
  event text not null check (event in ('proposed','accepted','rejected','withdrawn',
    'cancel_requested','cancelled','confirmed','completed','expired','reported',
    'friend_request','friend_accepted')),
  partner uuid references private.profiles on delete cascade,
  trade_id uuid references private.trades on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check ((event like 'friend%')=(trade_id is null)),
  check (event not like 'friend%' or partner is not null),
  check (partner is distinct from user_id)
);
create index notifications_user on private.notifications(user_id,id desc);
create index notifications_unread on private.notifications(user_id) where read_at is null;
create index notifications_created on private.notifications(created_at);

alter table private.notifications enable row level security;
revoke all on private.notifications from public,anon,authenticated;

-- The chat role already owns the trade-event and friendship code paths.
grant sticker_messenger to current_user;
grant select,insert,update(read_at),delete on private.notifications to sticker_messenger;
grant select(edition) on private.trades to sticker_messenger;
create policy notify_rows on private.notifications to sticker_messenger using (true) with check (true);

create function private.add_notification(p_user uuid,p_event text,p_partner uuid,p_trade uuid)
returns void language sql security invoker set search_path='' as $$
  insert into private.notifications(user_id,event,partner,trade_id)
  select p_user,p_event,p_partner,p_trade
  from private.profiles where user_id=p_user and active;
$$;

-- trade_events carry actor and to_state. trade_reports carry reporter.
create function private.notify_trade_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_row jsonb := to_jsonb(new);
  v_actor uuid := coalesce(v_row->>'actor',v_row->>'reporter')::uuid;
  v_event text := coalesce(v_row->>'to_state','reported');
  v_proposer uuid;
  v_recipient uuid;
begin
  select proposer,recipient into v_proposer,v_recipient from private.trades where id=new.trade_id;
  if v_actor is distinct from v_proposer then
    perform private.add_notification(v_proposer,v_event,
      case when v_actor is null then v_recipient else v_actor end,new.trade_id);
  end if;
  if v_actor is distinct from v_recipient then
    perform private.add_notification(v_recipient,v_event,
      case when v_actor is null then v_proposer else v_actor end,new.trade_id);
  end if;
  return null;
end $$;

create function private.notify_friendship() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_other uuid := case when new.requested_by=new.user_a then new.user_b else new.user_a end;
begin
  if tg_op='INSERT' and new.accepted_at is null then
    perform private.add_notification(v_other,'friend_request',new.requested_by,null);
  elsif tg_op='UPDATE' and old.accepted_at is null and new.accepted_at is not null then
    perform private.add_notification(new.requested_by,'friend_accepted',v_other,null);
  end if;
  return null;
end $$;

create function private.forget_notifications() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from private.notifications where user_id=new.user_id;
  return null;
end $$;

create function private.purge_notifications() returns integer
language plpgsql security definer set search_path='' as $$
declare
  v_count integer;
begin
  delete from private.notifications where created_at<now()-interval '90 days';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Newest first, in pages before p_before. Unread counts every unread row.
create function public.my_notifications(p_owner uuid,p_before bigint default null,
  p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  v_actor uuid;
  v_limit integer := least(greatest(coalesce(p_limit,30),1),100);
begin
  v_actor := private.community_actor(p_owner);
  return (
    with page as (
      select n.* from private.notifications n
      where n.user_id=v_actor and (p_before is null or n.id<p_before)
      order by n.id desc limit v_limit+1
    )
    select jsonb_build_object(
      'unread',(select count(*) from private.notifications where user_id=v_actor and read_at is null),
      'hasMore',(select count(*)>v_limit from page),
      'items',coalesce((select jsonb_agg(jsonb_build_object(
          'id',x.id,'event',x.event,'tradeId',x.trade_id,'edition',t.edition,
          'createdAt',x.created_at,'read',x.read_at is not null,
          'partner',case when p.user_id is not null then private.partner_json(p.user_id) end)
        order by x.id desc)
        from (select * from page order by id desc limit v_limit) x
        left join private.trades t on t.id=x.trade_id
        left join private.profiles p on p.user_id=x.partner and p.active and p.alias is not null),
        '[]'::jsonb)));
end $$;

-- Marks every row up to p_upto as read (all rows when null) and returns the unread count.
create function public.mark_notifications_read(p_owner uuid,p_upto bigint default null) returns integer
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
begin
  v_actor := private.community_actor(p_owner);
  update private.notifications set read_at=now()
    where user_id=v_actor and read_at is null and (p_upto is null or id<=p_upto);
  return (select count(*)::integer from private.notifications where user_id=v_actor and read_at is null);
end $$;

grant create on schema public,private to sticker_messenger;
alter function private.notify_trade_event() owner to sticker_messenger;
alter function private.notify_friendship() owner to sticker_messenger;
alter function private.forget_notifications() owner to sticker_messenger;
alter function private.purge_notifications() owner to sticker_messenger;
alter function public.my_notifications(uuid,bigint,integer) owner to sticker_messenger;
alter function public.mark_notifications_read(uuid,bigint) owner to sticker_messenger;
revoke create on schema public,private from sticker_messenger;

revoke all on function private.add_notification(uuid,text,uuid,uuid),private.notify_trade_event(),
  private.notify_friendship(),private.forget_notifications(),private.purge_notifications(),
  public.my_notifications(uuid,bigint,integer),public.mark_notifications_read(uuid,bigint)
  from public,anon,authenticated;
grant execute on function private.add_notification(uuid,text,uuid,uuid) to sticker_messenger;
grant execute on function public.my_notifications(uuid,bigint,integer),
  public.mark_notifications_read(uuid,bigint) to authenticated;
grant execute on function private.purge_notifications() to current_user;

create trigger notify_trade_event after insert on private.trade_events
  for each row execute function private.notify_trade_event();
create trigger notify_trade_report after insert on private.trade_reports
  for each row execute function private.notify_trade_event();
create trigger notify_friendship after insert or update of accepted_at on private.friendships
  for each row execute function private.notify_friendship();
create trigger forget_notifications after update of active on private.profiles
  for each row when (old.active and not new.active)
  execute function private.forget_notifications();

revoke sticker_messenger from current_user;

do $$
begin
  if not exists(select from pg_available_extensions where name='pg_cron') then
    raise notice 'pg_cron is not available: schedule purge_notifications elsewhere';
    return;
  end if;
  create extension if not exists pg_cron;
  perform cron.schedule('purge-notifications','45 3 * * *','select private.purge_notifications()');
end $$;
