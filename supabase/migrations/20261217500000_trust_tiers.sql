-- Only the existing card and paged search RPCs expose these four fields.
-- Keep the trader role blind to chat content and report evidence.
grant select(id,user_a,user_b) on private.conversations to sticker_trader;
grant select(id,conversation_id,sender,kind,hidden_at,created_at) on private.messages to sticker_trader;
grant select(reported,status) on private.message_reports to sticker_trader;
create policy trust_threads on private.conversations for select to sticker_trader using (true);
create policy trust_text on private.messages for select to sticker_trader
  using (kind='text' and hidden_at is null);
create policy trust_pending on private.message_reports for select to sticker_trader using (status='open');

create function private.trust_stats(p_user uuid, rep jsonb) returns jsonb
language sql stable security invoker set search_path='' as $$
  with outcomes as (
    select count(*) filter (where state='completed') done,
      count(*) filter (where state='completed' or
        (accepted_at is not null and state in ('cancelled','expired'))) settled
    from private.trades where p_user in (proposer,recipient)
  ), threads as (
    -- One opportunity per partner, even if they sent a burst of messages.
    select min(m.id) filter (where m.sender<>p_user) incoming,
      max(m.id) filter (where m.sender=p_user) outgoing
    from private.conversations c join private.messages m on c.id=m.conversation_id
    where p_user in (c.user_a,c.user_b) and m.kind='text' and m.hidden_at is null
      and m.created_at>=now()-interval '90 days'
    group by c.id
  ), replies as (
    select count(incoming) opportunities,
      count(*) filter (where outgoing>incoming) answered from threads
  ), metrics as (
    select done, 100.0*done/nullif(settled,0) completion,
      100.0*answered/nullif(opportunities,0) reply,
      (rep->>'rating')::numeric stars, (rep->>'ratings')::int ratings
    from outcomes cross join replies
  )
  select jsonb_build_object('completedTrades',done,'completionRate',round(completion),
    'replyRate',round(reply),'tier',case
      when exists(select from private.message_reports where reported=p_user and status='open')
        or exists(select from private.trade_reports r join private.trades t on t.id=r.trade_id
          where r.status='open' and r.reporter<>p_user and p_user in (t.proposer,t.recipient))
        then 'new'
      when done>=20 and completion>=95 and reply>=90 and ratings>=5 and stars>=4.7 then 'top'
      when done>=3 and completion>=80 and reply>=60 and ratings>=1 and stars>=4 then 'trusted'
      else 'new' end)
  from metrics;
$$;
revoke all on function private.trust_stats(uuid,jsonb) from public,anon,authenticated;
grant execute on function private.trust_stats(uuid,jsonb) to sticker_trader;

