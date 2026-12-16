import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

test("migration isolates identities, limits privileges and records area withdrawal", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const run = (s: string) => db.exec(s);
  const rows = async (s: string) => (await db.query(s)).rows;
  const one = "10000000-0000-4000-8000-000000000001",
    two = "20000000-0000-4000-8000-000000000002",
    three = "30000000-0000-4000-8000-000000000003";
  // Simulate only the auth schema and database roles in an ephemeral database.
  await run(`
 create role authenticated;
 create role anon;
 create schema auth;
 create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated;`);
  await run(
    readFileSync("supabase/migrations/20261216000100_accounts.sql", "utf8"),
  );
  await assert.rejects(
    run(`insert into auth.users values ('${one}',null)`),
    /Adult/,
  );
  for (const id of [one, two, three])
    await run(`insert into auth.users values ('${id}','{"adult":true}')`);
  const asUser = async (id: string) =>
    run(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`);
  await run("set role anon");
  await assert.rejects(
    run("select public.collector_profile()"),
    /permission denied/,
  );
  await assert.rejects(
    run("select * from private.profiles"),
    /permission denied/,
  );
  await asUser(one);
  await run("select public.save_collector_profile('Aster','el','athens',true)");
  await assert.rejects(
    run("select public.save_collector_profile('Other','en','piraeus',false)"),
    /consent/,
  );
  await assert.rejects(
    run("select public.save_collector_profile('Other','en','unknown',true)"),
    /foreign key/,
  );
  await assert.rejects(
    run("update private.profiles set active=true"),
    /permission denied/,
  );
  await assert.rejects(
    run(
      `insert into private.profile_locations(user_id,area) values ('${two}','athens')`,
    ),
    /row-level security/,
  );
  for (const id of [two, three]) {
    await asUser(id);
    assert.deepEqual(await rows("select user_id from private.profiles"), [
      { user_id: id },
    ]);
    assert.deepEqual(await rows("select * from private.profile_locations"), []);
    await run(`delete from private.profile_locations where user_id='${one}'`);
    await assert.rejects(
      run("select public.save_collector_profile('aster','en',null,false)"),
      /unique/,
    );
  }
  await asUser(one);
  assert.deepEqual(await rows("select public.collector_profile() as profile"), [
    { profile: { alias: "Aster", language: "el", area: "athens" } },
  ]);
  await run("select public.save_collector_profile('Aster','el',null,false)");
  assert.deepEqual(await rows("select * from private.profile_locations"), []);
  await run("reset role");
  assert.deepEqual(
    await rows(
      "select granted from private.location_events order by recorded_at, granted desc",
    ),
    [{ granted: true }, { granted: false }],
  );
  await run("update private.profiles set active=false");
  await asUser(one);
  assert.deepEqual(await rows("select * from private.profiles"), []);
  await assert.rejects(
    run("select public.save_collector_profile('Aster','el',null,false)"),
    /Inactive/,
  );
});
