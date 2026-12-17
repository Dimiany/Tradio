import test from "node:test";
import assert from "node:assert/strict";
import { fixtureMigrations } from "./migrations";
import { parseTrust } from "../src/trustParse";
import { PGlite } from "@electric-sql/pglite";

const user = (index: number) =>
  "10000000-0000-4000-8000-" + String(index).padStart(12, "0");
const [ana, bea, cal, dan, eve] = [user(1), user(2), user(3), user(4), user(5)];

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
  const admin = () => run("reset role");
  const as = (id: string) =>
    run(
      `reset role; set role authenticated; set request.jwt.claim.sub='${id}'`,
    );
  const stock = (id: string, revision: number, codes: Record<string, number>) =>
    query("select public.commit_inventory($1,$2,$3::jsonb) as data", [
      id,
      revision,
      JSON.stringify(
        Object.entries(codes).map(([code, quantity]) => ({
          edition: "fixture-special",
          code,
          quantity,
        })),
      ),
    ]);
  const profile = (alias: string, area: string | null) =>
    query(
      "select public.save_collector_profile($1,'en',$2::text,$2::text is not null) as data",
      [alias, area],
    );
  const signUp = (id: string, terms = true) =>
    query("insert into auth.users(id,raw_user_meta_data) values ($1,$2)", [
      id,
      JSON.stringify(terms ? { adult: true, terms: 1 } : { adult: true }),
    ]);

  const people: [string, string, string | null, Record<string, number>][] = [
    [ana, "Ana", "athens", { "001": 4, A1: 2 }],
    [bea, "Bea", "athens", { "1": 3, B2: 2 }],
    [cal, "Cal", null, { B1: 2, "001": 1 }],
    [dan, "Dan", "athens", {}],
  ];
  for (const [id, alias, area, codes] of people) {
    await admin();
    await signUp(id);
    await as(id);
    await profile(alias, area);
    if (Object.keys(codes).length) await stock(id, 0, codes);
  }
  await admin();
  await signUp(eve, false);

  const match = await query<string>(
    "select match_id as data from private.profiles where user_id=$1",
    [bea],
  );
  async function check(
    tier: string,
    completedTrades: number,
    completionRate: number | null,
    replyRate: number | null,
  ) {
    await as(ana);
    const card = await query(
      "select public.collector_card($1,$2,'fixture-special') as data",
      [ana, match],
    );
    const search = await query<{ results: { id: string }[] }>(
      "select public.search_collectors($1,'fixture-special',0) as data",
      [ana],
    );
    for (const entry of [card, search.results.find((r) => r.id === match)])
      assert.deepEqual(parseTrust(entry), {
        tier,
        completedTrades,
        completionRate,
        replyRate,
      });
    await admin();
  }
  return { run, check, as, match, query };
}

test("trust parser omits absent and malformed badges", () => {
  const valid = {
    tier: "top",
    completedTrades: 20,
    completionRate: 98,
    replyRate: 92,
  };
  for (const entry of [
    {},
    null,
    { ...valid, tier: "fake" },
    { ...valid, completedTrades: -1 },
    { ...valid, replyRate: 101 },
    { ...valid, completionRate: 99.1 },
  ])
    assert.equal(parseTrust(entry), undefined);
});

test("card and search agree on history, replies, thresholds and reports", async (t) => {
  const { run, check, as, match, query } = await setup(t);
  await check("new", 0, null, null);
  await run(`
    insert into private.trades(edition,proposer,recipient,state,expires_at,accepted_at)
      select 'fixture-special','${ana}','${bea}','completed',now(),now() from generate_series(1,3);
    insert into private.trades(edition,proposer,recipient,state,expires_at)
      values('fixture-special','${bea}','${cal}','expired',now());
    insert into private.conversations(user_a,user_b) values
      ('${ana}','${bea}'),('${bea}','${cal}'),('${bea}','${dan}');
    insert into private.messages(conversation_id,sender,kind,client_id,body)
      select id,case when user_a='${bea}' then user_b else user_a end,'text',gen_random_uuid(),'Hello'
      from private.conversations cross join generate_series(1,2);
    insert into private.messages(conversation_id,sender,kind,client_id,body,hidden_at)
      select id,'${bea}','text',gen_random_uuid(),'Hi',case when user_b='${dan}' then now() end
      from private.conversations;
    insert into private.messages(conversation_id,kind,body)
      select id,'system','accepted' from private.conversations;
  `);
  await check("new", 3, 100, 67);
  await run(`insert into private.trade_ratings(trade_id,rater,ratee,stars,created_at)
    select id,proposer,recipient,4,now()-interval '10 days' from private.trades where state='completed' limit 1`);
  await check("trusted", 3, 100, 67);
  await run(`insert into private.trades(edition,proposer,recipient,state,expires_at,accepted_at)
    values('fixture-special','${bea}','${cal}','cancelled',now(),now())`);
  await check("new", 3, 75, 67);
  await run(`
    insert into private.trades(edition,proposer,recipient,state,expires_at,accepted_at)
      select 'fixture-special','${ana}','${bea}','completed',now(),now() from generate_series(1,17);
    insert into private.trade_ratings(trade_id,rater,ratee,stars,created_at)
      select id,proposer,recipient,5,now()-row_number() over()*interval '31 days'-interval '10 days'
      from private.trades where state='completed' and id not in(select trade_id from private.trade_ratings) limit 4;
    update private.messages set hidden_at=null;
  `);
  await check("top", 20, 95, 100);
  await run(`insert into private.trade_reports(trade_id,reporter,reason)
    select id,'${ana}','other' from private.trades where state='completed' limit 1`);
  await check("new", 20, 95, 100);
  await run("update private.trade_reports set status='resolved'");
  await check("top", 20, 95, 100);
  await run(
    `insert into private.message_reports(reporter,reported,reason,body) values ('${cal}','${bea}','spam','Hello')`,
  );
  await check("new", 20, 95, 100);
  await run("update private.message_reports set status='resolved'");
  await run(
    "update private.trades set accepted_at=now() where state='expired'",
  );
  await check("trusted", 20, 91, 100);
  await as(cal);
  await assert.rejects(
    query("select public.collector_card($1,$2,'fixture-special') as data", [
      ana,
      match,
    ]),
    { code: "42501" },
  );
  await assert.rejects(run("select private.trust_stats(null,null)"), {
    code: "42501",
  });
  await run("reset role; set role anon");
  await assert.rejects(
    query("select public.search_collectors($1,'fixture-special',0) as data", [
      ana,
    ]),
    { code: "42501" },
  );
});
