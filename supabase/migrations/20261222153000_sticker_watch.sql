-- Pause with select cron.unschedule('sticker-watch'). Watches and live availability remain.
-- Full rollback after clients retire: restore claim_push_deliveries from 20261220220000
-- and both bell RPCs and checks from 20261217600000, removing spare_available rows first.
-- Drop the extended bell overloads, watch triggers, functions, policies and tables below,
-- notification edition/code and areas.country. Revoke added grants, drop owned by
-- sticker_watcher then drop role sticker_watcher. Export watches first if needed.
alter table private.areas add column country text references private.areas(code);
update private.areas set country=case
  when code='other' or length(code)=2 then code
  when code in ('nicosia','limassol','larnaca','paphos','paralimni') then 'cy'
  when position('_' in code)>0 and substring(code,3,1)='_' then left(code,2)
  else 'gr' end;
alter table private.areas alter column country set not null;

create table private.sticker_watches (
  user_id uuid references private.profiles on delete cascade,
  edition text, code text,
  created_at timestamptz not null default now(), notified_at timestamptz,
  primary key(user_id,edition,code),
  foreign key(edition,code) references private.sticker_codes
);
create index watches_by_code on private.sticker_watches(edition,code,user_id);
-- Append instead of overwriting a key that a concurrent drain may be deleting.
create table private.spare_queue (
  id bigint generated always as identity primary key,
  edition text not null, code text not null,
  holder uuid not null references private.profiles on delete cascade
);
create index spare_queue_holder on private.spare_queue(holder);
alter table private.sticker_watches enable row level security;
alter table private.spare_queue enable row level security;
revoke all on private.sticker_watches,private.spare_queue from public,anon,authenticated,service_role;

alter table private.notifications
  add column edition text, add column code text,
  drop constraint notifications_event_check, drop constraint notifications_check,
  add check(event in ('proposed','accepted','rejected','withdrawn','cancel_requested',
    'cancelled','confirmed','completed','expired','reported','friend_request','friend_accepted','spare_available')),
  add check((event like 'friend%' or event='spare_available')=(trade_id is null)),
  add check(case when event='spare_available' then partner is null and edition is not null and code is not null
                 else edition is null and code is null end),
  add foreign key(edition,code) references private.sticker_codes;
create index spare_history on private.notifications(user_id,created_at) where event='spare_available';

create role sticker_watcher nologin noinherit nobypassrls;
grant sticker_watcher,sticker_messenger,push_agent to current_user;
grant usage on schema private,public to sticker_watcher;
grant execute on function private.request_uid(),private.trade_actor(uuid),private.community_actor(uuid),
  private.collection_mode(uuid,text),private.needs_code(uuid,text,text),private.bump_chat(uuid[]) to sticker_watcher;
grant select(user_id,active,alias,terms_version),update(user_id) on private.profiles to sticker_watcher;
create policy watch_lock on private.profiles for update to sticker_watcher using(true) with check(false);
grant select(version) on private.terms to sticker_watcher;
grant select(code,country) on private.areas to sticker_watcher;
grant select(user_id,area) on private.profile_locations to sticker_watcher;
grant select(blocker,blocked) on private.collector_blocks to sticker_watcher;
grant select(edition,code) on private.sticker_codes to sticker_watcher;
grant select(user_id,edition,code,quantity,reserved) on private.inventory to sticker_watcher;
grant select(user_id,edition,mode) on private.collection_modes to sticker_watcher;
grant select(user_id,edition,code) on private.missing_stickers to sticker_watcher;
grant select(receiver,edition,code) on private.incoming_claims to sticker_watcher;
grant select(user_id,edition,code,created_at,notified_at),insert(user_id,edition,code,notified_at),
  update(notified_at),delete on private.sticker_watches to sticker_watcher;
grant select(id,holder,edition,code),insert(holder,edition,code),delete on private.spare_queue to sticker_watcher;
grant select(user_id,edition,code,event,created_at),insert(user_id,event,edition,code) on private.notifications to sticker_watcher;
grant select(user_id,revision),insert(user_id,revision),update(revision) on public.chat_versions to sticker_watcher;
create policy watch_rows on private.sticker_watches to sticker_watcher using(true) with check(true);
create policy watch_queue on private.spare_queue to sticker_watcher using(true) with check(true);
create policy watch_hint on public.chat_versions to sticker_watcher using(true) with check(true);
create policy watch_history on private.notifications for select to sticker_watcher using(event='spare_available');
create policy watch_alert on private.notifications for insert to sticker_watcher with check(event='spare_available');
create policy watch_read on private.profiles for select to sticker_watcher using(true);
create policy watch_read on private.terms for select to sticker_watcher using(true);
create policy watch_read on private.areas for select to sticker_watcher using(true);
create policy watch_read on private.profile_locations for select to sticker_watcher using(true);
create policy watch_read on private.collector_blocks for select to sticker_watcher using(true);
create policy watch_read on private.sticker_codes for select to sticker_watcher using(true);
create policy watch_read on private.inventory for select to sticker_watcher using(true);
create policy watch_read on private.collection_modes for select to sticker_watcher using(true);
create policy watch_read on private.missing_stickers for select to sticker_watcher using(true);
create policy watch_read on private.incoming_claims for select to sticker_watcher using(true);

