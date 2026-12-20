-- All flags should be true. Never selects endpoints, job bodies or keys.
select not rolcanlogin and not rolinherit and not rolbypassrls and not rolsuper
 and not has_schema_privilege(oid,'public','create')
 and not has_schema_privilege(oid,'private','create') as isolated
from pg_roles where rolname='push_agent';

select p.oid::regprocedure, p.proowner='push_agent'::regrole and p.prosecdef
 and p.proconfig @> array['search_path=""']
 and not has_function_privilege('anon',p.oid,'execute')
 and has_function_privilege('authenticated',p.oid,'execute')=(p.proname in ('save_push_subscription','delete_push_subscription'))
 and has_function_privilege('service_role',p.oid,'execute')=(p.proname in ('claim_push_deliveries','complete_push_deliveries')) as correct
from pg_proc p where p.oid in (
 'private.forget_push()'::regprocedure,'public.save_push_subscription(uuid,text,text,text,text)'::regprocedure,
 'public.delete_push_subscription(uuid,text)'::regprocedure,'public.claim_push_deliveries(integer)'::regprocedure,
 'public.complete_push_deliveries(jsonb)'::regprocedure);

select relname,relrowsecurity and not has_any_column_privilege('authenticated',oid,'select,insert,update')
 and not has_any_column_privilege('anon',oid,'select,insert,update')
 and not has_table_privilege('authenticated',oid,'delete')
 and not has_table_privilege('anon',oid,'delete') as isolated
from pg_class where oid in ('private.push_subscriptions'::regclass,'private.push_deliveries'::regclass);
-- Hosted schedule
select exists(select from cron.job where jobname='push-deliveries' and active and schedule='* * * * *') as scheduled;
