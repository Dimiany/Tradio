-- Rollback: unschedule push-deliveries, drop trigger forget_push on private.profiles,
-- drop the six functions below, both push tables, drop owned by push_agent then drop role push_agent.
do $$ begin
  if not exists(select from pg_roles where rolname='service_role') then create role service_role nologin; end if;
end $$;
create role push_agent nologin noinherit nobypassrls;
grant push_agent to current_user;
grant usage on schema private,public to push_agent;
grant execute on function private.request_uid() to push_agent;

create table private.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references private.profiles on delete cascade,
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  language text not null,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index push_devices on private.push_subscriptions(user_id);
create table private.push_deliveries (
  notification_id bigint references private.notifications on delete cascade,
  subscription_id uuid references private.push_subscriptions on delete cascade,
  status text not null default 'claimed' check(status in ('claimed','retry','sent','failed')),
  attempts integer not null default 1 check(attempts between 1 and 5),
  claimed_at timestamptz not null default now(),
  primary key(notification_id,subscription_id)
);
create index push_by_device on private.push_deliveries(subscription_id);
alter table private.push_subscriptions enable row level security;
alter table private.push_deliveries enable row level security;
revoke all on private.push_subscriptions,private.push_deliveries from public,anon,authenticated,service_role;
grant select(id,user_id,endpoint,p256dh,auth,language,created_at,last_ok_at),insert(user_id,endpoint,p256dh,auth,language),
  update(p256dh,auth,language,last_ok_at),delete on private.push_subscriptions to push_agent;
grant select(notification_id,subscription_id,status,attempts,claimed_at),insert(notification_id,subscription_id),
  update(status,attempts,claimed_at) on private.push_deliveries to push_agent;
create policy push_devices on private.push_subscriptions to push_agent using(true) with check(true);
create policy push_queue on private.push_deliveries to push_agent using(true) with check(true);
-- FOR SHARE requires UPDATE privilege. WITH CHECK forbids any actual change.
create policy push_lock on private.profiles for update to push_agent using(true) with check(false);
grant update(active),select(user_id,active) on private.profiles to push_agent;
grant select(id,user_id,event,trade_id,created_at,read_at,partner) on private.notifications to push_agent;
grant select(id,state,expires_at,proposer,proposer_cancel_at,recipient_cancel_at,proposer_confirmed_at,recipient_confirmed_at)
  on private.trades to push_agent;
grant select(trade_id,rater,automatic) on private.trade_ratings to push_agent;
grant select(trade_id,reporter,status) on private.trade_reports to push_agent;
create policy push_read on private.profiles for select to push_agent using(true);
create policy push_read on private.notifications for select to push_agent using(true);
create policy push_read on private.trades for select to push_agent using(true);
create policy push_read on private.trade_ratings for select to push_agent using(true);
create policy push_read on private.trade_reports for select to push_agent using(true);

create function private.valid_push_endpoint(p_endpoint text) returns boolean
language sql immutable security invoker set search_path='' as $$
  select not (p_endpoint is null or length(p_endpoint)>2048 or p_endpoint !~
    '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com|web\.push\.apple\.com)/[A-Za-z0-9_.~:/?&=+%-]+$');
$$;
revoke all on function private.valid_push_endpoint(text) from public,anon,authenticated,service_role;
grant execute on function private.valid_push_endpoint(text) to push_agent;

create function public.save_push_subscription(p_owner uuid,p_endpoint text,p_p256dh text,p_auth text,p_lang text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if p_owner is null or private.request_uid() is distinct from p_owner then raise insufficient_privilege; end if;
  if not private.valid_push_endpoint(p_endpoint)
    or p_p256dh is null or p_p256dh !~ '^B[A-P][a-zA-Z0-9_-]{84}[AEIMQUYcgkosw048]$'
    or p_auth is null or p_auth !~ '^[a-zA-Z0-9_-]{21}[AQgw]$'
    or p_lang is null or p_lang not in ('en','el') then raise invalid_parameter_value; end if;
  -- Serialize transfers and the per-owner count. FK insertion also waits for
  -- concurrent profile updates, so lock the profile before testing active.
  perform pg_advisory_xact_lock(hashtextextended(p_endpoint,1));
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text,2));
  if not exists(select from private.profiles where user_id=p_owner and active for share) then
    raise insufficient_privilege;
  end if;
  update private.push_subscriptions set p256dh=p_p256dh,auth=p_auth,language=p_lang
    where endpoint=p_endpoint and user_id=p_owner;
  if found then return; end if;
  delete from private.push_subscriptions where endpoint=p_endpoint;
  -- Keep at most five devices: a new one replaces the least recently confirmed.
  delete from private.push_subscriptions where id in (
    select id from private.push_subscriptions where user_id=p_owner
    order by coalesce(last_ok_at,created_at) desc,id offset 4);
  insert into private.push_subscriptions(user_id,endpoint,p256dh,auth,language)
    values(p_owner,p_endpoint,p_p256dh,p_auth,p_lang);
end $$;

