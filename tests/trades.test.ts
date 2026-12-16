import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

type Trade = {
  id: string;
  state: string;
  version: number;
  role: string;
  partner: { id: string; alias: string };
  give: string[];
  receive: string[];
};

const migrations = [
  "000100_accounts",
  "000200_inventory",
  "000300_matching",
  "000400_trades",
];
const user = (index: number) =>
  "10000000-0000-4000-8000-" + String(index).padStart(12, "0");
const [ana, bea, cal, dan] = [user(1), user(2), user(3), user(4)];

async function setup(t: { after: (close: () => Promise<void>) => void }) {
  const db = new PGlite();
  t.after(() => db.close());
  // Simulate only the auth schema and database roles in an ephemeral database.
  await db.exec(`
 create publication supabase_realtime;
 create role authenticated;
 create role anon;
 create schema auth;
 create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated;`);
  for (const name of migrations)
    await db.exec(
      readFileSync(`supabase/migrations/20261216${name}.sql`, "utf8"),
    );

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
          edition: "special-demo",
          code,
          quantity,
        })),
      ),
    ]);

  // Every collector is discoverable in Athens for the special edition.
  const people: [string, string, Record<string, number>][] = [
    [ana, "Ana", { "001": 2, A1: 2 }],
    [bea, "Bea", { "1": 2, B2: 2 }],
    [cal, "Cal", { B1: 2 }],
    [dan, "Dan", {}],
  ];
  for (const [id] of people)
    await query("insert into auth.users values ($1,'{\"adult\":true}')", [id]);
  for (const [id, alias, codes] of people) {
    await as(id);
    await query("select public.save_collector_profile($1,'en','athens',true)", [
      alias,
    ]);
    await query(
      "select public.save_match_settings($1,'special-demo',0::smallint)",
      [id],
    );
    if (Object.keys(codes).length) await stock(id, 0, codes);
  }
  await admin();
  const slot = await query<number>(`
    with v as (insert into private.venues(area,name) values ('athens','Synthetic Hall') returning id)
    insert into private.slots(venue_id,starts_at,ends_at,capacity)
    select id,now()+interval '24 hours',now()+interval '26 hours',3 from v returning id as data`);

  const matchId = async (viewer: string, alias: string) => {
    await as(viewer);
    const list = await query<{ matches: { id: string; alias: string }[] }>(
      "select public.collector_matches($1,'special-demo') as data",
      [viewer],
    );
    const found = list.matches.find((m) => m.alias === alias);
    assert.ok(found, `${alias} should be visible to ${viewer}`);
    return found.id;
  };
  const propose = (
    actor: string,
    match: string,
    give: string[],
    receive: string[],
    request = randomUUID(),
    slotId: number = slot,
  ) =>
    query<Trade>(
      "select public.propose_trade($1,$2,'special-demo',$3,$4,$5::text[],$6::text[]) as data",
      [actor, request, match, slotId, give, receive],
    );
  const accept = (actor: string, trade: Trade, request = randomUUID()) =>
    query<Trade>("select public.accept_trade($1,$2,$3,$4) as data", [
      actor,
      request,
      trade.id,
      trade.version,
    ]);
  const cancel = (actor: string, trade: Trade, request = randomUUID()) =>
    query<Trade>("select public.cancel_trade($1,$2,$3,$4) as data", [
      actor,
      request,
      trade.id,
      trade.version,
    ]);
  const holds = async () => {
    await admin();
    return (
      await db.query(`
        select (select coalesce(sum(reserved),0)::int from private.inventory) reserved,
          (select count(*)::int from private.incoming_claims) claims,
          (select booked from private.slots limit 1) booked,
          (select sum(quantity)::int from private.inventory) copies`)
    ).rows[0] as {
      reserved: number;
      claims: number;
      booked: number;
      copies: number;
    };
  };
  return {
    db,
    run,
    query,
    admin,
    as,
    stock,
    slot,
    matchId,
    propose,
    accept,
    cancel,
    holds,
  };
}

