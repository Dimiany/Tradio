-- Sprint 9. The Trades screen needs to know whether the viewer has already rated a
-- completed trade, so it can hide the rating form instead of waiting for PT409.
-- Adds one key to the trade JSON; installed clients ignore unknown keys.
-- Rollback: re-run the private.trade_json definition from 000500_community.
create or replace function private.trade_json(p_trade uuid,p_viewer uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'id',t.id,'edition',t.edition,'state',t.state,'version',t.version,'expiresAt',t.expires_at,
    'acceptedAt',t.accepted_at,'completedAt',t.completed_at,'completion',t.completion,
    'role',case when t.mine then 'proposer' else 'recipient' end,
    'confirmed',jsonb_build_object(
      'me',(case when t.mine then t.proposer_confirmed_at else t.recipient_confirmed_at end) is not null,
      'partner',(case when t.mine then t.recipient_confirmed_at else t.proposer_confirmed_at end) is not null),
    'cancelRequested',jsonb_build_object(
      'me',(case when t.mine then t.proposer_cancel_at else t.recipient_cancel_at end) is not null,
      'partner',(case when t.mine then t.recipient_cancel_at else t.proposer_cancel_at end) is not null),
    'reported',exists(select from private.trade_reports r
      where r.trade_id=t.id and r.reporter=p_viewer and r.status='open'),
    -- Automatic ratings may still be replaced by the collector, so they do not count.
    'rated',exists(select from private.trade_ratings r
      where r.trade_id=t.id and r.rater=p_viewer and not r.automatic),
    'partner',jsonb_build_object('id',p.match_id,'alias',p.alias,'avatar',p.avatar,
      'verified',p.email_verified_at is not null),
    'slot',case when s.id is null then null else jsonb_build_object('id',s.id,'venue',v.name,'area',v.area,
      'startsAt',s.starts_at,'endsAt',s.ends_at) end,
    'give',coalesce((select jsonb_agg(jsonb_build_object('code',i.code,'units',i.units) order by i.code collate "C")
      from private.trade_items i where i.trade_id=t.id and i.giver=p_viewer),'[]'::jsonb),
    'receive',coalesce((select jsonb_agg(jsonb_build_object('code',i.code,'units',i.units) order by i.code collate "C")
      from private.trade_items i where i.trade_id=t.id and i.giver<>p_viewer),'[]'::jsonb))
  from (select *,proposer=p_viewer mine from private.trades
        where id=p_trade and p_viewer in (proposer,recipient)) t
  join private.profiles p on p.user_id=case when t.mine then t.recipient else t.proposer end
  left join private.slots s on s.id=t.slot_id
  left join private.venues v on v.id=s.venue_id;
$$;