create function public.delete_push_subscription(p_owner uuid,p_endpoint text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if p_owner is null or private.request_uid() is distinct from p_owner then raise insufficient_privilege; end if;
  if not private.valid_push_endpoint(p_endpoint) then raise invalid_parameter_value; end if;
  delete from private.push_subscriptions where user_id=p_owner and endpoint=p_endpoint;
end $$;

create function private.forget_push() returns trigger language plpgsql security definer set search_path='' as $$
begin
  delete from private.push_subscriptions where user_id=new.user_id;
  return null;
end $$;
create trigger forget_push after update of active on private.profiles
  for each row when (not new.active) execute function private.forget_push();

-- The conflict predicate is evaluated again under the unique index lock.
-- A concurrent claimant that saw the same snapshot gets no RETURNING row.
create function public.claim_push_deliveries(p_limit integer) returns jsonb
language sql security definer set search_path='' as $$
  with eligible as materialized (
    select n.id nid,s.id sid,n.trade_id,n.event,s.endpoint,s.p256dh,s.auth,
      case when n.event in ('proposed','accepted','cancel_requested') then t.expires_at
        else n.created_at+interval '1 day' end deadline
    from private.notifications n
    join private.push_subscriptions s on s.user_id=n.user_id and s.created_at<=n.created_at
    join private.profiles p on p.user_id=n.user_id and p.active
    join private.trades t on t.id=n.trade_id
    left join private.push_deliveries d on d.notification_id=n.id and d.subscription_id=s.id
    where n.read_at is null and n.created_at>now()-interval '1 day'
      and (d.status is null or (d.attempts<5 and (d.status='retry' or
          (d.status='claimed' and d.claimed_at<=now()-interval '10 minutes'))))
      and case n.event
        when 'proposed' then t.state='proposed' and t.expires_at>now()
        when 'accepted' then t.state='accepted' and t.expires_at>now()
          and t.proposer_cancel_at is null and t.recipient_cancel_at is null
          and (case when n.user_id=t.proposer then t.proposer_confirmed_at else t.recipient_confirmed_at end) is null
        when 'cancel_requested' then t.state='accepted' and t.expires_at>now()
          and (case when n.user_id=t.proposer then t.recipient_cancel_at else t.proposer_cancel_at end) is not null
        when 'reported' then exists(select from private.trade_reports r where r.trade_id=t.id and r.reporter=n.partner and r.status='open')
        when 'completed' then t.state='completed' and not exists(select from private.trade_ratings r
          where r.trade_id=t.id and r.rater=n.user_id and not r.automatic)
        when 'expired' then t.state='expired'
        else false end
    order by n.id,s.id limit least(100,greatest(1,p_limit))
    for share of s skip locked
  ), claimed as (
    insert into private.push_deliveries as d(notification_id,subscription_id)
      select nid,sid from eligible order by nid,sid
    on conflict(notification_id,subscription_id) do update
      set status='claimed',attempts=d.attempts+1,claimed_at=now()
      where d.attempts<5 and (d.status='retry' or (d.status='claimed' and d.claimed_at<=now()-interval '10 minutes'))
    returning notification_id,subscription_id,attempts
  )
  select coalesce(jsonb_agg(jsonb_build_object('subscription',sid,'attempt',attempts,
    'endpoint',endpoint,'p256dh',p256dh,'auth',auth,'deadline',deadline,
    'payload',jsonb_build_object('event',event,'trade_id',trade_id,'notification_id',nid::text)) order by nid),'[]')
  from claimed join eligible on notification_id=nid and subscription_id=sid;
$$;

create function public.complete_push_deliveries(p_items jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare item record;
begin
  for item in select * from jsonb_to_recordset(p_items)
    as i(subscription uuid,notification_id bigint,attempt int,status int) order by subscription,notification_id
  loop
    update private.push_deliveries set status=case when item.status between 200 and 299 then 'sent'
      when attempts>=5 then 'failed' else 'retry' end
      where subscription_id=item.subscription and notification_id=item.notification_id
        and attempts=item.attempt and status='claimed';
    if found then
      if item.status in (404,410) then
        delete from private.push_subscriptions where id=item.subscription;
      elsif item.status between 200 and 299 then
        update private.push_subscriptions set last_ok_at=now() where id=item.subscription;
      end if;
    end if;
  end loop;
end $$;

grant create on schema private,public to push_agent;
alter function private.forget_push() owner to push_agent;
alter function public.save_push_subscription(uuid,text,text,text,text) owner to push_agent;
alter function public.delete_push_subscription(uuid,text) owner to push_agent;
alter function public.claim_push_deliveries(integer) owner to push_agent;
alter function public.complete_push_deliveries(jsonb) owner to push_agent;
revoke create on schema private,public from push_agent;
revoke all on function private.forget_push(),public.save_push_subscription(uuid,text,text,text,text),
  public.delete_push_subscription(uuid,text),public.claim_push_deliveries(integer),public.complete_push_deliveries(jsonb)
  from public,anon,authenticated,service_role;
grant execute on function public.save_push_subscription(uuid,text,text,text,text),
  public.delete_push_subscription(uuid,text) to authenticated;
grant execute on function public.claim_push_deliveries(integer),public.complete_push_deliveries(jsonb) to service_role;
revoke push_agent from current_user;

-- Cron runs as the scheduling role. No definer needs access to Vault.
do $$ begin
  if not exists(select from pg_available_extensions where name='pg_cron')
    or not exists(select from pg_available_extensions where name='pg_net') then return; end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.schedule('push-deliveries','* * * * *',$job$
    do $run$
    declare url_value text; token text;
    begin
      if to_regclass('vault.decrypted_secrets') is null then return; end if;
      select decrypted_secret into url_value from vault.decrypted_secrets where name='push_url';
      select decrypted_secret into token from vault.decrypted_secrets where name='push_secret';
      if nullif(token,'') is null or nullif(url_value,'') is null then return; end if;
      perform net.http_post(url:=url_value,body:='{}'::jsonb,
        headers:=jsonb_build_object('Authorization','Bearer '||token),timeout_milliseconds:=55000);
    end $run$;
  $job$);
end $$;