test("competing acceptances reserve one spare once and retries are idempotent", async (t) => {
  const { run, query, as, stock, matchId, propose, accept, cancel, holds } =
    await setup(t);
  const before = await holds();
  assert.deepEqual(before, { reserved: 0, claims: 0, booked: 0, copies: 10 });

  const beaId = await matchId(ana, "Bea");
  const calId = await matchId(ana, "Cal");
  await as(ana);
  const request = randomUUID();
  const toBea = await propose(ana, beaId, ["001"], ["1"], request);
  assert.equal(toBea.state, "proposed");
  assert.equal(toBea.role, "proposer");
  assert.deepEqual(
    [toBea.partner.alias, toBea.give, toBea.receive],
    ["Bea", ["001"], ["1"]],
  );
  assert.ok(!JSON.stringify(toBea).includes(bea), "no partner user ID");
  assert.deepEqual(
    await propose(ana, beaId, ["001"], ["1"], request),
    toBea,
    "same request replays the stored response",
  );
  await assert.rejects(
    propose(ana, beaId, ["A1"], ["1"], request),
    /reused for a different command/,
  );
  await assert.rejects(
    propose(ana, beaId, ["001", "A1"], ["1"]),
    /same number each way/,
  );
  await assert.rejects(
    propose(ana, beaId, ["001"], ["B1"]),
    /No longer available: B1/,
  );
  await assert.rejects(
    propose(ana, beaId, ["1"], ["001"]),
    /No longer available/,
  );
  await assert.rejects(
    propose(ana, beaId, ["001"], ["1"], undefined, 999),
    /upcoming public slot/,
  );
  // Proposals reserve nothing, so the same spare can be offered to Cal too.
  const toCal = await propose(ana, calId, ["001"], ["B1"]);
  assert.deepEqual(await holds(), before);

  await as(dan);
  assert.deepEqual(
    await query("select public.my_trades($1) as data", [dan]),
    [],
  );
  await assert.rejects(accept(dan, toBea), /Trade not found/);
  await assert.rejects(cancel(dan, toBea), /Trade not found/);
  await assert.rejects(
    query("select public.my_trades($1) as data", [bea]),
    /Wrong or inactive/,
  );
  await assert.rejects(
    run("select * from private.trades"),
    /permission denied/,
  );
  await assert.rejects(
    run("select private.expire_trades()"),
    /permission denied/,
  );
  await assert.rejects(
    run("select private.release_trade(null)"),
    /permission denied/,
  );
  await as(ana);
  await assert.rejects(accept(ana, toBea), /Only the recipient/);

  await as(bea);
  const [incoming] = await query<Trade[]>(
    "select public.my_trades($1) as data",
    [bea],
  );
  assert.deepEqual(
    [
      incoming?.role,
      incoming?.give,
      incoming?.receive,
      incoming?.partner.alias,
    ],
    ["recipient", ["1"], ["001"], "Ana"],
  );
  await assert.rejects(accept(bea, { ...toBea, version: 7 }), /Trade changed/);
  const acceptRequest = randomUUID();
  const accepted = await accept(bea, toBea, acceptRequest);
  assert.equal(accepted.state, "accepted");
  assert.equal(accepted.version, 2);
  assert.deepEqual(await accept(bea, toBea, acceptRequest), accepted);
  assert.deepEqual(await holds(), {
    ...before,
    reserved: 2,
    claims: 2,
    booked: 1,
  });

  // The race loser sees which code went, and nothing changes.
  await as(cal);
  await assert.rejects(accept(cal, toCal), /No longer available: 001/);
  assert.deepEqual(await holds(), {
    ...before,
    reserved: 2,
    claims: 2,
    booked: 1,
  });

  // Reserved stock and its retained copy cannot be edited away.
  await as(ana);
  await assert.rejects(stock(ana, 1, { "001": 1 }), /check constraint/);
  await assert.rejects(stock(ana, 1, { "001": 0 }), /reserved/);
  await as(bea);
  await assert.rejects(stock(bea, 1, { "1": 1 }), /check constraint/);

  await as(ana);
  const cancelled = await cancel(ana, accepted);
  assert.equal(cancelled.state, "cancelled");
  assert.deepEqual(await holds(), before);
  await assert.rejects(cancel(ana, cancelled), /Trade changed/);
  assert.deepEqual(await holds(), before);

  // The released spare can now go to Cal.
  await as(cal);
  assert.equal((await accept(cal, toCal)).state, "accepted");
  assert.deepEqual(await holds(), {
    ...before,
    reserved: 2,
    claims: 2,
    booked: 1,
  });
});

