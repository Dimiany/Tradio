-- Email delivery for notifications (owner decisions of 17 December 2026).
-- - Trade emails go out within a minute for the events that need action from the
--   recipient: proposed, accepted, cancel_requested, reported, completed (to rate) and
--   expired. Collectors can turn them off. Other trade events stay in the bell only.
-- - Friend requests, accepted requests and unread chat go out as a digest that each
--   collector sets to daily (default), weekly or off. The digest counts conversations
--   with unread messages and never copies message text. It is sent only when something
--   is new since the previous digest and still unread.
-- - Account emails stay with Supabase Auth.
-- - A Supabase Edge Function (supabase/functions/notification-emails) renders and sends
--   the emails through Resend. pg_cron calls it through pg_net with a shared secret kept
--   in Vault (secrets 'mailer_url' and 'mailer_secret'). Without those secrets the jobs
--   do nothing.
-- - The Edge Function claims rows with the service role, sends them with an idempotency
--   key per row or digest, and reports what it sent. A claim lasts 10 minutes; after 5
--   attempts, or once the event is a day old, a row is skipped.
-- - Every email carries an unsubscribe link with a random per-collector token.
-- - claim_* and complete_* functions read addresses from auth.users. Only the migration
--   owner may read that table on hosted Supabase (as with delete_account), so they run as
--   the migration owner and only the service role may execute them.
-- - Rows that existed before this migration are never emailed.
-- Rollback: select cron.unschedule('notification-emails'), cron.unschedule('notification-digest');
-- drop the functions public.claim_notification_emails(integer),
-- public.complete_notification_emails(bigint[]), public.claim_digest_emails(integer),
-- public.complete_digest_emails(jsonb), public.my_email_preferences(uuid),
-- public.save_email_preferences(uuid,boolean,text), public.email_unsubscribe(uuid,text),
-- private.invoke_mailer(text), the trigger add_email_preferences and its function,
-- the table private.email_preferences, the index notifications_email_pending and the
-- columns email_status, email_attempts and email_claimed_at of private.notifications.
-- Older clients never call these functions.

-- Service role exists on hosted Supabase. Disposable test databases create it.
do $$
begin
  if not exists(select from pg_roles where rolname='service_role') then
    create role service_role nologin;
  end if;
end $$;

