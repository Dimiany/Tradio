-- Phase 0 of the admin cockpit (approved by the owner on 17 December 2026).
-- - private.activity_days keeps one row per collector per UTC day on which they
--   changed their collection, acted on a trade or sent a chat message. Clients log
--   nothing new: statement triggers on the tables those RPCs write record the
--   requesting user. Scheduled jobs and actions without a signed-in user record nothing.
-- - Rows older than 30 days are deleted daily. Erasing or deactivating an account
--   deletes its rows at once.
-- - private.daily_metrics keeps one row of totals per closed UTC day, with no user
--   identifiers. Totals are kept indefinitely. Small-group suppression applies to
--   breakdowns by city or album, which this table does not contain.
-- - pg_cron runs private.close_activity_day() at 00:20 UTC: it summarizes yesterday,
--   then purges old activity. Where pg_cron is missing (PGlite) only a notice is raised.
-- Rollback: select cron.unschedule('activity-daily'); drop the five triggers, the
-- functions private.note_activity(), private.note_message_activity(),
-- private.forget_activity(), private.summarize_day(date), private.close_activity_day(),
-- the tables private.activity_days and private.daily_metrics, the policy on
-- private.profiles and the role activity_recorder. No client depends on them.

create table private.activity_days (
  user_id uuid not null references private.profiles on delete cascade,
  day date not null,
  primary key (user_id, day)
);
create index activity_days_day on private.activity_days(day);

create table private.daily_metrics (
  day date primary key,
  -- Distinct collectors active on the day and in the trailing 7 and 30 days.
  dau integer not null check (dau >= 0),
  wau integer not null check (wau >= 0),
  mau integer not null check (mau >= 0),
  registrations integer not null check (registrations >= 0),
  trades_proposed integer not null check (trades_proposed >= 0),
  trades_accepted integer not null check (trades_accepted >= 0),
  trades_completed integer not null check (trades_completed >= 0),
  messages_sent integer not null check (messages_sent >= 0),
  computed_at timestamptz not null default now()
);

alter table private.activity_days enable row level security;
alter table private.daily_metrics enable row level security;
revoke all on private.activity_days, private.daily_metrics from public, anon, authenticated;

-- Dedicated owner of the recording triggers, which run inside collector RPCs.
create role activity_recorder nologin noinherit;
grant usage on schema private to activity_recorder;
grant select, insert, delete on private.activity_days to activity_recorder;
grant select (user_id, active) on private.profiles to activity_recorder;
create policy activity_recorder_rows on private.activity_days for all to activity_recorder
  using (true) with check (true);
create policy activity_recorder_profiles on private.profiles for select to activity_recorder
  using (true);
grant execute on function private.request_uid() to activity_recorder;

create function private.note_activity() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_user uuid := private.request_uid();
begin
  if v_user is not null then
    insert into private.activity_days(user_id, day)
    select v_user, (now() at time zone 'utc')::date
    from private.profiles where user_id = v_user and active
    on conflict do nothing;
  end if;
  return null;
end $$;

-- Only text the requesting user sent counts. System messages from trade events
-- are covered by the trade trigger.
create function private.note_message_activity() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_user uuid := private.request_uid();
begin
  if v_user is not null and exists(select from new_rows where kind = 'text' and sender = v_user) then
    insert into private.activity_days(user_id, day)
    select v_user, (now() at time zone 'utc')::date
    from private.profiles where user_id = v_user and active
    on conflict do nothing;
  end if;
  return null;
end $$;

create function private.forget_activity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from private.activity_days where user_id = new.user_id;
  return null;
end $$;

-- A temporary membership lets the migration role hand ownership to the new role.
-- It is revoked at the end, after every grant on the functions (see 001200).
-- A new owner needs CREATE on the schema only while ownership moves (as in 000600).
grant activity_recorder to current_user;
grant create on schema private to activity_recorder;
alter function private.note_activity() owner to activity_recorder;
alter function private.note_message_activity() owner to activity_recorder;
alter function private.forget_activity() owner to activity_recorder;
revoke create on schema private from activity_recorder;
revoke all on function private.note_activity(), private.note_message_activity(),
  private.forget_activity() from public, anon, authenticated;

create trigger activity_inventory after insert or update or delete on private.inventory
  for each statement execute function private.note_activity();
create trigger activity_trades after insert or update on private.trades
  for each statement execute function private.note_activity();
create trigger activity_messages after insert on private.messages
  referencing new table as new_rows
  for each statement execute function private.note_message_activity();
create trigger forget_activity after update of active on private.profiles
  for each row when (old.active and not new.active)
  execute function private.forget_activity();

-- Totals for one closed UTC day. Recomputing a day replaces its row.
-- DAU, WAU and MAU need the activity rows of the trailing 30 days, so a day can
-- be summarized correctly only until its rows are purged.
create function private.summarize_day(p_day date) returns void
language sql security invoker set search_path='' as $$
  insert into private.daily_metrics as m(day, dau, wau, mau, registrations,
    trades_proposed, trades_accepted, trades_completed, messages_sent)
  select p_day,
    (select count(distinct user_id) from private.activity_days where day = p_day),
    (select count(distinct user_id) from private.activity_days where day between p_day - 6 and p_day),
    (select count(distinct user_id) from private.activity_days where day between p_day - 29 and p_day),
    (select count(*) from private.profiles
      where (created_at at time zone 'utc')::date = p_day),
    (select count(*) from private.trades where (created_at at time zone 'utc')::date = p_day),
    (select count(*) from private.trades where (accepted_at at time zone 'utc')::date = p_day),
    (select count(*) from private.trades where (completed_at at time zone 'utc')::date = p_day),
    (select count(*) from private.messages
      where kind = 'text' and (created_at at time zone 'utc')::date = p_day)
  on conflict (day) do update set dau = excluded.dau, wau = excluded.wau, mau = excluded.mau,
    registrations = excluded.registrations, trades_proposed = excluded.trades_proposed,
    trades_accepted = excluded.trades_accepted, trades_completed = excluded.trades_completed,
    messages_sent = excluded.messages_sent, computed_at = now();
$$;

create function private.close_activity_day() returns void
language sql security invoker set search_path='' as $$
  select private.summarize_day((now() at time zone 'utc')::date - 1);
  delete from private.activity_days where day < (now() at time zone 'utc')::date - 30;
$$;
revoke all on function private.summarize_day(date), private.close_activity_day()
  from public, anon, authenticated;
grant execute on function private.summarize_day(date), private.close_activity_day() to current_user;

revoke activity_recorder from current_user;

do $$
begin
  if not exists(select from pg_available_extensions where name='pg_cron') then
    raise notice 'pg_cron is not available: schedule close_activity_day elsewhere';
    return;
  end if;
  create extension if not exists pg_cron;
  perform cron.schedule('activity-daily','20 0 * * *','select private.close_activity_day()');
end $$;