-- Null holder means any visible spare (Settings and push recheck). For alerts,
-- require the specific changed holder to be visible, even when others have stock.
create function private.watch_available(p_user uuid,p_edition text,p_code text,p_holder uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select from private.sticker_watches w
    join private.profiles me on me.user_id=w.user_id
    join private.profile_locations ml on ml.user_id=me.user_id
    join private.areas ma on ma.code=ml.area
    join private.inventory i on i.edition=w.edition and i.code=w.code and i.user_id<>me.user_id
    join private.profiles h on h.user_id=i.user_id
    join private.profile_locations hl on hl.user_id=h.user_id
    join private.areas ha on ha.code=hl.area and ha.country=ma.country and ma.country<>'other'
    where (w.user_id,w.edition,w.code)=(p_user,p_edition,p_code)
      and (p_holder is null or i.user_id=p_holder) and i.quantity>i.reserved+1
      and me.active and h.active and me.alias is not null and h.alias is not null
      and me.terms_version=(select max(version) from private.terms) and h.terms_version=me.terms_version
      and private.collection_mode(i.user_id,i.edition)<>'missing'
      and private.needs_code(p_user,p_edition,p_code)
      and not exists(select from private.incoming_claims c where (c.receiver,c.edition,c.code)=(p_user,p_edition,p_code))
      and not exists(select from private.collector_blocks b
        where (b.blocker,b.blocked) in ((p_user,h.user_id),(h.user_id,p_user)))
  )
$$;