create table private.email_preferences (
  user_id uuid primary key references private.profiles on delete cascade,
  trades boolean not null default true,
  digest text not null default 'daily' check (digest in ('daily','weekly','off')),
  unsubscribe_token uuid not null unique default gen_random_uuid(),
  digest_claimed_at timestamptz,
  digest_sent_at timestamptz,
  -- Friend notifications up to this ID have been considered for a digest.
  digest_upto bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table private.email_preferences enable row level security;
revoke all on private.email_preferences from public,anon,authenticated;

insert into private.email_preferences(user_id,digest_sent_at,digest_upto)
select user_id,now(),coalesce((select max(id) from private.notifications),0)
from private.profiles;

create function private.add_email_preferences() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into private.email_preferences(user_id) values (new.user_id) on conflict do nothing;
  return null;
end $$;
revoke all on function private.add_email_preferences() from public,anon,authenticated;
create trigger add_email_preferences after insert on private.profiles
  for each row execute function private.add_email_preferences();

-- email_status: null = pending, 'sent', or 'skipped' (not an email event, opted out,
-- too old or too many attempts). Friend events reach the digest through digest_upto.
alter table private.notifications
  add column email_status text check (email_status in ('sent','skipped')),
  add column email_attempts smallint not null default 0,
  add column email_claimed_at timestamptz;
update private.notifications set email_status='skipped';
create index notifications_email_pending on private.notifications(id) where email_status is null;

-- Collector settings and unsubscribe links, owned by the chat role like the bell.
grant sticker_messenger to current_user;
grant select(user_id,trades,digest,unsubscribe_token),update(trades,digest,updated_at)
  on private.email_preferences to sticker_messenger;
create policy email_preferences_rows on private.email_preferences to sticker_messenger
  using (true) with check (true);

create function public.my_email_preferences(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  v_actor uuid := private.trade_actor(p_owner);
begin
  return coalesce((select jsonb_build_object('trades',e.trades,'digest',e.digest)
    from private.email_preferences e where e.user_id=v_actor),
    jsonb_build_object('trades',true,'digest','daily'));
end $$;

create function public.save_email_preferences(p_owner uuid,p_trades boolean,p_digest text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid := private.trade_actor(p_owner);
begin
  if p_trades is null or p_digest is null or p_digest not in ('daily','weekly','off') then
    raise exception 'Expected trades and a digest of daily, weekly or off' using errcode='22023';
  end if;
  update private.email_preferences set trades=p_trades,digest=p_digest,updated_at=now()
    where user_id=v_actor;
  return public.my_email_preferences(p_owner);
end $$;

-- One-click unsubscribe from an email link: no session, only the token.
create function public.email_unsubscribe(p_token uuid,p_kind text default 'all') returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if p_kind is null or p_kind not in ('trades','digest','all') then
    raise exception 'Expected trades, digest or all' using errcode='22023';
  end if;
  update private.email_preferences set
    trades=case when p_kind in ('trades','all') then false else trades end,
    digest=case when p_kind in ('digest','all') then 'off' else digest end,
    updated_at=now()
  where unsubscribe_token=p_token;
  return found;
end $$;

grant create on schema public to sticker_messenger;
alter function public.my_email_preferences(uuid) owner to sticker_messenger;
alter function public.save_email_preferences(uuid,boolean,text) owner to sticker_messenger;
alter function public.email_unsubscribe(uuid,text) owner to sticker_messenger;
revoke create on schema public from sticker_messenger;

revoke all on function public.my_email_preferences(uuid),
  public.save_email_preferences(uuid,boolean,text),public.email_unsubscribe(uuid,text)
  from public,anon,authenticated;
grant execute on function public.my_email_preferences(uuid),
  public.save_email_preferences(uuid,boolean,text) to authenticated;
grant execute on function public.email_unsubscribe(uuid,text) to anon,authenticated;

revoke sticker_messenger from current_user;

-- Delivery, for the Edge Function only.
create function public.claim_notification_emails(p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit,50),1),100);
  v_result jsonb;
begin
  update private.notifications n set email_status='skipped'
  where n.email_status is null and (
    n.event not in ('proposed','accepted','cancel_requested','reported','completed','expired')
    or n.created_at<now()-interval '1 day'
    or n.email_attempts>=5
    or not exists(select from private.email_preferences e
      join private.profiles p on p.user_id=e.user_id and p.active
      join auth.users u on u.id=e.user_id
      where e.user_id=n.user_id and e.trades
        and u.email is not null and u.email_confirmed_at is not null));

  with picked as (
      select n.id from private.notifications n
      where n.email_status is null
        and (n.email_claimed_at is null or n.email_claimed_at<now()-interval '10 minutes')
      order by n.id limit v_limit
      for update skip locked
    ), claimed as (
      update private.notifications n
      set email_claimed_at=now(),email_attempts=n.email_attempts+1
      from picked where n.id=picked.id
      returning n.id,n.user_id,n.event,n.partner,n.trade_id
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'id',c.id,'event',c.event,'to',u.email,'language',p.language,
        'partner',pp.alias,'edition',t.edition,'tradeId',c.trade_id,
        'unsubscribe',e.unsubscribe_token) order by c.id),'[]'::jsonb)
    into v_result
    from claimed c
    join private.profiles p on p.user_id=c.user_id
    join auth.users u on u.id=c.user_id
    join private.email_preferences e on e.user_id=c.user_id
    left join private.trades t on t.id=c.trade_id
    left join private.profiles pp on pp.user_id=c.partner and pp.active and pp.alias is not null;
  return v_result;
end $$;

create function public.complete_notification_emails(p_ids bigint[]) returns integer
language plpgsql security definer set search_path='' as $$
declare
  v_count integer;
begin
  update private.notifications set email_status='sent'
    where id=any(p_ids) and email_status is null;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Unread chat for a digest: conversations with unread messages, and whether any of
-- them arrived after p_since. Same visibility rules as private.unread_total.
create function private.digest_chat(p_user uuid,p_since timestamptz,out chats integer,out fresh boolean)
language sql stable security invoker set search_path='' as $$
  select count(distinct c.id)::integer,coalesce(bool_or(m.created_at>coalesce(p_since,'-infinity')),false)
  from private.conversations c
  join private.messages m on m.conversation_id=c.id
  where p_user in (c.user_a,c.user_b)
    and m.id>case when c.user_a=p_user then c.a_read else c.b_read end
    and m.sender is distinct from p_user and m.hidden_at is null
    and not exists(select from private.collector_blocks b
      where b.blocker=p_user and b.blocked=case when c.user_a=p_user then c.user_b else c.user_a end);
