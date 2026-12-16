-- Read-only rollout check for a hosted Supabase project. Paste it into the SQL editor
-- before and after applying migrations. It changes nothing.
-- Each row compares what the database holds with what a fully migrated database holds.
-- Before the rollout, "ok = false" rows show which migrations are still missing.
-- After the rollout, every row must say ok = true.
-- Checks that would read a missing table run through query_to_xml inside a CASE, so
-- the script also works on a database that stopped at an earlier migration.
with
  definer_fns as (
    select p.oid, n.nspname || '.' || p.proname as name, p.proacl
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    join pg_roles r on r.oid = p.proowner
    where r.rolname in ('sticker_matcher', 'sticker_trader', 'sticker_messenger')
  ),
  checks(n, check_name, ok, detail) as (
    values
    (1, 'migration log (supabase_migrations)', true,
      case when to_regclass('supabase_migrations.schema_migrations') is null
        then 'no CLI migration log: migrations were applied by hand'
        else (xpath('/row/v/text()', query_to_xml(
          'select coalesce(string_agg(version, '' '' order by version), ''empty'') as v
           from supabase_migrations.schema_migrations', false, true, '')))[1]::text
      end),
    (2, 'hoops-demo codes 428-508 unused (needed before 000700)',
      coalesce((xpath('/row/n/text()', query_to_xml($q$
        select (select count(*) from private.inventory
                where edition = 'hoops-demo' and case when code ~ '^[0-9]+$' then code::integer end > 427)
             + (select count(*) from private.trade_items
                where edition = 'hoops-demo' and case when code ~ '^[0-9]+$' then code::integer end > 427)
             + (select count(*) from private.incoming_claims
                where edition = 'hoops-demo' and case when code ~ '^[0-9]+$' then code::integer end > 427) as n
        $q$, false, true, '')))[1]::text::integer = 0, false),
      'rows using codes above 427 must be moved first; 000700 stops otherwise'),
    (3, 'pg_cron available (needed by 000900)',
      exists(select from pg_available_extensions where name = 'pg_cron'),
      'without it, 000900 only prints a notice and nothing expires or purges'),
    (4, '000600 chat', to_regclass('private.friendships') is not null
      and to_regclass('public.chat_versions') is not null, 'tables friendships, chat_versions'),
    (5, '000700 catalogue 427',
      not exists(select from private.sticker_codes
        where edition = 'hoops-demo' and case when code ~ '^[0-9]+$' then code::integer end > 427)
      and (select count(*) from private.sticker_codes where edition = 'hoops-demo') = 427,
      (select count(*) from private.sticker_codes where edition = 'hoops-demo')::text || ' hoops-demo codes'),
    (6, '000800 account erasure', exists(select from information_schema.columns
        where table_schema = 'private' and table_name = 'profiles' and column_name = 'deleted_at')
      and to_regprocedure('public.delete_account(uuid)') is not null, 'profiles.deleted_at, delete_account'),
    (7, '000900 schedules',
      case when to_regclass('cron.job') is null then false
        else (xpath('/row/n/text()', query_to_xml(
          'select count(*) as n from cron.job where active and jobname in (''expire-trades'',''purge-messages'')',
          false, true, '')))[1]::text::integer = 2 end,
      'cron jobs expire-trades and purge-messages'),
    (8, '000900 job owner may run the jobs',
      case when to_regclass('cron.job') is null then false
        else (xpath('/row/n/text()', query_to_xml($q$
          select count(*) as n from cron.job j
          where j.jobname = 'expire-trades'
            and has_function_privilege(j.username, 'private.expire_trades()', 'execute')
            and exists(select from cron.job k where k.jobname = 'purge-messages'
              and has_function_privilege(k.username, 'private.purge_messages()', 'execute'))
          $q$, false, true, '')))[1]::text::integer = 1 end,
      'the role in cron.job.username needs EXECUTE on both functions'),
    (9, '001000 alias policy', to_regclass('private.blocked_aliases') is not null,
      case when to_regclass('private.blocked_aliases') is null then 'missing'
        else (xpath('/row/n/text()', query_to_xml('select count(*) as n from private.blocked_aliases',
          false, true, '')))[1]::text || ' blocked words' end),
    (10, '001100 trade rated', coalesce(position('''rated''' in
        pg_get_functiondef(to_regprocedure('private.trade_json(uuid,uuid)'))) > 0, false),
      'private.trade_json returns rated'),
    (11, '001200 definer fixes', to_regprocedure('private.request_uid()') is not null,
      'private.request_uid() exists'),
    (12, 'definer functions not executable by PUBLIC',
      not exists(select from definer_fns f where f.proacl is null
        or exists(select from aclexplode(f.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE')),
      coalesce((select string_agg(f.name, ', ' order by f.name) from definer_fns f where f.proacl is null
        or exists(select from aclexplode(f.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE')), 'none')),
    (13, 'no app function executable by anon',
      not exists(select from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'private')
          and not exists(select from pg_depend d where d.objid = p.oid and d.deptype = 'e')
          and has_function_privilege('anon', p.oid, 'execute')),
      coalesce((select string_agg(n.nspname || '.' || p.proname, ', ' order by p.proname)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'private')
          and not exists(select from pg_depend d where d.objid = p.oid and d.deptype = 'e')
          and has_function_privilege('anon', p.oid, 'execute')), 'none')),
    (14, 'definer roles cannot log in or bypass RLS',
      not exists(select from pg_roles where rolname like 'sticker\_%' and (rolcanlogin or rolbypassrls or rolsuper)),
      coalesce((select string_agg(rolname, ', ' order by rolname) from pg_roles where rolname like 'sticker\_%'), 'none')),
    (15, 'Realtime publishes only version hints',
      not exists(select from pg_publication_tables where pubname = 'supabase_realtime'
        and schemaname in ('public', 'private')
        and tablename not in ('inventory_versions', 'chat_versions')),
      coalesce((select string_agg(schemaname || '.' || tablename, ', ' order by tablename)
        from pg_publication_tables where pubname = 'supabase_realtime'
        and schemaname in ('public', 'private')), 'none'))
  )
select check_name, ok, detail from checks order by n;
