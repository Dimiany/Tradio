-- The owner reads and resolves open reports from the admin site. Until now only the
-- SQL console could, and an open report stops both sides from deleting an account.
-- Additive: installed clients do not call these functions.
-- Rollback after restoring the previous admin client: grant cockpit_reader to
-- current_user, drop function public.admin_reports(uuid),
-- public.admin_resolve_report(uuid,text,uuid,text), revoke cockpit_reader from
-- current_user. The extra column grants are read-only and may stay.
grant select(id,trade_id,reporter,reason,created_at) on private.trade_reports to cockpit_reader;
grant select(id,reporter,reported,reason,body,created_at) on private.message_reports to cockpit_reader;
grant select(id,proposer,recipient) on private.trades to cockpit_reader;

-- Oldest first. Resolving one brings the next, so no paging is needed.
create function public.admin_reports(p_owner uuid)
returns table(id uuid,kind text,reason text,created_at timestamptz,reporter text,reported text,
  body text,trade_state text)
language plpgsql stable security definer set search_path='' as $$
begin
  perform private.require_cockpit_owner(p_owner);
  return query
    select r.id,r.kind,r.reason,r.created_at,a.alias,b.alias,r.body,r.state from (
      select t.id,'trade'::text as kind,t.reason,t.created_at,t.reporter,
        case when t.reporter=d.proposer then d.recipient else d.proposer end as reported,
        null::text as body,d.state
      from private.trade_reports t join private.trades d on d.id=t.trade_id where t.status='open'
      union all
      select m.id,'message',m.reason,m.created_at,m.reporter,m.reported,m.body,null
      from private.message_reports m where m.status='open'
    ) r
    left join private.profiles a on a.user_id=r.reporter
    left join private.profiles b on b.user_id=r.reported
    order by r.created_at,r.id limit 50;
end $$;

-- The outcome rules stay in private.resolve_report and private.resolve_message_report.
create function public.admin_resolve_report(p_owner uuid,p_kind text,p_report uuid,p_outcome text)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform private.require_cockpit_owner(p_owner);
  if p_kind='trade' then perform private.resolve_report(p_report,p_outcome);
  elsif p_kind='message' then perform private.resolve_message_report(p_report,p_outcome);
  else raise exception 'Unknown report kind' using errcode='22023'; end if;
end $$;

grant sticker_trader,sticker_messenger,cockpit_reader to current_user;
grant execute on function private.resolve_report(uuid,text) to cockpit_reader;
grant execute on function private.resolve_message_report(uuid,text) to cockpit_reader;
grant create on schema public to cockpit_reader;
alter function public.admin_reports(uuid) owner to cockpit_reader;
alter function public.admin_resolve_report(uuid,text,uuid,text) owner to cockpit_reader;
revoke create on schema public from cockpit_reader;
revoke all on function public.admin_reports(uuid),public.admin_resolve_report(uuid,text,uuid,text)
  from public,anon,authenticated;
grant execute on function public.admin_reports(uuid),public.admin_resolve_report(uuid,text,uuid,text)
  to authenticated;
revoke sticker_trader,sticker_messenger,cockpit_reader from current_user;
