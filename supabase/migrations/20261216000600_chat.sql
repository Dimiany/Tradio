-- Sprint 8. In-app chat between collectors who trade or are friends.
-- Product decisions of 16 December 2026:
-- - A pair may chat once a trade proposal exists between them or they are friends.
-- - The chat stays open after a trade closes. A block in either direction closes it.
-- - Text only, 1 to 1000 characters, at most 20 messages a minute and 300 a day.
-- - Phone numbers and emails are allowed. Clients show a warning instead of filtering.
-- - Messages are deleted 90 days after they are sent, unless the pair has an open
--   trade, an open trade report or an open message report.
-- One conversation per pair. Trade events appear in it as system messages.

create table private.friendships (
  user_a uuid not null references private.profiles on delete cascade,
  user_b uuid not null references private.profiles on delete cascade,
  requested_by uuid not null,
  requested_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_a,user_b),
  check (user_a<user_b),
  check (requested_by in (user_a,user_b))
);
create index friendships_b on private.friendships(user_b,user_a);
create index friendships_requests on private.friendships(requested_by,requested_at);

-- Read markers are message IDs. A sender has read everything up to their own message.
create table private.conversations (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references private.profiles on delete cascade,
  user_b uuid not null references private.profiles on delete cascade,
  a_read bigint not null default 0,
  b_read bigint not null default 0,
  last_message_at timestamptz,
  unique (user_a,user_b),
  check (user_a<user_b)
);
create index conversations_b on private.conversations(user_b,user_a);

create table private.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references private.conversations on delete cascade,
  sender uuid references private.profiles on delete cascade,
  kind text not null check (kind in ('text','system')),
  body text not null,
  client_id uuid,
  trade_id uuid references private.trades on delete set null,
  created_at timestamptz not null default now(),
  hidden_at timestamptz,
  unique (sender,client_id),
  -- Line breaks are allowed. Other control characters are not.
  check (kind='system' or (sender is not null and client_id is not null and trade_id is null
    and char_length(body) between 1 and 1000 and body=btrim(body,E' \n')
    and body !~ '[\x01-\x09\x0b-\x1f\x7f]')),
  -- System messages carry an event code that clients translate.
  check (kind='text' or (client_id is null and body in ('proposed','accepted','rejected','withdrawn',
    'cancel_requested','cancelled','confirmed','completed','expired','reported')))
);
create index messages_conversation on private.messages(conversation_id,id);
create index messages_sender on private.messages(sender,created_at) where kind='text';
create index messages_created on private.messages(created_at);

