-- Read-only. Run against the CLI migration history after db push.
-- Every row must be true. Ignore extension-owned routines in public.
with migrations(version,description) as (values
  ('20261216000100','accounts'),
  ('20261216000200','inventory'),
  ('20261216000300','matching'),
  ('20261216000400','trades'),
  ('20261216000500','community'),
  ('20261216000600','chat'),
  ('20261216000700','catalogue_427'),
  ('20261216000800','account_erasure'),
  ('20261216000900','schedules'),
  ('20261216001000','alias_policy'),
  ('20261216001100','trade_rated'),
  ('20261216001200','definer_fixes'),
  ('20261216001300','more_areas'),
  ('20261216001400','no_age_limit'),
  ('20261217000100','catalogue'),
  ('20261217000200','catalogue_seed'),
  ('20261217500000','trust_tiers'),
  ('20261217510000','activity'),
  ('20261217520000','retire_demo_albums'),
  ('20261217530000','euroleague_titles'),
  ('20261217540000','admin_cockpit'),
  ('20261217550000','greek_cities'),
  ('20261217560000','panini_titles'),
  ('20261217570000','european_areas'),
  ('20261217580000','requests'),
  ('20261217590000','public_spares'),
  ('20261217600000','notifications'),
  ('20261217610000','requests_hardening'),
  ('20261217700000','catalogue_euroleague_2026_27'),
  ('20261218100000','catalogue_euroleague_2026_27_spelling'),
  ('20261218120000','public_spares_any'),
  ('20261218190000','catalogue_euroleague_extra_title'),
  ('20261219170000','catalogue_euroleague_extra_codes'),
  ('20261219180000','simple_collection_modes'),
  ('20261219210000','album_follows'),
  ('20261219210100','album_follows_grants'),
  ('20261220120000','support_files'),
  ('20261220220000','web_push'),
  ('20261221000100','owner_access'),
  ('20261222153000','sticker_watch'),
  ('20261222180000','admin_stock'),
  ('20261222210000','admin_collectors'),
  ('20261223120000','alias_latin'),
  ('20261223121000','collector_agent_catalogue'),
  ('20261223130000','alias_characters'),
  ('20261225100000','moderation'),
  ('20261225100100','unblock'),
  ('20261225120000','follow'),
  ('20261226100000','trade_suggestions'),
  ('20261226110000','fast_search'),
  ('20261228001500','combined_lists'),
  ('20270102100000','same_country'),
  ('20270102120000','open_chat'),
  ('20270102121000','match_totals'),
  ('20270102130000','admin_collector')
), expected_roles(role_name) as (values
  ('activity_recorder'),
  ('album_follower'),
  ('album_spares_reader'),
  ('cockpit_reader'),
  ('collector_agent_reader'),
  ('collection_writer'),
  ('owner_access'),
  ('push_agent'),
  ('request_agent'),
  ('sticker_matcher'),
  ('sticker_messenger'),
  ('sticker_trader'),
  ('sticker_watcher')
), routines as (
  select p.* from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('private','public')
    and not exists (select from pg_depend d where d.classid='pg_proc'::regclass
      and d.objid=p.oid and d.deptype='e')
), allowed(signature) as (values
  ('public.album_spares(text)'),('public.submit_contact(text,text,text)')
)
select version || ' ' || description as check_name,
  exists(select from supabase_migrations.schema_migrations h where h.version=m.version) as ok
from migrations m
union all
select 'collector agent read grants', exists (
  select from routines p where p.oid=to_regprocedure('public.collector_agent_catalogue(uuid,text)')
    and p.proowner='collector_agent_reader'::regrole and p.prosecdef
    and has_function_privilege('authenticated',p.oid,'execute')
    and has_column_privilege('collector_agent_reader','private.sticker_codes','printed_code','select')
    and not has_schema_privilege('collector_agent_reader','public','create')
    and not exists(select from pg_auth_members where roleid='collector_agent_reader'::regrole and (inherit_option or set_option))
    and not has_any_column_privilege('collector_agent_reader','private.sticker_codes','insert,update')
    and not has_any_column_privilege('collector_agent_reader','private.inventory','select,insert,update')
)
union all
select 'alias trigger refuses spaces and other scripts',
  exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='private' and p.proname='check_alias'
      and p.prosrc like '%refused character%')
