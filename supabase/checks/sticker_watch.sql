-- Read only. Expect every row true. Check actual EXECUTE after ownership changes.
with expected(signature,owner_name,caller) as (values
 ('public.watch_sticker(uuid,text,text)','sticker_watcher','authenticated'),
 ('public.unwatch_sticker(uuid,text,text)','sticker_watcher','authenticated'),
 ('public.my_watches(uuid,text)','sticker_watcher','authenticated'),
 ('private.match_watches()','sticker_watcher',null),
 ('private.watch_available(uuid,text,text,uuid)','sticker_watcher','push_agent'),
 ('private.prune_watches()','sticker_watcher',null),
 ('private.queue_spares()','sticker_watcher',null),
 ('private.reveal_spares()','sticker_watcher',null),
 ('public.claim_push_deliveries(integer)','push_agent','service_role'),
 ('public.my_notifications(uuid,bigint,integer,boolean)','sticker_messenger','authenticated'),
 ('public.mark_notifications_read(uuid,bigint,boolean)','sticker_messenger','authenticated'),
 ('public.my_notifications(uuid,bigint,integer)','sticker_messenger','authenticated'),
 ('public.mark_notifications_read(uuid,bigint)','sticker_messenger','authenticated')
)
select signature check_name,coalesce(p.proowner=to_regrole(owner_name) and p.prosecdef
  and 'search_path=""'=any(p.proconfig)
  and (caller is null or has_function_privilege(caller,p.oid,'execute'))
  and not has_function_privilege('anon',p.oid,'execute')
  and has_function_privilege('authenticated',p.oid,'execute')=(caller is not distinct from 'authenticated')
  and has_function_privilege('service_role',p.oid,'execute')=(caller is not distinct from 'service_role')
  and not exists(select from aclexplode(p.proacl) a where a.grantee=0),false) ok
from expected left join pg_proc p on p.oid=to_regprocedure(signature)
union all
-- The CLI connects as supabase_read_only_user. Check the scheduled identity.
select 'watch scheduler',count(*)=1 and bool_and(active and schedule='*/5 * * * *'
  and command='select private.match_watches()'
  and has_schema_privilege(username,'private','usage')
  and has_function_privilege(username,'private.match_watches()','execute'))
from cron.job where jobname='sticker-watch'
union all
select 'watch role',exists(select from pg_roles r where rolname='sticker_watcher'
  and not (rolcanlogin or rolinherit or rolbypassrls or rolsuper)
  and not exists(select from pg_auth_members m where roleid=r.oid and (inherit_option or set_option))
  and not has_schema_privilege(r.oid,'public','create')
  and not has_schema_privilege(r.oid,'private','create')
  and has_schema_privilege(r.oid,'private','usage')
  and has_function_privilege(r.oid,'private.request_uid()','execute')
  and has_function_privilege(r.oid,'private.community_actor(uuid)','execute')
  and has_function_privilege(r.oid,'private.bump_chat(uuid[])','execute')
  and has_column_privilege(r.oid,'private.notifications','code','insert')
  and has_column_privilege(r.oid,'private.sticker_watches','notified_at','update')
  and has_column_privilege(r.oid,'private.spare_queue','holder','insert')
  and has_column_privilege(r.oid,'private.inventory','reserved','select')
  and not has_any_column_privilege(r.oid,'private.inventory','update')
  and not has_column_privilege(r.oid,'private.profiles','active','update'))
union all
select 'watch data private',count(*)=2 and bool_and(relrowsecurity
  and not has_any_column_privilege('authenticated',oid,'select,insert,update')
  and not has_any_column_privilege('anon',oid,'select,insert,update')
  and not has_any_column_privilege('service_role',oid,'select,insert,update')
  and not has_table_privilege('anon',oid,'delete')
  and not has_table_privilege('authenticated',oid,'delete')
  and not has_table_privilege('service_role',oid,'delete'))
from pg_class where oid in (to_regclass('private.sticker_watches'),to_regclass('private.spare_queue'))
union all
select 'push can read watch details',has_column_privilege('push_agent','private.notifications','edition','select')
  and has_column_privilege('push_agent','private.notifications','code','select')
union all
select 'country mapping',not exists(select from private.areas a left join private.areas c on c.code=a.country
  where c.code is null or c.country<>c.code)
union all
select 'watch triggers',count(*) filter (where tgfoid='private.prune_watches()'::regprocedure)=2
  and count(*) filter (where tgfoid='private.queue_spares()'::regprocedure)=2
  and count(*) filter (where tgfoid='private.reveal_spares()'::regprocedure)=0
from pg_trigger where not tgisinternal and tgenabled='O';
