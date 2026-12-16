-- Read-only rollout check for a hosted Supabase project. Paste it into the SQL editor
-- before and after applying migrations. It changes nothing.
-- Each row compares what the database holds with what a fully migrated database holds.
-- Before the rollout, "ok = false" rows show which migrations are still missing.
-- After the rollout, every row must say ok = true.
-- Checks that would read a missing table run through query_to_xml, with the query built
-- only from tables that exist, so the script also works on a database that stopped at
-- any earlier migration, an empty one included.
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
      coalesce((xpath('/row/n/text()', query_to_xml(
        'select 0' || coalesce((select string_agg(format($q$
          + (select count(*) from %s where edition = 'hoops-demo'
             and case when code ~ '^[0-9]+$' then code::integer end > 427)$q$, t), '' order by t)
          from unnest(array['private.inventory', 'private.trade_items', 'private.incoming_claims']) t
          where to_regclass(t) is not null), '') || ' as n',
        false, true, '')))[1]::text::integer = 0, false),
      'rows using codes above 427 must be moved first; 000700 stops otherwise'),
    (3, 'pg_cron available (needed by 000900)',
      exists(select from pg_available_extensions where name = 'pg_cron'),
      'without it, 000900 only prints a notice and nothing expires or purges'),
    (4, '000100 accounts', to_regclass('private.profiles') is not null, 'table profiles'),
    (5, '000200 inventory', to_regclass('private.inventory') is not null
      and to_regclass('private.sticker_codes') is not null, 'tables inventory, sticker_codes'),
    (6, '000300 matching', to_regclass('private.match_settings') is not null
      and to_regclass('private.incoming_claims') is not null, 'tables match_settings, incoming_claims'),
    (7, '000400 trades', to_regclass('private.trade_items') is not null, 'tables trades, trade_items'),
    (8, '000500 community', to_regclass('private.trade_ratings') is not null, 'table trade_ratings'),
    (9, '000600 chat', to_regclass('private.friendships') is not null
      and to_regclass('public.chat_versions') is not null, 'tables friendships, chat_versions'),
    (10, '000700 catalogue 427',
      case when to_regclass('private.sticker_codes') is null then false
        else (xpath('/row/n/text()', query_to_xml($q$
          select count(*) = 427 and count(*) filter (
            where case when code ~ '^[0-9]+$' then code::integer end > 427) = 0 as n
          from private.sticker_codes where edition = 'hoops-demo'
          $q$, false, true, '')))[1]::text::boolean end,
      case when to_regclass('private.sticker_codes') is null then 'no sticker_codes table'
        else (xpath('/row/n/text()', query_to_xml(
          'select count(*) as n from private.sticker_codes where edition = ''hoops-demo''',
          false, true, '')))[1]::text || ' hoops-demo codes' end),
    (11, '000800 account erasure', exists(select from information_schema.columns
        where table_schema = 'private' and table_name = 'profiles' and column_name = 'deleted_at')
      and to_regprocedure('public.delete_account(uuid)') is not null, 'profiles.deleted_at, delete_account'),
    (12, '000900 schedules',
      case when to_regclass('cron.job') is null then false
        else (xpath('/row/n/text()', query_to_xml(
          'select count(*) as n from cron.job where active and jobname in (''expire-trades'',''purge-messages'')',
          false, true, '')))[1]::text::integer = 2 end,
      'cron jobs expire-trades and purge-messages'),
    (13, '000900 job owner may run the jobs',
      case when to_regclass('cron.job') is null then false
        else (xpath('/row/n/text()', query_to_xml($q$
          select count(*) as n from cron.job j
          where j.jobname = 'expire-trades'
            and has_function_privilege(j.username, 'private.expire_trades()', 'execute')
            and exists(select from cron.job k where k.jobname = 'purge-messages'
              and has_function_privilege(k.username, 'private.purge_messages()', 'execute'))
          $q$, false, true, '')))[1]::text::integer = 1 end,
      'the role in cron.job.username needs EXECUTE on both functions'),
    (14, '001000 alias policy', to_regclass('private.blocked_aliases') is not null,
      case when to_regclass('private.blocked_aliases') is null then 'missing'
        else (xpath('/row/n/text()', query_to_xml('select count(*) as n from private.blocked_aliases',
          false, true, '')))[1]::text || ' blocked words' end),
    (15, '001100 trade rated', coalesce(position('''rated''' in
        pg_get_functiondef(to_regprocedure('private.trade_json(uuid,uuid)'))) > 0, false),
      'private.trade_json returns rated'),
    (16, '001200 definer fixes', to_regprocedure('private.request_uid()') is not null,
      'private.request_uid() exists'),
    (17, 'definer functions not executable by PUBLIC',
      not exists(select from definer_fns f where f.proacl is null
        or exists(select from aclexplode(f.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE')),
      coalesce((select string_agg(f.name, ', ' order by f.name) from definer_fns f where f.proacl is null
        or exists(select from aclexplode(f.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE')), 'none')),
    (18, 'no app function executable by anon',
      not exists(select from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'private')
          and not exists(select from pg_depend d where d.objid = p.oid and d.deptype = 'e')
          and p.prorettype <> 'event_trigger'::regtype
          and has_function_privilege('anon', p.oid, 'execute')),
      coalesce((select string_agg(n.nspname || '.' || p.proname, ', ' order by p.proname)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'private')
          and not exists(select from pg_depend d where d.objid = p.oid and d.deptype = 'e')
          and p.prorettype <> 'event_trigger'::regtype
          and has_function_privilege('anon', p.oid, 'execute')), 'none')),
    (19, 'definer roles cannot log in or bypass RLS',
      not exists(select from pg_roles where rolname like 'sticker\_%' and (rolcanlogin or rolbypassrls or rolsuper)),
      coalesce((select string_agg(rolname, ', ' order by rolname) from pg_roles where rolname like 'sticker\_%'), 'none')),
    (20, 'Realtime publishes only version hints',
      not exists(select from pg_publication_tables where pubname = 'supabase_realtime'
        and schemaname in ('public', 'private')
        and tablename not in ('inventory_versions', 'chat_versions')),
      coalesce((select string_agg(schemaname || '.' || tablename, ', ' order by tablename)
        from pg_publication_tables where pubname = 'supabase_realtime'
        and schemaname in ('public', 'private')), 'none'))
  )
select check_name, ok, detail from checks order by n;
