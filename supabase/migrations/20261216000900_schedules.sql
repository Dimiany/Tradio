-- Scheduled jobs with pg_cron (available on hosted and local Supabase).
-- - private.expire_trades() every 5 minutes: expires proposals after 24 hours,
--   completes accepted trades after ten days and prunes trade commands.
-- - private.purge_messages() daily at 03:15 UTC: deletes chat messages older than 90 days.
-- Jobs run as the migration role, which may execute both functions.
-- Where pg_cron is not installed (in-memory tests), the migration only reports it.
-- cron.schedule replaces a job with the same name, so reapplying is safe.
-- Rollback: select cron.unschedule('expire-trades'), cron.unschedule('purge-messages').
do $$
begin
  if not exists(select from pg_available_extensions where name='pg_cron') then
    raise notice 'pg_cron is not available: schedule expire_trades and purge_messages elsewhere';
    return;
  end if;
  create extension if not exists pg_cron;
  perform cron.schedule('expire-trades','*/5 * * * *','select private.expire_trades()');
  perform cron.schedule('purge-messages','15 3 * * *','select private.purge_messages()');
end $$;
