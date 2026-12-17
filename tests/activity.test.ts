import test from "node:test";
import assert from "node:assert/strict";
import { fixtureMigrations } from "./migrations";
import { PGlite } from "@electric-sql/pglite";

const user = (index: number) =>
  "20000000-0000-4000-8000-" + String(index).padStart(12, "0");
const [ana, bea, cal] = [user(1), user(2), user(3)];

async function setup(t: { after: (close: () => Promise<void>) => void }) {
  const db = new PGlite();
  t.after(() => db.close());
  // Simulate only the auth schema and database roles in an ephemeral database.
  await db.exec(`
 create publication supabase_realtime;
 create role authenticated;
 create role anon;
 create schema auth;
 create table auth.users(id uuid primary key, raw_user_meta_data jsonb,
   email_confirmed_at timestamptz, phone text, phone_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated;`);
  for (const sql of fixtureMigrations()) await db.exec(sql);
  const run = (sql: string) => db.exec(sql);
  const query = async <T>(sql: string, args: unknown[] = []) =>
    (await db.query<{ data: T }>(sql, args)).rows[0]?.data as T;
  // The migration role, as pg_cron runs it: no request user.
  const admin = () => run("reset role; reset request.jwt.claim.sub");
  const as = (id: string) =>
    run(
      `reset role; set role authenticated; set request.jwt.claim.sub='${id}'`,
    );
  const stock = (id: string, revision: number, code: string, quantity = 2) =>
    query("select public.commit_inventory($1,$2,$3::jsonb) as data", [
      id,
      revision,
      JSON.stringify([{ edition: "fixture-special", code, quantity }]),
    ]);
  for (const [id, alias] of [
    [ana, "Ana"],
    [bea, "Bea"],
    [cal, "Cal"],
  ] as const) {
    await admin();
    await query(
      "insert into auth.users(id,raw_user_meta_data) values ($1,$2)",
      [id, JSON.stringify({ terms: 1 })],
    );
    await as(id);
    await query(
      "select public.save_collector_profile($1,'en',null::text,false) as data",
      [alias],
    );
  }
  await admin();
  const days = async () =>
    (
      await db.query<{ user_id: string; day: string }>(
        "select user_id, day::text from private.activity_days order by user_id, day",
      )
    ).rows.map((r) => [r.user_id, r.day]);
  const today = await query<string>(
    "select ((now() at time zone 'utc')::date)::text as data",
  );
  return { run, query, admin, as, stock, days, today };
}

test("activity days record collector actions once a day and never automated ones", async (t) => {
  const { run, query, admin, as, stock, days, today } = await setup(t);
  // Profiles and terms alone are not activity.
  assert.deepEqual(await days(), []);

  await as(ana);
  await stock(ana, 0, "001");
  await stock(ana, 1, "A1");
  await admin();
  assert.deepEqual(await days(), [[ana, today]]);

  // A trade written without a request user (scheduled job) records nothing,
  // but opens the chat between the pair.
  await run(`insert into private.trades(edition,proposer,recipient,state,expires_at)
    values('fixture-special','${bea}','${cal}','proposed',now()+interval '1 day')`);
  await run("update private.trades set state='expired' where state='proposed'");
  assert.deepEqual(await days(), [[ana, today]]);

  // Only the sender of a text counts, through the real chat RPC.
  const calMatch = await query<string>(
    "select match_id as data from private.profiles where user_id=$1",
    [cal],
  );
  await as(bea);
  await query(
    "select public.send_message($1,$2,gen_random_uuid(),'Hello') as data",
    [bea, calMatch],
  );
  await admin();
  assert.deepEqual(await days(), [
    [ana, today],
    [bea, today],
  ]);

  // A trade action by a signed-in collector counts for that collector.
  await run(`set request.jwt.claim.sub='${cal}';
    update private.trades set version=version+1;`);
  await admin();
  assert.deepEqual(await days(), [
    [ana, today],
    [bea, today],
    [cal, today],
  ]);

  // Collectors cannot read or write activity, metrics or the jobs.
  await as(ana);
  for (const sql of [
    "select * from private.activity_days",
    "select * from private.daily_metrics",
    "select private.close_activity_day()",
    `insert into private.activity_days values('${ana}','2026-01-01')`,
  ])
    await assert.rejects(run(sql), /permission denied/);
  await admin();
});

test("daily totals carry no identities, old activity expires and erased accounts vanish", async (t) => {
  const { run, query, admin, as, stock, days, today } = await setup(t);
  await as(ana);
  await stock(ana, 0, "001");
  await as(bea);
  await stock(bea, 0, "1");
  await admin();
  await run(`
    insert into private.activity_days values
      ('${ana}',current_date-3),('${cal}',current_date-10),('${cal}',current_date-31);
    insert into private.trades(edition,proposer,recipient,state,expires_at,accepted_at,completed_at)
      values('fixture-special','${ana}','${bea}','completed',now(),now(),now());`);

  await run(`select private.summarize_day(current_date)`);
  const row = await query<Record<string, unknown>>(
    "select to_jsonb(m) - 'computed_at' as data from private.daily_metrics m",
  );
  assert.deepEqual(row, {
    day: today,
    dau: 2,
    wau: 2,
    mau: 3,
    registrations: 3,
    trades_proposed: 1,
    trades_accepted: 1,
    trades_completed: 1,
    messages_sent: 0,
  });
  // Recomputing replaces the row instead of adding one.
  await run(`select private.summarize_day(current_date)`);
  assert.equal(
    await query("select count(*)::int as data from private.daily_metrics"),
    1,
  );
  const columns = await query<string[]>(
    `select array_agg(column_name::text order by column_name) as data
       from information_schema.columns
      where table_schema='private' and table_name='daily_metrics'`,
  );
  assert.ok(columns.every((c) => !/user|alias|email|area|edition/.test(c)));

  // The daily job summarizes yesterday and keeps only the last 30 days.
  await run("select private.close_activity_day()");
  assert.deepEqual(
    (await days()).map(([id]) => id),
    [ana, ana, bea, cal],
  );
  assert.equal(
    await query(
      "select count(*)::int as data from private.daily_metrics where day=current_date-1",
    ),
    1,
  );

  // Erasure keeps an inactive profile here (trade history) and drops its activity.
  await run(`delete from auth.users where id='${ana}'`);
  assert.deepEqual(
    (await days()).map(([id]) => id),
    [bea, cal],
  );
  // A profile without history is deleted and its activity cascades.
  await run(`delete from auth.users where id='${cal}'`);
  assert.deepEqual(
    (await days()).map(([id]) => id),
    [bea],
  );
});
