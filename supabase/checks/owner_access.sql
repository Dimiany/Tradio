-- Run after migration. Every row must be true, including effective grants.
with expected(signature) as (values
 ('public.collector_profile(uuid)'),
 ('public.save_collector_profile(uuid,text,text,text,boolean)'),
 ('public.inventory_snapshot(uuid)')
), role_info as (select * from pg_roles where rolname='owner_access')
select signature as check_name, coalesce(
  p.proowner=r.oid and p.prosecdef and 'search_path=""'=any(p.proconfig)
  and has_function_privilege('authenticated',p.oid,'execute')
  and not has_function_privilege('anon',p.oid,'execute')
  and not exists (select from aclexplode(p.proacl) a where a.grantee=0)
  and p.proargnames[1]='p_owner',false) as ok
from expected left join pg_proc p on p.oid=to_regprocedure(signature)
left join role_info r on true
union all
select 'owner_access privileges', exists (
  select from role_info r where not (rolcanlogin or rolinherit or rolbypassrls or rolsuper)
  -- Hosted Postgres 17 keeps an admin-only membership for the creating role
  -- (no inherit, no set). Only a membership that lets someone act as the role fails.
  and not exists (select from pg_auth_members m where m.roleid=r.oid and (m.inherit_option or m.set_option))
  and not has_schema_privilege(r.oid,'public','create')
  and has_schema_privilege(r.oid,'private','usage')
  and has_function_privilege(r.oid,'private.request_uid()','execute')
  and has_column_privilege(r.oid,'private.profiles','alias','update')
  and not has_column_privilege(r.oid,'private.profiles','active','update')
  and not has_any_column_privilege(r.oid,'private.inventory','update')
  and has_column_privilege(r.oid,'private.location_events','granted','insert')
  and has_column_privilege(r.oid,'public.inventory_versions','revision','select')
)
union all
select 'chat_block', exists (select from pg_policies where schemaname='private'
  and tablename='collector_blocks' and policyname='chat_block'
  and with_check like '%request_uid()%')
union all
select role_name || ' lacks auth usage', not has_schema_privilege(role_name,'auth','usage')
from unnest(array['sticker_matcher','sticker_trader','sticker_messenger']) role_name;
