-- Friend requests become follows. Owner decision of 25 December 2026. The stored pair
-- stays: a row without accepted_at means requested_by follows the other collector, and a
-- row with it means they follow each other, which opens the chat as a friendship did.
-- - remove_friend on a mutual pair ends only the caller's follow. It used to end both.
-- - A collector may start 50 follows a day and hold 500 unanswered ones (was 20 and 50).
-- - my_friends returns at most 500 names per list, the most that clients accept.
-- - The same follow notifies once a day, so repeating it cannot flood the other side.
-- Compatible with installed clients: same names, arguments, states and events. They show
-- the other side of an ended mutual follow as a request.
-- Rollback: create or replace request_friend, remove_friend and my_friends from
-- 20261216000600_chat.sql and notify_friendship from 20261217600000_notifications.sql,
-- then revoke update(requested_by,requested_at) on private.friendships from
-- sticker_messenger. No stored data needs a change.
grant update(requested_by,requested_at) on private.friendships to sticker_messenger;

-- The functions belong to sticker_messenger. Replacing them keeps owner and grants.
grant sticker_messenger to current_user;
grant create on schema public,private to sticker_messenger;

create or replace function public.request_friend(p_owner uuid,p_partner uuid) returns text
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
        where requested_by=v_actor and requested_at>now()-interval '1 day')>=50
    then raise exception 'Daily follow limit' using errcode='PT429'; end if;
    if (select count(*) from private.friendships where requested_by=v_actor and accepted_at is null)>=500
    then raise exception 'Too many follows' using errcode='PT429'; end if;
  end if;
  insert into private.friendships as f(user_a,user_b,requested_by)
    values (least(v_actor,v_partner),greatest(v_actor,v_partner),v_actor)
  on conflict (user_a,user_b) do update set accepted_at=now()
    where f.requested_by<>v_actor and f.accepted_at is null;
  perform private.bump_chat(array[v_actor,v_partner]);
  return private.friend_state(v_actor,v_partner);
end $$;

-- Mutual: the partner keeps following me. Otherwise: ends my follow or removes a follower.
create or replace function public.remove_friend(p_owner uuid,p_partner uuid) returns void
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_partner uuid;
begin
  v_actor := private.community_actor(p_owner);
  v_partner := private.chat_partner(v_actor,p_partner);
  update private.friendships set accepted_at=null,requested_by=v_partner,
      requested_at=case when requested_by=v_partner then requested_at else accepted_at end
    where (user_a,user_b)=(least(v_actor,v_partner),greatest(v_actor,v_partner))
      and accepted_at is not null;
  if not found then
    delete from private.friendships
      where (user_a,user_b)=(least(v_actor,v_partner),greatest(v_actor,v_partner));
  end if;
  if found then perform private.bump_chat(array[v_actor,v_partner]); end if;
end $$;

create or replace function public.my_friends(p_owner uuid) returns jsonb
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
    ), ranked as (
      select m.*,p.alias,row_number() over (partition by m.state order by m.since desc,m.other) n
      from mine m join private.profiles p on p.user_id=m.other and p.active and p.alias is not null
    ), visible as (select * from ranked where n<=500)
    select jsonb_build_object(
      'friends',coalesce((select jsonb_agg(private.partner_json(other)||jsonb_build_object('since',since)
        order by lower(alias),other) from visible where state='friends'),'[]'::jsonb),
      'incoming',coalesce((select jsonb_agg(private.partner_json(other)||jsonb_build_object('since',since)
        order by since desc,other) from visible where state='incoming'),'[]'::jsonb),
      'outgoing',coalesce((select jsonb_agg(private.partner_json(other)||jsonb_build_object('since',since)
        order by since desc,other) from visible where state='outgoing'),'[]'::jsonb)));
end $$;

create or replace function private.notify_friendship() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_other uuid := case when new.requested_by=new.user_a then new.user_b else new.user_a end;
  v_event text;
  v_to uuid;
  v_from uuid;
begin
  if tg_op='INSERT' and new.accepted_at is null then
    v_event := 'friend_request'; v_to := v_other; v_from := new.requested_by;
  elsif tg_op='UPDATE' and old.accepted_at is null and new.accepted_at is not null then
    v_event := 'friend_accepted'; v_to := new.requested_by; v_from := v_other;
  else return null; end if;
  if not exists(select from private.notifications n where n.user_id=v_to and n.event=v_event
      and n.partner=v_from and n.created_at>now()-interval '1 day') then
    perform private.add_notification(v_to,v_event,v_from,null);
  end if;
  return null;
end $$;

revoke create on schema public,private from sticker_messenger;
revoke sticker_messenger from current_user;