create function public.watch_sticker(p_owner uuid,p_edition text,p_code text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.community_actor(p_owner);
  perform from private.profiles where user_id=p_owner and active for update;
  if not found then raise exception 'Inactive account' using errcode='42501'; end if;
  if not exists(select from private.sticker_codes where edition=p_edition and code=p_code)
     or not private.needs_code(p_owner,p_edition,p_code)
  then raise exception 'Expected a missing sticker' using errcode='22023'; end if;
  if exists(select from private.sticker_watches where (user_id,edition,code)=(p_owner,p_edition,p_code))
    then return; end if;
  if (select count(*) from private.sticker_watches where user_id=p_owner and edition=p_edition)>=50
    then raise exception 'Watch limit reached' using errcode='PT429'; end if;
  -- Removing and immediately re-adding a watch must not reset its cooldown.
  insert into private.sticker_watches(user_id,edition,code,notified_at)
    select p_owner,p_edition,p_code,max(created_at) from private.notifications
    where user_id=p_owner and event='spare_available' and edition=p_edition and code=p_code;
end $$;

create function public.unwatch_sticker(p_owner uuid,p_edition text,p_code text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.trade_actor(p_owner);
  perform from private.profiles where user_id=p_owner for update;
  delete from private.sticker_watches where (user_id,edition,code)=(p_owner,p_edition,p_code);
end $$;

create function public.my_watches(p_owner uuid,p_edition text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform private.trade_actor(p_owner);
  return (select coalesce(jsonb_agg(jsonb_build_object('code',code,'available',
    private.watch_available(p_owner,p_edition,code,null)) order by created_at,code),'[]')
    from private.sticker_watches where user_id=p_owner and edition=p_edition);
end $$;

-- The revision is written after the whole collection change, including replacement
-- of missing lists and trade settlement. Never prune on a transient list deletion.
create function private.prune_watches() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='profiles' then
    delete from private.sticker_watches where user_id=new.user_id;
    delete from private.spare_queue where holder=new.user_id;
  else
    delete from private.sticker_watches where user_id=new.user_id
      and not private.needs_code(user_id,edition,code);
  end if;
  return null;
end $$;
create trigger prune_watches after insert or update on public.inventory_versions
  for each row execute function private.prune_watches();
create trigger forget_watches after update of active on private.profiles
  for each row when(not new.active) execute function private.prune_watches();

create function private.queue_spares() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    insert into private.spare_queue(edition,code,holder)
      select edition,code,user_id from added where quantity>reserved+1;
  else
    insert into private.spare_queue(edition,code,holder)
      select a.edition,a.code,a.user_id from added a join prior b using(user_id,edition,code)
      where a.quantity>a.reserved+1 and a.quantity-a.reserved>b.quantity-b.reserved;
  end if;
  return null;
end $$;
create trigger added_spares after insert on private.inventory referencing new table as added
  for each statement execute function private.queue_spares();
create trigger freed_spares after update on private.inventory referencing old table as prior new table as added
  for each statement execute function private.queue_spares();

-- Revealing previously hidden inventory is also a source of free spares.
create function private.reveal_spares() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.mode='missing' and (tg_op='DELETE' or new.mode<>'missing') then
    insert into private.spare_queue(edition,code,holder)
      select edition,code,user_id from private.inventory
      where user_id=old.user_id and edition=old.edition and quantity>reserved+1;
  end if;
  return null;
end $$;
create trigger reveal_spares after update or delete on private.collection_modes
  for each row execute function private.reveal_spares();

create function private.match_watches() returns integer
language plpgsql security definer set search_path='' as $$
declare
  batch bigint[];
  recipients uuid[];
  sent integer;
begin
  if not pg_try_advisory_xact_lock(20261222,1530) then return 0; end if;
  select array(select id from private.spare_queue order by id limit 1000) into batch;
  if cardinality(batch)=0 then return 0; end if;

  -- Serialize with collection writes, unwatch and erasure in profile order.
  perform from private.profiles p where p.user_id in (
    select w.user_id from private.spare_queue q join private.sticker_watches w using(edition,code)
    where q.id=any(batch)
  ) order by p.user_id for update;

  with drained as (
    delete from private.spare_queue where id=any(batch) returning edition,code,holder
  ), candidates as materialized (
    select w.user_id,w.edition,w.code,w.created_at
    from (select distinct edition,code from drained) changed
    join private.sticker_watches w using(edition,code)
    where (w.notified_at is null or w.notified_at<=now()-interval '168 hours')
      and exists(select from drained d where (d.edition,d.code)=(w.edition,w.code)
        and private.watch_available(w.user_id,w.edition,w.code,d.holder))
  ), ranked as (
    select c.*,row_number() over(partition by user_id order by created_at,edition,code) as rn
    from candidates c
  ), stamped as (
    update private.sticker_watches w set notified_at=now() from ranked r
    where (w.user_id,w.edition,w.code)=(r.user_id,r.edition,r.code)
      and r.rn <= 5-(select count(*) from private.notifications n where n.user_id=r.user_id
        and n.event='spare_available' and n.created_at>now()-interval '24 hours')
    returning w.user_id,w.edition,w.code
  ), alerts as (
    insert into private.notifications(user_id,event,edition,code)
      select user_id,'spare_available',edition,code from stamped returning user_id
  )
  select count(*),array_agg(distinct user_id) into sent,recipients from alerts;
  if sent>0 then perform private.bump_chat(recipients); end if;
  return sent;
end $$;

grant select(edition,code) on private.notifications to push_agent,sticker_messenger;

-- Older parsers reject an unknown event. PR 2 opts in on both reads and receipts.
create function public.my_notifications(p_owner uuid,p_before bigint,p_limit integer,p_watches boolean) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  v_actor uuid;
  v_limit integer := least(greatest(coalesce(p_limit,30),1),100);
begin
  v_actor := private.community_actor(p_owner);
  return (
    with page as (
      select n.* from private.notifications n
      where n.user_id=v_actor and (p_watches or n.event<>'spare_available') and (p_before is null or n.id<p_before)
      order by n.id desc limit v_limit+1
    )
    select jsonb_build_object(
      'unread',(select count(*) from private.notifications where user_id=v_actor and (p_watches or event<>'spare_available') and read_at is null),
      'hasMore',(select count(*)>v_limit from page),
      'items',coalesce((select jsonb_agg(jsonb_build_object(
          'id',x.id,'event',x.event,'tradeId',x.trade_id,'edition',coalesce(t.edition,x.edition),'code',x.code,
          'createdAt',x.created_at,'read',x.read_at is not null,
          'partner',case when p.user_id is not null then private.partner_json(p.user_id) end)
        order by x.id desc)
        from (select * from page order by id desc limit v_limit) x
        left join private.trades t on t.id=x.trade_id
        left join private.profiles p on p.user_id=x.partner and p.active and p.alias is not null),
        '[]'::jsonb)));
end $$;

-- Marks every row up to p_upto as read (all rows when null) and returns the unread count.
create function public.mark_notifications_read(p_owner uuid,p_upto bigint,p_watches boolean) returns integer
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
begin
  v_actor := private.community_actor(p_owner);
  update private.notifications set read_at=now()
    where user_id=v_actor and (p_watches or event<>'spare_available') and read_at is null and (p_upto is null or id<=p_upto);
  return (select count(*)::integer from private.notifications where user_id=v_actor and (p_watches or event<>'spare_available') and read_at is null);
end $$;

create or replace function public.my_notifications(p_owner uuid,p_before bigint default null,p_limit integer default 30)
returns jsonb language sql stable security definer set search_path='' as $$
  select public.my_notifications(p_owner,p_before,p_limit,false)
$$;
create or replace function public.mark_notifications_read(p_owner uuid,p_upto bigint default null)
returns integer language sql security definer set search_path='' as $$
  select public.mark_notifications_read(p_owner,p_upto,false)
$$;

create or replace function public.claim_push_deliveries(p_limit integer) returns jsonb
language sql security definer set search_path='' as $$
  with eligible as materialized (
    select n.id nid,s.id sid,n.trade_id,n.event,n.edition,n.code,s.endpoint,s.p256dh,s.auth,
      case when n.event in ('proposed','accepted','cancel_requested') then t.expires_at
        else n.created_at+interval '1 day' end deadline
    from private.notifications n
    join private.push_subscriptions s on s.user_id=n.user_id and s.created_at<=n.created_at
    join private.profiles p on p.user_id=n.user_id and p.active
    left join private.trades t on t.id=n.trade_id
    left join private.push_deliveries d on d.notification_id=n.id and d.subscription_id=s.id
    where n.read_at is null and n.created_at>now()-interval '1 day'
      and (d.status is null or (d.attempts<5 and (d.status='retry' or
          (d.status='claimed' and d.claimed_at<=now()-interval '10 minutes'))))
      and case n.event
        when 'spare_available' then private.watch_available(n.user_id,n.edition,n.code,null)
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
    'payload',case when event='spare_available' then
      jsonb_build_object('event',event,'edition',edition,'code',code,'notification_id',nid::text)
      else jsonb_build_object('event',event,'trade_id',trade_id,'notification_id',nid::text) end) order by nid),'[]')
  from claimed join eligible on notification_id=nid and subscription_id=sid;
$$;

grant create on schema private,public to sticker_watcher;
alter function private.watch_available(uuid,text,text,uuid) owner to sticker_watcher;
alter function private.prune_watches() owner to sticker_watcher;
alter function private.queue_spares() owner to sticker_watcher;
alter function private.reveal_spares() owner to sticker_watcher;
alter function private.match_watches() owner to sticker_watcher;
alter function public.watch_sticker(uuid,text,text) owner to sticker_watcher;
alter function public.unwatch_sticker(uuid,text,text) owner to sticker_watcher;
alter function public.my_watches(uuid,text) owner to sticker_watcher;
revoke create on schema private,public from sticker_watcher;
revoke all on function private.watch_available(uuid,text,text,uuid),
  private.prune_watches(),
  private.queue_spares(),
  private.reveal_spares(),
  private.match_watches(),
  public.watch_sticker(uuid,text,text),
  public.unwatch_sticker(uuid,text,text),
  public.my_watches(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.watch_sticker(uuid,text,text),
  public.unwatch_sticker(uuid,text,text),
  public.my_watches(uuid,text) to authenticated;
grant create on schema private,public to sticker_messenger;
alter function public.my_notifications(uuid,bigint,integer,boolean) owner to sticker_messenger;
alter function public.mark_notifications_read(uuid,bigint,boolean) owner to sticker_messenger;
alter function public.my_notifications(uuid,bigint,integer) owner to sticker_messenger;
alter function public.mark_notifications_read(uuid,bigint) owner to sticker_messenger;
revoke create on schema private,public from sticker_messenger;
revoke all on function public.my_notifications(uuid,bigint,integer,boolean),
  public.mark_notifications_read(uuid,bigint,boolean),
  public.my_notifications(uuid,bigint,integer),
  public.mark_notifications_read(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.my_notifications(uuid,bigint,integer,boolean),
  public.mark_notifications_read(uuid,bigint,boolean),
  public.my_notifications(uuid,bigint,integer),
  public.mark_notifications_read(uuid,bigint) to authenticated;
grant create on schema private,public to push_agent;
alter function public.claim_push_deliveries(integer) owner to push_agent;
revoke create on schema private,public from push_agent;
revoke all on function public.claim_push_deliveries(integer) from public,anon,authenticated,service_role;
grant execute on function public.claim_push_deliveries(integer) to service_role;

grant execute on function private.watch_available(uuid,text,text,uuid) to push_agent;
grant execute on function private.match_watches() to current_user;
revoke sticker_watcher,sticker_messenger,push_agent from current_user;

do $$ begin
  if not exists(select from pg_available_extensions where name='pg_cron') then return; end if;
  create extension if not exists pg_cron;
  perform cron.schedule('sticker-watch','*/5 * * * *','select private.match_watches()');
end $$;