-- Preserve signatures, owners, grants, checks and ranking from 000500.
-- Evaluate chat metrics only after pagination.
grant sticker_trader to current_user;
create or replace function public.collector_card(p_owner uuid,p_id uuid,p_edition text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_user uuid;
begin
  v_actor := private.community_actor(p_owner);
  if not exists(select from private.sticker_codes where edition=p_edition)
  then raise exception 'Unknown edition' using errcode='22023'; end if;
  perform private.limit_requests(v_actor);
  select p.user_id into v_user from private.profiles p
    where p.match_id=p_id and p.active and p.alias is not null
      and not exists(select from private.collector_blocks b
        where (b.blocker,b.blocked) in ((v_actor,p.user_id),(p.user_id,v_actor)));
  if v_user is null then raise exception 'Collector not found' using errcode='PT404'; end if;
  return (
    select private.trust_stats(p.user_id,private.reputation(p.user_id)) ||
      jsonb_build_object('id',p.match_id,'alias',p.alias,'avatar',p.avatar,'area',l.area,
      'band',(select b.band from private.profile_locations me
        join private.area_bands b on b.from_area=me.area and b.to_area=l.area where me.user_id=v_actor),
      'reputation',private.reputation(p.user_id),
      'duplicates',coalesce((select jsonb_agg(jsonb_build_object('code',i.code,'available',i.quantity-1-i.reserved)
          order by length(i.code),i.code collate "C")
        from private.inventory i where i.user_id=v_user and i.edition=p_edition and i.quantity>i.reserved+1),'[]'::jsonb),
      'missing',coalesce((select jsonb_agg(s.code order by length(s.code),s.code collate "C")
        from private.sticker_codes s where s.edition=p_edition
          and not exists(select from private.inventory i where (i.user_id,i.edition,i.code)=(v_user,p_edition,s.code))),
        '[]'::jsonb))
    from private.profiles p left join private.profile_locations l using(user_id) where p.user_id=v_user);
end $$;

-- Ten results per page. Rank by reciprocal count, then how many of my gaps they fill,
-- then rating, then distance band. One-sided candidates follow the reciprocal ones.
create or replace function public.search_collectors(p_owner uuid,p_edition text,p_page integer default 0) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid;
  v_area text;
  v_terms integer;
  v_rows jsonb;
begin
  v_actor := private.community_actor(p_owner);
  if p_page is null or p_page not between 0 and 49
  then raise exception 'Invalid page' using errcode='22023'; end if;
  if not exists(select from private.sticker_codes where edition=p_edition)
  then raise exception 'Unknown edition' using errcode='22023'; end if;
  perform private.limit_requests(v_actor);
  select area into v_area from private.profile_locations where user_id=v_actor;
  select max(version) into v_terms from private.terms;
  with mine as (
    select code,quantity-1-reserved spare from private.inventory where user_id=v_actor and edition=p_edition
  ), others as (
    select p.user_id,p.match_id,p.alias,p.avatar,l.area
    from private.profiles p left join private.profile_locations l using(user_id)
    where p.active and p.alias is not null and p.terms_version=v_terms and p.user_id<>v_actor
      and exists(select from private.inventory i where i.user_id=p.user_id and i.edition=p_edition)
      and not exists(select from private.collector_blocks b
        where (b.blocker,b.blocked) in ((v_actor,p.user_id),(p.user_id,v_actor)))
  ), receive as (
    select i.user_id,count(*) n,(array_agg(i.code order by length(i.code),i.code collate "C"))[1:5] codes
    from others o join private.inventory i
      on i.user_id=o.user_id and i.edition=p_edition and i.quantity>i.reserved+1
    where not exists(select from mine m where m.code=i.code)
      and not exists(select from private.incoming_claims c where (c.receiver,c.edition,c.code)=(v_actor,p_edition,i.code))
    group by i.user_id
  ), give as (
    select o.user_id,count(*) n,(array_agg(m.code order by length(m.code),m.code collate "C"))[1:5] codes
    from others o join mine m on m.spare>0
    where not exists(select from private.inventory i where (i.user_id,i.edition,i.code)=(o.user_id,p_edition,m.code))
      and not exists(select from private.incoming_claims c where (c.receiver,c.edition,c.code)=(o.user_id,p_edition,m.code))
    group by o.user_id
  ), scored as (
    select o.user_id,o.match_id,o.alias,o.avatar,o.area,b.band,
      coalesce(r.n,0)::integer can_receive,coalesce(g.n,0)::integer can_give,
      least(coalesce(r.n,0),coalesce(g.n,0))::integer mutual,
      coalesce(r.codes,'{}') receive_codes,coalesce(g.codes,'{}') give_codes,
      private.reputation(o.user_id) rep
    from others o left join receive r using(user_id) left join give g using(user_id)
    left join private.area_bands b on b.from_area=v_area and b.to_area=o.area
    where coalesce(r.n,0)+coalesce(g.n,0)>0
  ), page as (
    select *,row_number() over (order by mutual desc,can_receive desc,
      (rep->>'rating')::numeric desc nulls last,band nulls last,match_id) n
    from scored
    order by n offset p_page*10 limit 11
  )
  select jsonb_agg(private.trust_stats(user_id,rep) || jsonb_build_object('id',match_id,'alias',alias,'avatar',avatar,'area',area,'band',band,
      'mutual',mutual,'canReceive',can_receive,'canGive',can_give,
      'receive',to_jsonb(receive_codes),'give',to_jsonb(give_codes),'reputation',rep) order by n)
  into v_rows from page;
  v_rows := coalesce(v_rows,'[]'::jsonb);
  return jsonb_build_object('page',p_page,'hasMore',jsonb_array_length(v_rows)>10,
    'results',coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(v_rows) with ordinality x(e,i)
      where i<=10),'[]'::jsonb));
end $$;
revoke sticker_trader from current_user;