$$;
revoke all on function private.digest_chat(uuid,timestamptz) from public,anon,authenticated;

create function public.claim_digest_emails(p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit,50),1),100);
  v_result jsonb;
begin
  with candidates as (
      select e.user_id,e.digest_upto,e.digest_sent_at,
        (select coalesce(max(n.id),e.digest_upto) from private.notifications n
          where n.user_id=e.user_id) as upto
      from private.email_preferences e
      join private.profiles p on p.user_id=e.user_id and p.active and p.alias is not null
      join auth.users u on u.id=e.user_id
      where e.digest<>'off' and u.email is not null and u.email_confirmed_at is not null
        and (e.digest_claimed_at is null or e.digest_claimed_at<now()-interval '30 minutes')
        and (e.digest_sent_at is null or e.digest_sent_at<now()-case e.digest
          when 'daily' then interval '20 hours' else interval '6 days 20 hours' end)
    ), contents as (
      select c.user_id,c.upto,
        coalesce((select jsonb_agg(jsonb_build_object('event',n.event,'partner',pp.alias) order by n.id)
          from private.notifications n
          join private.profiles pp on pp.user_id=n.partner and pp.active and pp.alias is not null
          where n.user_id=c.user_id and n.event like 'friend%' and n.id>c.digest_upto
            and n.read_at is null),'[]'::jsonb) as friends,
        d.chats,d.fresh
      from candidates c
      cross join lateral private.digest_chat(c.user_id,c.digest_sent_at) d
    ), due as (
      select x.* from contents x
      where jsonb_array_length(x.friends)>0 or (x.fresh and x.chats>0)
      order by x.user_id limit v_limit
    ), claimed as (
      update private.email_preferences e set digest_claimed_at=now()
      from due where e.user_id=due.user_id
        and (e.digest_claimed_at is null or e.digest_claimed_at<now()-interval '30 minutes')
      returning e.user_id,e.digest,e.unsubscribe_token
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'user',c.user_id,'to',u.email,'language',p.language,'digest',c.digest,
        'friends',d.friends,'chats',d.chats,'upto',d.upto,
        'unsubscribe',c.unsubscribe_token) order by c.user_id),'[]'::jsonb)
    into v_result
    from claimed c
    join due d on d.user_id=c.user_id
    join private.profiles p on p.user_id=c.user_id
    join auth.users u on u.id=c.user_id;
  return v_result;
end $$;

-- p_items: [{"user": uuid, "upto": bigint}] for the digests that were sent.
create function public.complete_digest_emails(p_items jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare
  v_count integer;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Expected an array' using errcode='22023';
  end if;
  update private.email_preferences e
    set digest_sent_at=now(),digest_claimed_at=null,
        digest_upto=greatest(e.digest_upto,(i->>'upto')::bigint)
    from jsonb_array_elements(p_items) i
    where e.user_id=(i->>'user')::uuid;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.claim_notification_emails(integer),
  public.complete_notification_emails(bigint[]),public.claim_digest_emails(integer),
  public.complete_digest_emails(jsonb) from public,anon,authenticated;
grant execute on function public.claim_notification_emails(integer),
  public.complete_notification_emails(bigint[]),public.claim_digest_emails(integer),
  public.complete_digest_emails(jsonb) to service_role;

-- Calls the Edge Function. Trade runs are skipped while nothing is pending.
create function private.invoke_mailer(p_kind text) returns void
language plpgsql security definer set search_path='' as $$
declare
  v_url text;
  v_secret text;
begin
  if p_kind='trades' and not exists(select from private.notifications
      where email_status is null) then
    return;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name='mailer_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name='mailer_secret';
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(url:=v_url,body:=jsonb_build_object('kind',p_kind),
    headers:=jsonb_build_object('Content-Type','application/json',
      'Authorization','Bearer '||v_secret),
    timeout_milliseconds:=55000);
end $$;
revoke all on function private.invoke_mailer(text) from public,anon,authenticated;

do $$
begin
  if not exists(select from pg_available_extensions where name='pg_cron')
     or not exists(select from pg_available_extensions where name='pg_net') then
    raise notice 'pg_cron or pg_net is not available: schedule the notification emails elsewhere';
    return;
  end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.schedule('notification-emails','* * * * *',
    $job$select private.invoke_mailer('trades')$job$);
  -- 16:00 UTC is 18:00 in Athens in winter and 19:00 in summer.
  perform cron.schedule('notification-digest','0 16 * * *',
    $job$select private.invoke_mailer('digest')$job$);
end $$;
