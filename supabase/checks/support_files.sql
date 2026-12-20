-- Read-only check after 20261220120000_support_files. Every row must say true.
select 'table is private with RLS' as check_name,
  coalesce((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='private' and c.relname='support_files'),false) as ok
union all
select 'no direct table access for app roles',
  not has_table_privilege('authenticated','private.support_files','select')
  and not has_table_privilege('anon','private.support_files','select')
union all
select 'request_agent may read and add files',
  has_table_privilege('request_agent','private.support_files','select')
  and has_table_privilege('request_agent','private.support_files','insert')
union all
select 'both RPCs are definers owned by request_agent',
  (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('submit_support_file','admin_support_file')
    and p.prosecdef and pg_get_userbyid(p.proowner)='request_agent')=2
union all
select 'authenticated may execute, anon and public may not',
  has_function_privilege('authenticated','public.submit_support_file(uuid,text,text,uuid,text)','execute')
  and has_function_privilege('authenticated','public.admin_support_file(uuid,uuid)','execute')
  and not has_function_privilege('anon','public.submit_support_file(uuid,text,text,uuid,text)','execute')
  and not has_function_privilege('anon','public.admin_support_file(uuid,uuid)','execute')
union all
select 'request_agent may still call submit_request and its helpers',
  has_function_privilege('request_agent','public.submit_request(uuid,text,text,text,text,integer,text)','execute')
  and has_function_privilege('request_agent','private.request_actor(uuid)','execute')
  and has_function_privilege('request_agent','private.request_uid()','execute')
  and has_function_privilege('request_agent','private.require_cockpit_owner(uuid)','execute')
union all
select 'request_agent is not a member of an app role',
  not pg_has_role('request_agent','authenticated','member')
  and not pg_has_role('request_agent','anon','member')
  and not pg_has_role(current_user,'request_agent','member');