-- The report keeps a copy of the text, so moderators can read it after the message is purged.
create table private.message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id bigint references private.messages on delete set null,
  conversation_id uuid references private.conversations on delete set null,
  reporter uuid not null references private.profiles on delete cascade,
  reported uuid references private.profiles on delete set null,
  reason text not null check (reason in ('spam','abuse','scam','other')),
  body text not null,
  status text not null default 'open' check (status in ('open','resolved')),
  resolution text check (resolution in ('dismissed','hidden')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index message_reports_open on private.message_reports(message_id,reporter) where status='open';
create index message_reports_conversation on private.message_reports(conversation_id) where status='open';

-- Realtime carries only this per-user counter. Clients refetch through the RPCs.
create table public.chat_versions (
  user_id uuid primary key references private.profiles on delete cascade,
  revision bigint not null check (revision>0)
);

alter table private.friendships enable row level security;
alter table private.conversations enable row level security;
alter table private.messages enable row level security;
alter table private.message_reports enable row level security;
alter table public.chat_versions enable row level security;
revoke all on private.friendships,private.conversations,private.messages,private.message_reports,
  public.chat_versions from public,anon,authenticated;
grant select on public.chat_versions to authenticated;
create policy own_chat_version on public.chat_versions for select to authenticated
  using(user_id=(select auth.uid()) and exists(select from private.profiles where user_id=(select auth.uid())));
alter publication supabase_realtime add table public.chat_versions;

-- Only the chat functions run as this non-login, non-bypass role.
create role sticker_messenger nologin noinherit;
grant usage on schema public,private,auth to sticker_messenger;
grant execute on function auth.uid() to sticker_messenger;
grant select(user_id,match_id,active,alias,avatar,terms_version,email_verified_at)
  on private.profiles to sticker_messenger;
grant select on private.terms to sticker_messenger;
grant select,insert on private.collector_blocks to sticker_messenger;
grant select(id,proposer,recipient,state) on private.trades to sticker_messenger;
grant select(trade_id,status) on private.trade_reports to sticker_messenger;
grant select,insert,update(accepted_at),delete on private.friendships to sticker_messenger;
grant select,insert,update(a_read,b_read,last_message_at) on private.conversations to sticker_messenger;
grant select,insert,update(hidden_at),delete on private.messages to sticker_messenger;
grant select,insert,update(status,resolution,resolved_at) on private.message_reports to sticker_messenger;
grant select,insert,update(revision) on public.chat_versions to sticker_messenger;
create policy chat_profiles on private.profiles for select to sticker_messenger using (true);
create policy chat_terms on private.terms for select to sticker_messenger using (true);
create policy chat_blocks on private.collector_blocks for select to sticker_messenger using (true);
create policy chat_block on private.collector_blocks for insert to sticker_messenger
  with check (blocker=(select auth.uid()));
create policy chat_trades on private.trades for select to sticker_messenger using (true);
create policy chat_trade_reports on private.trade_reports for select to sticker_messenger using (true);
create policy chat_friendships on private.friendships to sticker_messenger using (true) with check (true);
create policy chat_conversations on private.conversations to sticker_messenger using (true) with check (true);
create policy chat_messages on private.messages to sticker_messenger using (true) with check (true);
create policy chat_reports on private.message_reports to sticker_messenger using (true) with check (true);
create policy chat_versions on public.chat_versions to sticker_messenger using (true) with check (true);
grant execute on function private.trade_actor(uuid),private.community_actor(uuid) to sticker_messenger;

-- Helpers. They run with the privileges of the calling chat function.
create function private.bump_chat(p_users uuid[]) returns void
language sql security invoker set search_path='' as $$
  insert into public.chat_versions as v(user_id,revision)
    select u,1 from unnest(p_users) u order by u
  on conflict (user_id) do update set revision=v.revision+1;
$$;

-- 'open', 'closed' (no trade and not friends) or 'unavailable' (block or inactive partner).
create function private.chat_status(p_me uuid,p_other uuid) returns text
language sql stable security invoker set search_path='' as $$
  select case
    when exists(select from private.collector_blocks b
        where (b.blocker,b.blocked) in ((p_me,p_other),(p_other,p_me)))
      or not exists(select from private.profiles where user_id=p_other and active and alias is not null)
    then 'unavailable'
    when exists(select from private.friendships f
        where (f.user_a,f.user_b)=(least(p_me,p_other),greatest(p_me,p_other)) and f.accepted_at is not null)
      or exists(select from private.trades t
        where (t.proposer=p_me and t.recipient=p_other) or (t.proposer=p_other and t.recipient=p_me))
    then 'open'
    else 'closed' end;
$$;

-- 'none', 'friends', 'outgoing' (I asked) or 'incoming' (they asked).
create function private.friend_state(p_me uuid,p_other uuid) returns text
language sql stable security invoker set search_path='' as $$
  select coalesce((select case when f.accepted_at is not null then 'friends'
      when f.requested_by=p_me then 'outgoing' else 'incoming' end
    from private.friendships f where (f.user_a,f.user_b)=(least(p_me,p_other),greatest(p_me,p_other))),'none');
$$;

-- Resolves an opaque collector ID. Collectors I blocked are hidden from me.
create function private.chat_partner(p_actor uuid,p_partner uuid) returns uuid
language plpgsql stable security invoker set search_path='' as $$
declare
  v_user uuid;
begin
  select p.user_id into v_user from private.profiles p
    where p.match_id=p_partner and p.active and p.alias is not null and p.user_id<>p_actor
      and not exists(select from private.collector_blocks b where b.blocker=p_actor and b.blocked=p.user_id);
  if v_user is null then raise exception 'Collector not found' using errcode='PT404'; end if;
  return v_user;
end $$;

create function private.partner_json(p_user uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('id',p.match_id,'alias',p.alias,'avatar',p.avatar,
    'verified',p.email_verified_at is not null)
  from private.profiles p where p.user_id=p_user;
$$;

create function private.message_json(m private.messages,p_viewer uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('id',m.id,'kind',m.kind,
    'from',case when m.sender is null then 'system' when m.sender=p_viewer then 'me' else 'partner' end,
    'body',case when m.hidden_at is null then m.body end,'hidden',m.hidden_at is not null,
    'tradeId',m.trade_id,'createdAt',m.created_at,
    'clientId',case when m.sender=p_viewer and m.kind='text' then m.client_id end);
$$;

create function private.unread_total(p_user uuid) returns integer
language sql stable security invoker set search_path='' as $$
  select count(*)::integer from private.conversations c
  join private.messages m on m.conversation_id=c.id
  where p_user in (c.user_a,c.user_b)
    and m.id>case when c.user_a=p_user then c.a_read else c.b_read end
    and m.sender is distinct from p_user and m.hidden_at is null
    and not exists(select from private.collector_blocks b
      where b.blocker=p_user and b.blocked=case when c.user_a=p_user then c.user_b else c.user_a end);
$$;

-- Lock order: conversation, then both chat counters by user ID.
create function private.post_message(p_x uuid,p_y uuid,p_sender uuid,p_kind text,p_body text,
  p_client uuid,p_trade uuid) returns bigint
language plpgsql security invoker set search_path='' as $$
declare
  v_conversation uuid;
  v_id bigint;
begin
  insert into private.conversations(user_a,user_b) values (least(p_x,p_y),greatest(p_x,p_y))
    on conflict (user_a,user_b) do nothing;
  select id into v_conversation from private.conversations
    where user_a=least(p_x,p_y) and user_b=greatest(p_x,p_y) for update;
  insert into private.messages(conversation_id,sender,kind,body,client_id,trade_id)
    values (v_conversation,p_sender,p_kind,p_body,p_client,p_trade) returning id into v_id;
  update private.conversations set last_message_at=now(),
    a_read=case when p_sender=user_a then v_id else a_read end,
    b_read=case when p_sender=user_b then v_id else b_read end
  where id=v_conversation;
  perform private.bump_chat(array[p_x,p_y]);
  return v_id;
end $$;

revoke all on function private.bump_chat(uuid[]),private.chat_status(uuid,uuid),
  private.friend_state(uuid,uuid),private.chat_partner(uuid,uuid),private.partner_json(uuid),
  private.message_json(private.messages,uuid),private.unread_total(uuid),
  private.post_message(uuid,uuid,uuid,text,text,uuid,uuid)
  from public,anon,authenticated;
grant execute on function private.bump_chat(uuid[]),private.chat_status(uuid,uuid),
  private.friend_state(uuid,uuid),private.chat_partner(uuid,uuid),private.partner_json(uuid),
  private.message_json(private.messages,uuid),private.unread_total(uuid),
  private.post_message(uuid,uuid,uuid,text,text,uuid,uuid)
  to sticker_messenger;

-- Messages. A retry with the same client ID returns the stored message, even if the
-- chat closed in between. Each sender's messages are serialised, so limits are exact.
create function public.send_message(p_owner uuid,p_partner uuid,p_client_id uuid,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_partner uuid;
  v_body text;
  v_prior private.messages;
  v_id bigint;
begin
  v_actor := private.community_actor(p_owner);
  if p_client_id is null then raise exception 'Missing client ID' using errcode='22023'; end if;
  v_body := btrim(coalesce(p_body,''),E' \n');
  if char_length(v_body) not between 1 and 1000 or v_body ~ '[\x01-\x09\x0b-\x1f\x7f]'
  then raise exception 'Write 1 to 1000 characters' using errcode='22023'; end if;
  v_partner := private.chat_partner(v_actor,p_partner);
  perform pg_advisory_xact_lock(hashtextextended('chat:'||v_actor::text,0));
  select * into v_prior from private.messages where sender=v_actor and client_id=p_client_id;
  if found then
    if v_prior.body is distinct from v_body or v_prior.conversation_id is distinct from
      (select id from private.conversations where user_a=least(v_actor,v_partner) and user_b=greatest(v_actor,v_partner))
    then raise exception 'Client ID reused for a different message' using errcode='22023'; end if;
    return private.message_json(v_prior,v_actor);
  end if;
  if private.chat_status(v_actor,v_partner)<>'open'
  then raise exception 'Chat unavailable' using errcode='PT409'; end if;
  if (select count(*) from private.messages
        where sender=v_actor and kind='text' and created_at>now()-interval '1 minute')>=20
    or (select count(*) from private.messages
        where sender=v_actor and kind='text' and created_at>now()-interval '1 day')>=300
  then raise exception 'Message limit' using errcode='PT429'; end if;
  v_id := private.post_message(v_actor,v_partner,v_actor,'text',v_body,p_client_id,null);
  return (select private.message_json(m,v_actor) from private.messages m where m.id=v_id);
end $$;

-- Newest first, pages of up to 100. Pass the oldest ID seen as p_before for older messages.
create function public.chat_messages(p_owner uuid,p_partner uuid,p_before bigint default null,
  p_limit integer default 50) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  v_actor uuid;
  v_partner uuid;
  v_conversation uuid;
  v_rows jsonb;
  v_oldest bigint;
begin
  v_actor := private.community_actor(p_owner);
  if p_limit is null or p_limit not between 1 and 100
  then raise exception 'Invalid page size' using errcode='22023'; end if;
  v_partner := private.chat_partner(v_actor,p_partner);
  select id into v_conversation from private.conversations
    where user_a=least(v_actor,v_partner) and user_b=greatest(v_actor,v_partner);
  select coalesce(jsonb_agg(private.message_json(m,v_actor) order by m.id desc),'[]'::jsonb),min(m.id)
    into v_rows,v_oldest
  from private.messages m where m.id in (
    select id from private.messages where conversation_id=v_conversation
      and (p_before is null or id<p_before) order by id desc limit p_limit);
  return jsonb_build_object('partner',private.partner_json(v_partner),
    'friend',private.friend_state(v_actor,v_partner),
    'canSend',private.chat_status(v_actor,v_partner)='open',
    'messages',v_rows,
    'hasMore',exists(select from private.messages where conversation_id=v_conversation and id<v_oldest));
end $$;

-- Up to 100 conversations, most recent first, with unread counts.
create function public.chat_conversations(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  v_actor uuid;
begin
  v_actor := private.community_actor(p_owner);
  return jsonb_build_object('unread',private.unread_total(v_actor),
    'conversations',coalesce((select jsonb_agg(x.item order by x.at desc,x.n) from (
      select c.last_message_at at,row_number() over (order by c.last_message_at desc,c.id) n,
        jsonb_build_object('partner',private.partner_json(o.other),
          'friend',private.friend_state(v_actor,o.other),
          'canSend',private.chat_status(v_actor,o.other)='open',
          'unread',(select count(*) from private.messages m where m.conversation_id=c.id
            and m.id>o.mine and m.sender is distinct from v_actor and m.hidden_at is null),
          'last',(select private.message_json(m,v_actor) from private.messages m
            where m.conversation_id=c.id order by m.id desc limit 1)) item
      from private.conversations c
      cross join lateral (select case when c.user_a=v_actor then c.user_b else c.user_a end other,
        case when c.user_a=v_actor then c.a_read else c.b_read end mine) o
      join private.profiles p on p.user_id=o.other and p.active and p.alias is not null
      where v_actor in (c.user_a,c.user_b) and c.last_message_at is not null
        and not exists(select from private.collector_blocks b where b.blocker=v_actor and b.blocked=o.other)
      order by c.last_message_at desc,c.id limit 100) x),'[]'::jsonb));
end $$;

-- Marks messages up to p_until (default: all) as read. Returns my total unread count.
create function public.mark_chat_read(p_owner uuid,p_partner uuid,p_until bigint default null)
returns integer language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_partner uuid;
  v_until bigint;
begin
  v_actor := private.community_actor(p_owner);
  v_partner := private.chat_partner(v_actor,p_partner);
  select max(m.id) into v_until from private.messages m join private.conversations c on c.id=m.conversation_id
    where c.user_a=least(v_actor,v_partner) and c.user_b=greatest(v_actor,v_partner)
      and (p_until is null or m.id<=p_until);
  if v_until is not null then
    update private.conversations set
      a_read=case when user_a=v_actor then greatest(a_read,v_until) else a_read end,
      b_read=case when user_b=v_actor then greatest(b_read,v_until) else b_read end
    where user_a=least(v_actor,v_partner) and user_b=greatest(v_actor,v_partner);
    -- My other devices refresh their badges.
    perform private.bump_chat(array[v_actor]);
  end if;
  return private.unread_total(v_actor);
end $$;

create function public.report_message(p_owner uuid,p_message bigint,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_message private.messages;
begin
  v_actor := private.community_actor(p_owner);
  select m.* into v_message from private.messages m join private.conversations c on c.id=m.conversation_id
    where m.id=p_message and v_actor in (c.user_a,c.user_b) and m.kind='text' and m.sender<>v_actor;
  if not found then raise exception 'Message not found' using errcode='PT404'; end if;
  if p_reason is null or p_reason not in ('spam','abuse','scam','other')
  then raise exception 'Choose a report reason' using errcode='22023'; end if;
  insert into private.message_reports(message_id,conversation_id,reporter,reported,reason,body)
    values (v_message.id,v_message.conversation_id,v_actor,v_message.sender,p_reason,v_message.body)
    on conflict (message_id,reporter) where status='open' do nothing;
end $$;

-- Friends. Asking someone who already asked me accepts their request.
create function public.request_friend(p_owner uuid,p_partner uuid) returns text
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_partner uuid;
begin
  v_actor := private.community_actor(p_owner);
  v_partner := private.chat_partner(v_actor,p_partner);
  if private.chat_status(v_actor,v_partner)='unavailable'
  then raise exception 'Collector unavailable' using errcode='PT409'; end if;
  if not exists(select from private.friendships
      where (user_a,user_b)=(least(v_actor,v_partner),greatest(v_actor,v_partner))) then
    if (select count(*) from private.friendships
        where requested_by=v_actor and requested_at>now()-interval '1 day')>=20
    then raise exception 'Daily friend request limit' using errcode='PT429'; end if;
    if (select count(*) from private.friendships where requested_by=v_actor and accepted_at is null)>=50
    then raise exception 'Too many pending friend requests' using errcode='PT429'; end if;
  end if;
  insert into private.friendships as f(user_a,user_b,requested_by)
    values (least(v_actor,v_partner),greatest(v_actor,v_partner),v_actor)
  on conflict (user_a,user_b) do update set accepted_at=now()
    where f.requested_by<>v_actor and f.accepted_at is null;
  perform private.bump_chat(array[v_actor,v_partner]);
  return private.friend_state(v_actor,v_partner);
end $$;

-- Declines, withdraws or ends a friendship.
create function public.remove_friend(p_owner uuid,p_partner uuid) returns void
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_partner uuid;
begin
  v_actor := private.community_actor(p_owner);
  v_partner := private.chat_partner(v_actor,p_partner);
  delete from private.friendships where (user_a,user_b)=(least(v_actor,v_partner),greatest(v_actor,v_partner));
  if found then perform private.bump_chat(array[v_actor,v_partner]); end if;
end $$;

create function public.my_friends(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  v_actor uuid;
begin
  v_actor := private.community_actor(p_owner);
  return (
    with mine as (
      select case when f.user_a=v_actor then f.user_b else f.user_a end other,
        private.friend_state(v_actor,case when f.user_a=v_actor then f.user_b else f.user_a end) state,
        coalesce(f.accepted_at,f.requested_at) since
      from private.friendships f where v_actor in (f.user_a,f.user_b)
    ), visible as (
      select m.*,p.alias from mine m join private.profiles p on p.user_id=m.other and p.active and p.alias is not null
    )
    select jsonb_build_object(
      'friends',coalesce((select jsonb_agg(private.partner_json(other)||jsonb_build_object('since',since)
        order by lower(alias),other) from visible where state='friends'),'[]'::jsonb),
      'incoming',coalesce((select jsonb_agg(private.partner_json(other)||jsonb_build_object('since',since)
        order by since desc,other) from visible where state='incoming'),'[]'::jsonb),
      'outgoing',coalesce((select jsonb_agg(private.partner_json(other)||jsonb_build_object('since',since)
        order by since desc,other) from visible where state='outgoing'),'[]'::jsonb)));
end $$;

-- Blocking closes the chat, ends any friendship and cancels open proposals.
create function public.block_collector(p_owner uuid,p_partner uuid) returns void
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_partner uuid;
begin
  v_actor := private.community_actor(p_owner);
  v_partner := private.chat_partner(v_actor,p_partner);
  insert into private.collector_blocks(blocker,blocked) values (v_actor,v_partner) on conflict do nothing;
end $$;

create function private.end_blocked_friendship() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from private.friendships
    where (user_a,user_b)=(least(new.blocker,new.blocked),greatest(new.blocker,new.blocked));
  perform private.bump_chat(array[new.blocker,new.blocked]);
  return null;
end $$;
create trigger end_blocked_friendship after insert on private.collector_blocks
  for each row execute function private.end_blocked_friendship();

-- Trade events and reports appear in the pair's conversation.
create function private.post_trade_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_row jsonb := to_jsonb(new);
  v_proposer uuid;
  v_recipient uuid;
begin
  select proposer,recipient into v_proposer,v_recipient from private.trades where id=new.trade_id;
  -- trade_events carry actor and to_state. trade_reports carry reporter.
  perform private.post_message(v_proposer,v_recipient,
    coalesce(v_row->>'actor',v_row->>'reporter')::uuid,'system',
    coalesce(v_row->>'to_state','reported'),null,new.trade_id);
  return null;
end $$;
create trigger post_trade_event after insert on private.trade_events
  for each row execute function private.post_trade_event();
create trigger post_trade_report after insert on private.trade_reports
  for each row execute function private.post_trade_event();

-- Moderators resolve message reports from the SQL console until an admin interface exists.
create function private.resolve_message_report(p_report uuid,p_outcome text) returns text
language plpgsql security definer set search_path='' as $$
declare
  v_report private.message_reports;
begin
  if p_outcome is null or p_outcome not in ('dismissed','hidden')
  then raise exception 'Unknown outcome' using errcode='22023'; end if;
  select * into v_report from private.message_reports where id=p_report and status='open' for update;
  if not found then raise exception 'Open report not found' using errcode='PT404'; end if;
  if p_outcome='hidden' and v_report.message_id is not null then
    update private.messages set hidden_at=coalesce(hidden_at,now()) where id=v_report.message_id;
    perform private.bump_chat(array[user_a,user_b]) from private.conversations where id=v_report.conversation_id;
  end if;
  -- Every open report about the same message closes with the same outcome.
  update private.message_reports set status='resolved',resolution=p_outcome,resolved_at=now()
    where status='open' and (id=p_report or message_id=v_report.message_id);
  return p_outcome;
end $$;

-- For a scheduled job, next to private.expire_trades().
create function private.purge_messages() returns integer
language plpgsql security definer set search_path='' as $$
declare
  v_count integer;
begin
  delete from private.messages m using private.conversations c
  where c.id=m.conversation_id and m.created_at<now()-interval '90 days'
    and not exists(select from private.trades t where t.state in ('proposed','accepted')
      and ((t.proposer=c.user_a and t.recipient=c.user_b) or (t.proposer=c.user_b and t.recipient=c.user_a)))
    and not exists(select from private.trade_reports r join private.trades t on t.id=r.trade_id
      where r.status='open'
        and ((t.proposer=c.user_a and t.recipient=c.user_b) or (t.proposer=c.user_b and t.recipient=c.user_a)))
    and not exists(select from private.message_reports r where r.conversation_id=c.id and r.status='open');
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Accounts with open trades, trade reports or message reports cannot be deleted.
create or replace function private.guard_account_deletion() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select from private.trades where old.user_id in (proposer,recipient) and state in ('proposed','accepted'))
    or exists(select from private.trade_reports r join private.trades t on t.id=r.trade_id
      where r.status='open' and old.user_id in (t.proposer,t.recipient))
    or exists(select from private.message_reports r where r.status='open' and old.user_id in (r.reporter,r.reported))
  then raise exception 'Resolve pending trades and reports before deleting the account' using errcode='PT409'; end if;
  return old;
end $$;

grant sticker_messenger to current_user;
grant create on schema public,private to sticker_messenger;
alter function public.send_message(uuid,uuid,uuid,text) owner to sticker_messenger;
alter function public.chat_messages(uuid,uuid,bigint,integer) owner to sticker_messenger;
alter function public.chat_conversations(uuid) owner to sticker_messenger;
alter function public.mark_chat_read(uuid,uuid,bigint) owner to sticker_messenger;
alter function public.report_message(uuid,bigint,text) owner to sticker_messenger;
alter function public.request_friend(uuid,uuid) owner to sticker_messenger;
alter function public.remove_friend(uuid,uuid) owner to sticker_messenger;
alter function public.my_friends(uuid) owner to sticker_messenger;
alter function public.block_collector(uuid,uuid) owner to sticker_messenger;
alter function private.end_blocked_friendship() owner to sticker_messenger;
alter function private.post_trade_event() owner to sticker_messenger;
alter function private.resolve_message_report(uuid,text) owner to sticker_messenger;
alter function private.purge_messages() owner to sticker_messenger;
revoke create on schema public,private from sticker_messenger;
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
-- The migration role runs moderation and the scheduled purge.
grant execute on function private.resolve_message_report(uuid,text),private.purge_messages() to current_user;
-- Drop the temporary membership last: on hosted Postgres the migration role is not a
-- superuser and can grant or revoke on these functions only while it is a member.
revoke sticker_messenger from current_user;
