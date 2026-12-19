-- Metadata only. No user rows or changes to shared databases.
select
  r.rolname='album_follower' and not r.rolcanlogin and not r.rolbypassrls as isolated_role,
  p.prosecdef and has_function_privilege('authenticated', p.oid,'execute')
      and not has_function_privilege('anon', p.oid,'execute') as authenticated_only,
  c.relrowsecurity and not has_table_privilege('authenticated',c.oid,'select,insert,update,delete')
      and not has_table_privilege('anon',c.oid,'select,insert,update,delete') as private_table,
  exists(select from pg_policies where schemaname='private' and tablename='album_follows' and policyname='follow_self') as self_policy,
  exists(select from pg_constraint where conrelid=c.oid and confrelid='auth.users'::regclass and confdeltype='c') as erasure,
  (select count(*)=3 from private.albums where status='live' and id in ('fifa-world-cup-2026','euroleague-2025-26','euroleague-2026-27')) as editions_ready
from pg_proc p join pg_roles r on r.oid=p.proowner
cross join pg_class c
where p.oid='public.album_follows(uuid,text[],bigint,text[],text[])'::regprocedure
and c.oid='private.album_follows'::regclass;
