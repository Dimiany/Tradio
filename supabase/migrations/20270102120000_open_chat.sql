-- Any two collectors can message each other. Owner decision of 2 January 2027. Until now
-- a chat needed a trade between them or a mutual follow.
-- A block in either direction and an inactive partner still close it. The limits of
-- 20 messages a minute and 300 a day, reports and the 90-day deletion stay as they are.
-- Additive: installed clients read canSend, which is now true for these pairs.
-- Rollback: restore private.chat_status with CREATE OR REPLACE from 20261216000600.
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