union all
select 'admin collector grants', exists (
  select from routines p where p.oid=to_regprocedure('public.admin_collectors(uuid,text,text,integer)')
    and p.proowner='cockpit_reader'::regrole and p.prosecdef
    and has_function_privilege('authenticated',p.oid,'execute')
    and has_column_privilege('cockpit_reader','private.profiles','created_at','select')
    and has_column_privilege('cockpit_reader','private.activity_days','user_id','select')
)
union all
select 'admin collector details', exists (
  select from routines p where p.oid=to_regprocedure('public.admin_collector(uuid,text)')
    and p.proowner='cockpit_reader'::regrole and p.prosecdef
    and has_function_privilege('authenticated',p.oid,'execute')
    and has_function_privilege('cockpit_reader','private.account_contact(uuid)','execute')
    and not has_function_privilege('authenticated','private.account_contact(uuid)','execute')
    and not has_function_privilege('anon','private.account_contact(uuid)','execute')
    and not has_any_column_privilege('cockpit_reader','auth.users','select')
    and has_column_privilege('cockpit_reader','private.sticker_codes','edition','select')
    and has_column_privilege('cockpit_reader','private.albums','title_el','select')
)
union all
select 'moderation grants', count(*)=2 and bool_and(p.proowner='cockpit_reader'::regrole and p.prosecdef
    and has_function_privilege('authenticated',p.oid,'execute')
    and has_function_privilege('cockpit_reader','private.resolve_report(uuid,text)','execute')
    and has_function_privilege('cockpit_reader','private.resolve_message_report(uuid,text)','execute')
    and has_column_privilege('cockpit_reader','private.message_reports','body','select')
    and not has_any_column_privilege('cockpit_reader','private.message_reports','insert,update')
    and not has_function_privilege('authenticated','private.resolve_report(uuid,text)','execute')
    and not has_function_privilege('authenticated','private.resolve_message_report(uuid,text)','execute'))
  from routines p where p.oid in (to_regprocedure('public.admin_reports(uuid)'),
    to_regprocedure('public.admin_resolve_report(uuid,text,uuid,text)'))
union all
select 'unblock grants', count(*)=2 and bool_and(p.proowner='sticker_messenger'::regrole and p.prosecdef
    and has_function_privilege('authenticated',p.oid,'execute')
    and has_table_privilege('sticker_messenger','private.collector_blocks','delete')
    and not has_table_privilege('authenticated','private.collector_blocks','delete'))
  from routines p where p.oid in (to_regprocedure('public.my_blocks(uuid)'),
    to_regprocedure('public.unblock_collector(uuid,uuid)'))
union all
select 'suggestion grants', exists (
  select from routines p where p.oid=to_regprocedure('public.trade_suggestions(uuid,text,uuid,smallint)')
    and p.proowner='sticker_trader'::regrole and p.prosecdef
    and has_function_privilege('authenticated',p.oid,'execute')
    and not has_schema_privilege('sticker_trader','public','create')
)
union all
select 'same country filter', has_column_privilege('sticker_trader','private.areas','country','select')
  and not has_column_privilege('anon','private.areas','country','select')
  and not exists(select from private.areas where country is null)
union all
select 'follow grants', count(*)=4 and bool_and(p.proowner='sticker_messenger'::regrole and p.prosecdef)
    and has_column_privilege('sticker_messenger','private.friendships','requested_by','update')
    and not has_schema_privilege('sticker_messenger','public','create')
    and not has_schema_privilege('sticker_messenger','private','create')
  from routines p where p.oid in (to_regprocedure('public.request_friend(uuid,uuid)'),
    to_regprocedure('public.remove_friend(uuid,uuid)'),to_regprocedure('public.my_friends(uuid)'),
    to_regprocedure('private.notify_friendship()'))
union all
select 'admin stock grants', exists (
  select from routines p where p.oid=to_regprocedure('public.admin_stock(uuid)')
    and p.proowner='cockpit_reader'::regrole and p.prosecdef
    and has_function_privilege('authenticated',p.oid,'execute')
    and has_column_privilege('cockpit_reader','private.inventory','reserved','select')
    and has_column_privilege('cockpit_reader','private.inventory','user_id','select')
    and has_column_privilege('cockpit_reader','private.inventory','edition','select')
    and has_column_privilege('cockpit_reader','private.activity_days','day','select')
    and has_column_privilege('cockpit_reader','private.collection_modes','mode','select')
    and has_column_privilege('cockpit_reader','private.collection_modes','edition','select')
    and has_column_privilege('cockpit_reader','private.collection_modes','user_id','select')
)
union all
select 'watch job installed',to_regprocedure('private.match_watches()') is not null
union all
select 'role ' || role_name, exists (
  select from pg_roles r where rolname=role_name
    and not (rolcanlogin or rolinherit or rolbypassrls or rolsuper)
    and exists(select from routines p where p.proowner=r.oid)
    and not exists(select from routines p where p.proowner=r.oid
      and (p.proacl is null or exists(select from aclexplode(p.proacl) a where a.grantee=0)))
)
from expected_roles
union all
select 'anon ' || signature, coalesce(has_function_privilege('anon',to_regprocedure(signature),'execute'),false)
from allowed
union all
select 'no other anon grants', not exists (
  select from routines p where has_function_privilege('anon',p.oid,'execute')
  and not exists(select from allowed where to_regprocedure(signature)=p.oid)
  -- Trigger functions cannot be called as RPCs (staging has Supabase's rls_auto_enable).
  and p.prorettype not in ('trigger'::regtype,'event_trigger'::regtype)
)
union all
select 'Realtime publishes only version hints', not exists (
  select from pg_publication_tables where pubname='supabase_realtime'
    and schemaname in ('public','private')
    and (schemaname<>'public' or tablename not in ('inventory_versions','chat_versions'))
)
order by 1;
