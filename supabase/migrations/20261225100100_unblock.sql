-- A collector sees whom they blocked and can undo it. Unblocking restores contact
-- only: the friendship and the proposals that the block ended stay ended.
-- Additive: installed clients do not call these functions.
-- Rollback after restoring the previous client: grant sticker_messenger to current_user,
-- drop function public.my_blocks(uuid), public.unblock_collector(uuid,uuid), drop policy
-- chat_unblock on private.collector_blocks, revoke delete on private.collector_blocks from
-- sticker_messenger, revoke sticker_messenger from current_user. Blocks are not changed.
grant delete on private.collector_blocks to sticker_messenger;
create policy chat_unblock on private.collector_blocks for delete to sticker_messenger
  using (blocker=(select private.request_uid()));

create function public.my_blocks(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  v_actor uuid;
begin
  v_actor := private.community_actor(p_owner);
  return coalesce((select jsonb_agg(private.partner_json(p.user_id) order by lower(p.alias),p.match_id)
    from private.collector_blocks b join private.profiles p on p.user_id=b.blocked
    where b.blocker=v_actor and p.alias is not null),'[]'::jsonb);
end $$;

-- Repeating it, or naming someone who is not blocked, changes nothing.
create function public.unblock_collector(p_owner uuid,p_partner uuid) returns void
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_blocked uuid;
begin
  v_actor := private.community_actor(p_owner);
  delete from private.collector_blocks b using private.profiles p
    where b.blocker=v_actor and p.match_id=p_partner and b.blocked=p.user_id
    returning b.blocked into v_blocked;
  if v_blocked is not null then perform private.bump_chat(array[v_actor,v_blocked]); end if;
end $$;

grant sticker_messenger to current_user;
grant create on schema public to sticker_messenger;
alter function public.my_blocks(uuid) owner to sticker_messenger;
alter function public.unblock_collector(uuid,uuid) owner to sticker_messenger;
revoke create on schema public from sticker_messenger;
revoke all on function public.my_blocks(uuid),public.unblock_collector(uuid,uuid)
  from public,anon,authenticated;
grant execute on function public.my_blocks(uuid),public.unblock_collector(uuid,uuid) to authenticated;
revoke sticker_messenger from current_user;