test("expiry, rejection, blocks and limits release holds exactly once", async (t) => {
  const {
    db,
    run,
    query,
    admin,
    as,
    slot,
    matchId,
    propose,
    accept,
    cancel,
    holds,
  } = await setup(t);
  const before = await holds();
  const beaId = await matchId(ana, "Bea");
  const calId = await matchId(ana, "Cal");
  await as(ana);
  const toBea = await propose(ana, beaId, ["001"], ["1"]);
  const toCal = await propose(ana, calId, ["001"], ["B1"]);
  await as(cal);
  const rejected = await cancel(cal, toCal);
  assert.equal(rejected.state, "rejected");
  await as(ana);
  const late = await propose(ana, calId, ["001"], ["B1"]);
  await admin();
  await run(
    `update private.trades set expires_at=now()-interval '1 second' where id='${late.id}'`,
  );
  await as(cal);
  await assert.rejects(accept(cal, late), /Trade expired/);

  await as(bea);
  await accept(bea, toBea);
  assert.deepEqual(await holds(), {
    ...before,
    reserved: 2,
    claims: 2,
    booked: 1,
  });
  await run(
    `update private.trades set expires_at=now()-interval '1 second' where id='${toBea.id}'`,
  );
  assert.equal(
    await query<number>("select private.expire_trades() as data"),
    2,
  );
  assert.equal(
    await query<number>("select private.expire_trades() as data"),
    0,
  );
  assert.deepEqual(await holds(), before);
  const states = (
    await db.query<{ state: string }>(
      "select state from private.trades order by created_at, id",
    )
  ).rows
    .map((r) => r.state)
    .sort();
  assert.deepEqual(states, ["expired", "expired", "rejected"]);

  // A block before handover cancels open trades in both directions.
  await as(ana);
  const again = await propose(ana, beaId, ["001"], ["1"]);
  await as(bea);
  await accept(bea, again);
  const pending = await (async () => {
    await as(ana);
    return propose(ana, beaId, ["A1"], ["B2"]);
  })();
  assert.equal(pending.state, "proposed");
  const anaId = await matchId(bea, "Ana");
  await as(bea);
  assert.equal(
    await query<boolean>(
      "select public.block_collector_match($1,'special-demo',$2) as data",
      [bea, anaId],
    ),
    true,
  );
  assert.deepEqual(await holds(), before);
  await as(ana);
  const mine = await query<Trade[]>("select public.my_trades($1) as data", [
    ana,
  ]);
  assert.deepEqual(
    mine
      .filter((x) => [again.id, pending.id].includes(x.id))
      .map((x) => x.state),
    ["cancelled", "cancelled"],
  );
  await assert.rejects(
    propose(ana, beaId, ["001"], ["1"]),
    /Match unavailable/,
  );

  // At most five open trades per pair.
  for (let i = 0; i < 5; i++) await propose(ana, calId, ["001"], ["B1"]);
  await assert.rejects(
    propose(ana, calId, ["001"], ["B1"]),
    /Too many open trades/,
  );

  // A full slot cannot be accepted.
  await admin();
  await run(`update private.slots set capacity=1, booked=1 where id=${slot}`);
  const [open] = (
    await (async () => {
      await as(cal);
      return query<Trade[]>("select public.my_trades($1) as data", [cal]);
    })()
  ).filter((x) => x.state === "proposed");
  assert.ok(open);
  await assert.rejects(accept(cal, open), /Slot unavailable/);
});
