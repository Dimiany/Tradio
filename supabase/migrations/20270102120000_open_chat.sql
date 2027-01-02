-- Any two collectors can message each other. Owner decision of 2 January 2027. Until now
-- a chat needed a trade between them or a mutual follow.
-- A block in either direction and an inactive partner still close it. The limits of
-- 20 messages a minute and 300 a day, reports and the 90-day deletion stay as they are.
-- New limit against spam: a collector writes to at most 10 people in 24 hours who have not
-- answered. People who wrote back, trade partners and mutual follows do not count.
-- Additive: installed clients read canSend, which is now true for these pairs, and show
-- their message for PT429 at the new limit.
-- Rollback: restore private.chat_status and public.send_message with CREATE OR REPLACE
-- from 20261216000600, then drop function private.unanswered_chat(uuid,uuid).
-- No stored data changes; conversations started meanwhile stay readable.

-- 'open' or 'unavailable' (block or inactive partner). Owner and grants stay as they are.
create or replace function private.chat_status(p_me uuid,p_other uuid) returns text
language sql stable security invoker set search_path='' as $$
  select case
    when exists(select from private.collector_blocks b
        where (b.blocker,b.blocked) in ((p_me,p_other),(p_other,p_me)))
      or not exists(select from private.profiles where user_id=p_other and active and alias is not null)
    then 'unavailable'
    else 'open' end;
$$;

-- Nothing connects the pair but my own messages: no answer, trade or mutual follow.
create function private.unanswered_chat(p_me uuid,p_other uuid) returns boolean
language sql stable security invoker set search_path='' as $$
  select not exists(select from private.friendships f
      where (f.user_a,f.user_b)=(least(p_me,p_other),greatest(p_me,p_other)) and f.accepted_at is not null)
    and not exists(select from private.trades t
      where (t.proposer=p_me and t.recipient=p_other) or (t.proposer=p_other and t.recipient=p_me))
    and not exists(select from private.messages m join private.conversations c on c.id=m.conversation_id
      where (c.user_a,c.user_b)=(least(p_me,p_other),greatest(p_me,p_other))
        and m.sender=p_other and m.kind='text');
$$;
revoke all on function private.unanswered_chat(uuid,uuid) from public,anon,authenticated;
grant execute on function private.unanswered_chat(uuid,uuid) to sticker_messenger;

-- Owner, signature and grants stay as they are.
grant sticker_messenger to current_user;
create or replace function public.send_message(p_owner uuid,p_partner uuid,p_client_id uuid,p_body text)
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
  -- The sender's lock above makes this count exact.
  if private.unanswered_chat(v_actor,v_partner) and (
      select count(*) from (
        select distinct case when c.user_a=v_actor then c.user_b else c.user_a end other
        from private.messages m join private.conversations c on c.id=m.conversation_id
        where m.sender=v_actor and m.kind='text' and m.created_at>now()-interval '1 day') w
      where w.other<>v_partner and private.unanswered_chat(v_actor,w.other))>=10
  then raise exception 'New chat limit' using errcode='PT429'; end if;
  v_id := private.post_message(v_actor,v_partner,v_actor,'text',v_body,p_client_id,null);
  return (select private.message_json(m,v_actor) from private.messages m where m.id=v_id);
end $$;
revoke sticker_messenger from current_user;
