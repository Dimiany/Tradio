import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { database } from "./database";

type Line = { code: string; units: number };
type Trade = {
  id: string;
  state: string;
  version: number;
  completion: string | null;
  slot: unknown;
  give: Line[];
  receive: Line[];
  confirmed: { me: boolean; partner: boolean };
  cancelRequested: { me: boolean; partner: boolean };
  reported: boolean;
  rated: boolean;
};
type Reputation = {
  rating: number | null;
  ratings: number;
  automaticRatings: number;
  completed: number;
  newCollector: boolean;
  verified: boolean;
};
type Result = {
  id: string;
  alias: string;
  band: number | null;
  mutual: number;
  canReceive: number;
  canGive: number;
  receive: string[];
  give: string[];
};
type Search = { page: number; hasMore: boolean; results: Result[] };
type Card = {
  alias: string;
  duplicates: { code: string; available: number }[];
  missing: string[];
  reputation: Reputation;
};

const user = (index: number) =>
  "10000000-0000-4000-8000-" + String(index).padStart(12, "0");
const [ana, bea, cal, dan, eve] = [user(1), user(2), user(3), user(4), user(5)];

async function setup(t: { after: (close: () => Promise<void>) => void }) {
  const db = await database(t);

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

  const search = async (viewer: string, page = 0) => {
    await as(viewer);
    return query<Search>(
      "select public.search_collectors($1,'fixture-special',$2) as data",
      [viewer, page],
    );
  };
  const card = async (viewer: string, id: string) => {
    await as(viewer);
    return query<Card>(
      "select public.collector_card($1,$2,'fixture-special') as data",
      [viewer, id],
    );
  };
  const idOf = async (viewer: string, alias: string) => {
    const found = (await search(viewer)).results.find((r) => r.alias === alias);
    assert.ok(found, `${alias} should be visible`);
    return found.id;
  };
  const propose = async (
    actor: string,
    match: string,
    give: Line[],
    receive: Line[],
    request = randomUUID(),
  ) => {
    await as(actor);
    return query<Trade>(
      "select public.propose_trade($1,$2,'fixture-special',$3,$4::jsonb,$5::jsonb) as data",
      [actor, request, match, JSON.stringify(give), JSON.stringify(receive)],
    );
  };
  const command =
    (name: "accept" | "cancel" | "confirm") =>
    async (actor: string, trade: Trade, request = randomUUID()) => {
      await as(actor);
      return query<Trade>(`select public.${name}_trade($1,$2,$3,$4) as data`, [
        actor,
        request,
        trade.id,
        trade.version,
      ]);
    };
  const report = async (actor: string, trade: Trade, reason = "no_show") => {
    await as(actor);
    return query<Trade>("select public.report_trade($1,$2,$3) as data", [
      actor,
      trade.id,
      reason,
    ]);
  };
  const rate = async (
    actor: string,
    trade: Trade,
    stars: number,
    tags: string[] = [],
  ) => {
    await as(actor);
    return query("select public.rate_trade($1,$2,$3,$4::text[]) as data", [
      actor,
      trade.id,
      stars,
      tags,
    ]);
  };
  const totals = async () => {
    await admin();
    return (
      await db.query(`
        select (select coalesce(sum(reserved),0)::int from private.inventory) reserved,
          (select count(*)::int from private.incoming_claims) claims,
          (select sum(quantity)::int from private.inventory) copies`)
    ).rows[0] as { reserved: number; claims: number; copies: number };
  };
  const owned = async (id: string) => {
    await admin();
    const rows = (
      await db.query<{ code: string; quantity: number }>(
        'select code,quantity from private.inventory where user_id=$1 order by code collate "C"',
        [id],
      )
    ).rows;
    return Object.fromEntries(rows.map((r) => [r.code, r.quantity]));
  };
  const state = async (id: string) => {
    await admin();
    return (
      await db.query<{ state: string; completion: string | null }>(
        "select state,completion from private.trades where id=$1",
        [id],
      )
    ).rows[0];
  };
  return {
    db,
    run,
    query,
    admin,
    as,
    stock,
    profile,
    signUp,
    search,
    card,
    idOf,
    propose,
    accept: command("accept"),
    cancel: command("cancel"),
    confirm: command("confirm"),
    report,
    rate,
    totals,
    owned,
    state,
  };
}

test("signed-in collectors search and see public cards with verification", async (t) => {
  const { run, query, admin, as, profile, signUp, search, card, idOf } =
    await setup(t);

  await assert.rejects(search(eve), /Accept the current terms/);
  await assert.rejects(
    query("select public.accept_terms($1,2)", [eve]),
    /Outdated terms/,
  );
  await query("select public.accept_terms($1,1)", [eve]);
  await assert.rejects(search(eve), /choose an alias/);
  await assert.rejects(profile("", null), /Alias required/);
  await assert.rejects(
    query("select public.save_avatar($1,'a99')", [eve]),
    /check constraint/,
  );
  await query("select public.save_avatar($1,'a07')", [eve]);
  await run("reset role; set role anon");
  await assert.rejects(
    query("select public.search_collectors($1,'fixture-special',0)", [ana]),
    /permission denied/,
  );

  const first = await search(ana);
  assert.equal(first.hasMore, false);
  assert.deepEqual(
    first.results.map(
      ({ alias, band, mutual, canReceive, canGive, receive, give }) => ({
        alias,
        band,
        mutual,
        canReceive,
        canGive,
        receive,
        give,
      }),
    ),
    [
      {
        alias: "Bea",
        band: 0,
        mutual: 2,
        canReceive: 2,
        canGive: 2,
        receive: ["1", "B2"],
        give: ["A1", "001"],
      },
      {
        alias: "Cal",
        band: null,
        mutual: 1,
        canReceive: 1,
        canGive: 1,
        receive: ["B1"],
        give: ["A1"],
      },
    ],
  );
  assert.ok(!JSON.stringify(first).includes(bea), "no user IDs in results");

  // Ten per page, then the rest.
  for (let i = 0; i < 12; i++) {
    const id = user(100 + i);
    await admin();
    await signUp(id);
    await query("update private.profiles set alias=$2 where user_id=$1", [
      id,
      "Extra" + i,
    ]);
    await query(
      "insert into private.inventory(user_id,edition,code,quantity) values ($1,'fixture-special','C1',2)",
      [id],
    );
  }
  const page0 = await search(ana);
  const page1 = await search(ana, 1);
  assert.equal(page0.results.length, 10);
  assert.equal(page0.hasMore, true);
  assert.equal(page0.results[0]?.alias, "Bea");
  assert.equal(page1.results.length, 4);
  assert.equal(page1.hasMore, false);

  const beaId = await idOf(ana, "Bea");
  const beaCard = await card(ana, beaId);
  assert.deepEqual(beaCard.duplicates, [
    { code: "1", available: 2 },
    { code: "B2", available: 1 },
  ]);
  assert.deepEqual(beaCard.missing, ["A1", "A2", "B1", "C1", "C2", "001"]);
  assert.equal(beaCard.reputation.verified, false);
  assert.equal(beaCard.reputation.newCollector, true);
  await admin();
  await run(`update auth.users set email_confirmed_at=now() where id='${bea}'`);
  assert.equal((await card(ana, beaId)).reputation.verified, true);

  await assert.rejects(card(ana, randomUUID()), /Collector not found/);
  await admin();
  await run(`insert into private.collector_blocks values ('${bea}','${ana}')`);
  await assert.rejects(card(ana, beaId), /Collector not found/);
  assert.ok(!(await search(ana)).results.some((r) => r.alias === "Bea"));
  await as(dan);
  await assert.rejects(
    run("select * from private.trade_ratings"),
    /permission denied/,
  );
  await assert.rejects(
    run("select * from private.trade_reports"),
    /permission denied/,
  );
});

test("flexible trades reserve, cancel only mutually and settle by confirmation", async (t) => {
  const {
    query,
    as,
    stock,
    card,
    idOf,
    propose,
    accept,
    cancel,
    confirm,
    report,
    rate,
    totals,
    owned,
  } = await setup(t);
  const before = await totals();
  assert.deepEqual(before, { reserved: 0, claims: 0, copies: 14 });
  const beaId = await idOf(ana, "Bea");
  const anaId = await idOf(bea, "Ana");
  const two001 = [{ code: "001", units: 2 }];
  const one1 = [{ code: "1", units: 1 }];

  const request = randomUUID();
  const offer = await propose(ana, beaId, two001, one1, request);
  assert.equal(offer.state, "proposed");
  assert.equal(offer.slot, null);
  assert.deepEqual([offer.give, offer.receive], [two001, one1]);
  assert.deepEqual(await propose(ana, beaId, two001, one1, request), offer);
  await assert.rejects(
    propose(ana, beaId, [{ code: "001", units: 0 }], one1),
    /1 to 99 copies/,
  );
  await assert.rejects(
    propose(ana, beaId, [{ code: "Z9", units: 1 }], one1),
    /Unknown sticker/,
  );
  await assert.rejects(propose(ana, beaId, one1, one1), /appear once/);
  await assert.rejects(
    propose(ana, beaId, [{ code: "001", units: 4 }], one1),
    /No longer available: 001/,
  );
  assert.deepEqual(await totals(), before, "proposals reserve nothing");

  const accepted = await accept(bea, offer);
  assert.equal(accepted.state, "accepted");
  assert.deepEqual(await totals(), { ...before, reserved: 3, claims: 2 });
  await as(ana);
  await assert.rejects(stock(ana, 1, { "001": 2 }), /check constraint/);

  // One side asking to cancel changes nothing until the other side agrees.
  const asked = await cancel(ana, accepted);
  assert.deepEqual(
    [asked.state, asked.cancelRequested],
    ["accepted", { me: true, partner: false }],
  );
  assert.deepEqual(await totals(), { ...before, reserved: 3, claims: 2 });
  await as(bea);
  const [seen] = await query<Trade[]>("select public.my_trades($1) as data", [
    bea,
  ]);
  assert.deepEqual(seen?.cancelRequested, { me: false, partner: true });
  assert.equal((await report(ana, asked)).reported, true);

  const half = await confirm(ana, asked);
  assert.deepEqual(
    [half.state, half.confirmed],
    ["accepted", { me: true, partner: false }],
  );
  await assert.rejects(confirm(dan, half), /Trade not found/);
  await assert.rejects(report(dan, half), /Trade not found/);
  const done = await confirm(bea, half);
  assert.deepEqual([done.state, done.completion], ["completed", "confirmed"]);
  assert.deepEqual(await totals(), before, "copies are conserved");
  assert.deepEqual(await owned(ana), { "001": 2, "1": 1, A1: 2 });
  assert.deepEqual(await owned(bea), { "001": 2, "1": 2, B2: 2 });
  await as(ana);
  await assert.rejects(stock(ana, 1, { A1: 3 }), /Stale/);
  await assert.rejects(cancel(ana, done), /Trade changed/);

  await assert.rejects(rate(dan, done, 5), /Completed trade not found/);
  assert.equal(done.rated, false);
  await rate(bea, done, 5, ["punctual"]);
  await assert.rejects(rate(bea, done, 4), /Already rated/);
  const rated = async (viewer: string) => {
    await as(viewer);
    const list = await query<Trade[]>("select public.my_trades($1) as data", [
      viewer,
    ]);
    return list.find((x) => x.id === done.id)?.rated;
  };
  assert.deepEqual([await rated(bea), await rated(ana)], [true, false]);
  await assert.rejects(rate(ana, done, 4, ["spam"]), /check constraint/);
  assert.equal(
    (await card(bea, anaId)).reputation.ratings,
    0,
    "hidden until both rate",
  );
  await rate(ana, done, 4);
  const anaRep = (await card(bea, anaId)).reputation;
  assert.deepEqual(
    [anaRep.rating, anaRep.ratings, anaRep.completed],
    [5, 1, 1],
  );
  assert.equal((await card(ana, beaId)).reputation.rating, 4);

  const a1 = [{ code: "A1", units: 1 }];
  const b2 = [{ code: "B2", units: 1 }];
  const second = await accept(bea, await propose(ana, beaId, a1, b2));
  const beaAsked = await cancel(bea, second);
  const cancelled = await cancel(ana, beaAsked);
  assert.equal(cancelled.state, "cancelled");
  assert.deepEqual(await totals(), before);

  await propose(ana, beaId, a1, b2);
  await assert.rejects(propose(ana, beaId, a1, b2), /Daily proposal limit/);
});

test("automatic completion, reports, blocks, limits and deletion guard", async (t) => {
  const {
    db,
    run,
    query,
    admin,
    as,
    idOf,
    propose,
    accept,
    report,
    totals,
    owned,
    card,
    state,
  } = await setup(t);
  const before = await totals();
  const beaId = await idOf(ana, "Bea");
  const calId = await idOf(ana, "Cal");
  const line = (code: string) => [{ code, units: 1 }];
  const t1 = await accept(
    bea,
    await propose(ana, beaId, line("001"), line("1")),
  );
  const t2 = await accept(
    cal,
    await propose(ana, calId, line("A1"), line("B1")),
  );
  await report(cal, t2, "no_show");

  await admin();
  await run(
    `update private.trades set expires_at=now()-interval '1 second' where id in ('${t1.id}','${t2.id}')`,
  );
  assert.equal(
    await query<number>("select private.expire_trades() as data"),
    1,
  );
  assert.deepEqual(await state(t1.id), {
    state: "completed",
    completion: "automatic",
  });
  assert.deepEqual(
    await state(t2.id),
    { state: "accepted", completion: null },
    "an open report pauses completion",
  );
  assert.deepEqual(await owned(bea), { "001": 1, "1": 2, B2: 2 });
  const beaRep = (await card(ana, beaId)).reputation;
  assert.deepEqual(
    [beaRep.rating, beaRep.ratings, beaRep.automaticRatings],
    [5, 1, 1],
  );
  await as(ana);
  const autoDone = (
    await query<Trade[]>("select public.my_trades($1) as data", [ana])
  ).find((x) => x.id === t1.id);
  assert.equal(autoDone?.rated, false, "automatic ratings can be replaced");

  await admin();
  await assert.rejects(
    run(`delete from auth.users where id='${ana}'`),
    /Resolve pending trades/,
  );
  const reportId = (
    await db.query<{ id: string }>(
      "select id from private.trade_reports where trade_id=$1",
      [t2.id],
    )
  ).rows[0]?.id;
  assert.equal(
    await query<string>(
      "select private.resolve_report($1,'cancelled') as data",
      [reportId],
    ),
    "cancelled",
  );
  assert.deepEqual(await state(t2.id), {
    state: "cancelled",
    completion: null,
  });
  assert.deepEqual(await totals(), before);

  // A block cancels open proposals but not accepted trades.
  const t3 = await accept(
    bea,
    await propose(ana, beaId, line("001"), line("B2")),
  );
  const anaId = await idOf(bea, "Ana");
  const t4 = await propose(bea, anaId, line("1"), line("A1"));
  await admin();
  await run(`insert into private.collector_blocks values ('${bea}','${ana}')`);
  assert.equal((await state(t4.id))?.state, "cancelled");
  assert.equal((await state(t3.id))?.state, "accepted");
  await assert.rejects(
    run(`delete from auth.users where id='${bea}'`),
    /Resolve pending trades/,
  );
  await run(`delete from auth.users where id='${dan}'`);
  assert.equal(
    (await db.query("select from private.profiles where user_id=$1", [dan]))
      .rows.length,
    0,
  );

  // At most ten pending trades. Older proposals do not count against the daily limit.
  const calSees = await idOf(cal, "Ana");
  await admin();
  await run(`
    insert into private.trades(edition,proposer,recipient,expires_at,created_at)
    select 'fixture-special','${cal}','${eve}',now()+interval '1 day',now()-interval '2 days'
    from generate_series(1,10)`);
  await assert.rejects(
    propose(cal, calSees, line("B1"), line("A1")),
    /Too many pending trades/,
  );
});

test("a spare given away offline after proposal cannot be reserved after stock correction", async (t) => {
  const { idOf, propose, as, stock, accept, totals, search } = await setup(t);
  const offer = await propose(
    ana,
    await idOf(ana, "Bea"),
    [{ code: "001", units: 1 }],
    [{ code: "1", units: 1 }],
  );
  await as(ana);
  await stock(ana, 1, { "001": 1 });
  const before = await totals();
  await assert.rejects(accept(bea, offer), /No longer available/);
  assert.deepEqual(await totals(), before);
  assert.equal(
    (await search(bea)).results
      .find((r) => r.alias === "Ana")
      ?.receive.includes("001"),
    false,
  );
});

test("watch access, cap per album, replacement lists and erasure", async (t) => {
  const { as, run, admin, query, stock } = await setup(t);
  const list = () =>
    query("select my_watches($1,'fixture-special') data", [dan]);
  const watch = () =>
    query("select watch_sticker($1,'fixture-special','A1')", [dan]);
  for (const role of ["anon", "authenticated"]) {
    await as(cal);
    if (role === "anon") await run("set role anon");
    for (const sql of [
      "watch_sticker($1,'fixture-special','A1')",
      "unwatch_sticker($1,'fixture-special','A1')",
      "my_watches($1,'fixture-special')",
    ]) {
      await assert.rejects(query("select " + sql, [dan]), { code: "42501" });
    }
    await assert.rejects(run("select private.match_watches()"), {
      code: "42501",
    });
    await assert.rejects(run("select * from private.sticker_watches"), {
      code: "42501",
    });
  }
  await as(dan);
  await run(`select watch_sticker('${dan}','fixture-hoops',i::text) from generate_series(1,50) i;
 select watch_sticker('${dan}','fixture-hoops','50')`);
  await assert.rejects(
    run(`select watch_sticker('${dan}','fixture-hoops','51')`),
    { code: "PT429" },
  );
  await watch();
  await watch();
  assert.deepEqual(await list(), [{ code: "A1", available: true }]);
  for (let i = 0; i < 2; i++)
    await query("select unwatch_sticker($1,'fixture-special','A1')", [dan]);
  assert.deepEqual(await list(), []);
  await watch();
  await stock(dan, 0, { A1: 1 });
  assert.deepEqual(await list(), []);
  await assert.rejects(watch(), { code: "22023" });
  const missing = (revision: number, codes: string[]) =>
    query("select commit_collection($1,$2,$3)", [
      dan,
      revision,
      JSON.stringify([
        { edition: "fixture-special", mode: "missing", missing: codes },
      ]),
    ]);
  await missing(1, ["A1"]);
  await watch();
  await missing(2, ["A1", "1"]);
  assert.deepEqual(await list(), [{ code: "A1", available: true }]);
  await missing(3, ["1"]);
  assert.deepEqual(await list(), []);
  await admin();
  await run(`delete from auth.users where id='${dan}'`);
  assert.equal(
    await query("select count(*)::int data from private.sticker_watches"),
    0,
  );
});

test("watch job checks country, blocks, visibility, cooldown, bell and push", async (t) => {
  const { as, run, admin, query, profile, stock } = await setup(t);
  await as(dan);
  const watch = () =>
    query("select watch_sticker($1,'fixture-special','A1')", [dan]);
  await watch();
  await query(
    "select save_push_subscription($1,'https://fcm.googleapis.com/send/watch','B'||repeat('A',86),repeat('A',22),'en')",
    [dan],
  );
  const match = async () => {
    await admin();
    return query("select private.match_watches() data");
  };
  let revision = 1;
  const free = async () => {
    await as(ana);
    await stock(ana, revision, { A1: revision + 3 });
    revision++;
  };
  const check = async (available: boolean) => {
    await as(dan);
    assert.deepEqual(
      await query("select my_watches($1,'fixture-special') data", [dan]),
      [{ code: "A1", available }],
    );
  };
  for (const area of ["cy", null, "other"]) {
    await as(dan);
    await profile("Dan", area);
    await free();
    await check(false);
    assert.equal(await match(), 0);
  }
  await as(dan);
  await profile("Dan", "gr");
  await admin();
  await run(
    `insert into private.incoming_claims(receiver,edition,code) values ('${dan}','fixture-special','A1')`,
  );
  await free();
  await check(false);
  assert.equal(await match(), 0);
  await run("delete from private.incoming_claims");
  for (const hidden of ["alias=null", "terms_version=null", "active=false"]) {
    await free();
    await admin();
    await run(`update private.profiles set ${hidden} where user_id='${ana}'`);
    await check(false);
    assert.equal(await match(), 0);
    await run(
      `update private.profiles set alias='Ana',terms_version=1,active=true where user_id='${ana}'`,
    );
  }
  for (const [a, b] of [
    [dan, ana],
    [ana, dan],
  ]) {
    await admin();
    await run(`insert into private.collector_blocks values ('${a}','${b}')`);
    await free();
    await check(false);
    assert.equal(await match(), 0);
    await run("delete from private.collector_blocks");
  }
  await as(ana);
  const mode = (mode: string) =>
    query("select commit_collection($1,$2,$3)", [
      ana,
      revision++,
      JSON.stringify([{ edition: "fixture-special", mode, missing: [] }]),
    ]);
  await mode("missing");
  await free();
  await check(true);
  assert.equal(await match(), 1);
  await as(ana);
  await mode("full");
  await check(true);
  assert.equal(await match(), 0);
  await as(dan);
  assert.equal(
    await query("select (my_notifications($1)->>'unread')::int data", [dan]),
    0,
  );
  assert.equal(
    await query("select mark_notifications_read($1) data", [dan]),
    0,
  );
  const bell = await query<{ items: Record<string, unknown>[] }>(
    "select my_notifications($1,null,30,true) data",
    [dan],
  );
  const item = bell.items[0]!;
  assert.deepEqual(
    [
      item.event,
      item.edition,
      item.code,
      item.partner,
      item.tradeId,
      item.read,
    ],
    ["spare_available", "fixture-special", "A1", null, null, false],
  );
  await admin();
  await run("set role service_role");
  const claim = () =>
    query<{ payload: unknown }[]>("select claim_push_deliveries(20) data");
  assert.deepEqual(
    (await claim()).map((r) => r.payload),
    [
      {
        event: "spare_available",
        notification_id: String(item.id),
        edition: "fixture-special",
        code: "A1",
      },
    ],
  );
  assert.deepEqual(await claim(), []);
  await as(dan);
  await query("select unwatch_sticker($1,'fixture-special','A1')", [dan]);
  await admin();
  await run(
    "update private.push_deliveries set status='retry';set role service_role",
  );
  assert.deepEqual(await claim(), []);
  await as(dan);
  await watch();
  await free();
  assert.equal(await match(), 0);
  await run(
    "update private.sticker_watches set notified_at=now()-interval '7 days'",
  );
  await free();
  assert.equal(await match(), 1);
});

test("five watch alerts per rolling day across batches", async (t) => {
  const { as, run, admin, query } = await setup(t);
  await as(dan);
  await run(
    `select watch_sticker('${dan}','fixture-hoops',i::text) from generate_series(1,7) i`,
  );
  await admin();
  const add = async (from: number, to: number) => {
    await run(
      `insert into private.inventory(user_id,edition,code,quantity) select '${ana}','fixture-hoops',i::text,2 from generate_series(${from},${to}) i`,
    );
    return query("select private.match_watches() data");
  };
  assert.equal(await add(1, 3), 3);
  assert.equal(await add(4, 6), 2);
  await run(
    "update private.notifications set created_at=now()-interval '25 hours'",
  );
  assert.equal(await add(7, 7), 1);
});

test("reserved spare alerts a third collector only after mutual cancellation", async (t) => {
  const { as, query, admin, propose, idOf, accept, cancel, confirm, run } =
    await setup(t);
  const match = async () => {
    await admin();
    return query("select private.match_watches() data");
  };
  const partner = await idOf(ana, "Bea");
  const offer = () =>
    propose(
      ana,
      partner,
      [{ code: "A1", units: 1 }],
      [{ code: "1", units: 1 }],
    );
  await as(dan);
  await query("select watch_sticker($1,'fixture-special','A1')", [dan]);
  const held = await accept(bea, await offer());
  await as(dan);
  assert.deepEqual(
    await query("select my_watches($1,'fixture-special') data", [dan]),
    [{ code: "A1", available: false }],
  );
  assert.equal(await match(), 0);
  await cancel(bea, await cancel(ana, held));
  assert.equal(await match(), 1);
  await as(bea);
  await query("select watch_sticker($1,'fixture-special','A1')", [bea]);
  const next = await accept(bea, await offer());
  await as(bea);
  assert.deepEqual(
    await query("select my_watches($1,'fixture-special') data", [bea]),
    [{ code: "A1", available: false }],
  );
  await confirm(bea, await confirm(ana, next));
  await as(bea);
  assert.deepEqual(
    await query("select my_watches($1,'fixture-special') data", [bea]),
    [],
  );
  await query("select watch_sticker($1,'fixture-special','B1')", [bea]);
  await admin();
  await run(`delete from auth.users where id='${bea}'`);
  assert.equal(
    await query(
      "select count(*)::int data from private.sticker_watches where user_id=$1",
      [bea],
    ),
    0,
  );
});

test("expiry settles into a new free spare and clears the receiver watch", async (t) => {
  const { as, query, run, admin, propose, idOf, accept } = await setup(t);
  for (const id of [bea, dan]) {
    await as(id);
    await query("select watch_sticker($1,'fixture-special','001')", [id]);
  }
  const held = await accept(
    bea,
    await propose(
      ana,
      await idOf(ana, "Bea"),
      [{ code: "001", units: 3 }],
      [{ code: "1", units: 1 }],
    ),
  );
  await admin();
  assert.equal(await query("select private.match_watches() data"), 0);
  await run(
    `update private.trades set expires_at=now()-interval '1 second' where id='${held.id}'`,
  );
  assert.equal(await query("select private.expire_trades() data"), 1);
  assert.equal(await query("select private.match_watches() data"), 1);
  assert.equal(
    await query(
      "select user_id data from private.notifications where event='spare_available'",
    ),
    dan,
  );
  await as(bea);
  assert.deepEqual(
    await query("select my_watches($1,'fixture-special') data", [bea]),
    [],
  );
});

// Opt in locally. Synthetic PGlite timings are not the staging M-08 result.
if (process.env.WATCH_BENCH === "1")
  test("watch hotspot benchmark", async (t) => {
    const { db, run, query } = await setup(t);
    await run(`
 truncate private.spare_queue;
 create temp table people as select i,md5(i::text)::uuid uid from generate_series(1,200) i;
 insert into auth.users(id,raw_user_meta_data) select uid,'{"terms":1}'::jsonb from people;
 update private.profiles p set alias='Sample'||i from people where p.user_id=uid;
 insert into private.profile_locations(user_id,area) select uid,'gr' from people;
 insert into private.inventory(user_id,edition,code,quantity)
 select uid,'fixture-hoops',(n+case when i<=100 then 0 else 1 end)::text,
 case when n=1 and i<=100 then 2 else 1 end from people cross join generate_series(1,250) n;
 insert into private.sticker_watches(user_id,edition,code)
 select uid,'fixture-hoops','1' from people where i>100;
 analyze;`);
    const times: number[] = [];
    for (let i = 0; i < 21; i++) {
      await run("begin");
      const plan = (
        await db.query<{
          "QUERY PLAN": [
            { "Execution Time": number; Plan: Record<string, number> },
          ];
        }>(
          "explain (analyze,buffers,format json) select private.match_watches()",
        )
      ).rows[0]!["QUERY PLAN"][0];
      assert.equal(
        await query(
          "select count(*)::int data from private.notifications where event='spare_available'",
        ),
        100,
      );
      await run("rollback");
      if (i) times.push(plan["Execution Time"]);
      else console.log("cold", plan);
    }
    times.sort((a, b) => a - b);
    console.log(
      "warm median ms",
      (times[9]! + times[10]!) / 2,
      "p95 ms",
      times[18],
    );
  });

test("suggestions include every collector; distance only filters", async (t) => {
  const { query, admin, run, as, stock, profile } = await setup(t);
  type Suggestion = {
    id: string;
    alias: string;
    area: string | null;
    band: number | null;
    pairs: number;
    giveTotal: number;
    receiveTotal: number;
    give: string[];
    receive: string[];
  };
  const find = async (
    viewer: string,
    band: number | null = null,
    match: string | null = null,
    owner = viewer,
  ) => {
    await as(viewer);
    return query<{ hasArea: boolean; matches: Suggestion[] }>(
      "select public.trade_suggestions($1,'fixture-special',$2,$3::smallint) as data",
      [owner, match, band],
    );
  };
  const names = (list: { matches: Suggestion[] }) =>
    list.matches.map((m) => [m.alias, m.band, m.pairs]);

  // Dan has no stickers here yet, so he has no gaps to fill either.
  assert.deepEqual(names(await find(ana)), [
    ["Bea", 0, 2],
    ["Cal", null, 1],
  ]);
  await as(dan);
  await profile("Dan", "piraeus");
  await stock(dan, 0, { B1: 2 });
  const all = await find(ana);
  assert.equal(all.hasArea, true);
  assert.deepEqual(names(all), [
    ["Bea", 0, 2],
    ["Dan", 2, 1],
    ["Cal", null, 1],
  ]);
  assert.deepEqual(names(await find(ana, 2)), [
    ["Bea", 0, 2],
    ["Dan", 2, 1],
  ]);
  assert.deepEqual(names(await find(ana, 0)), [["Bea", 0, 2]]);
  await assert.rejects(find(ana, 5), { code: "22023" });

  // The same country includes its cities and a country-only choice.
  const country = async (area: string | null) => {
    await as(dan);
    await profile("Dan", area);
    return names(await find(ana, 4)).map(([alias]) => alias);
  };
  for (const area of ["piraeus", "thessaloniki", "rhodes", "gr"])
    assert.deepEqual(await country(area), ["Bea", "Dan"], String(area));
  for (const area of ["nicosia", "cy", "rs_belgrade", "other", null])
    assert.deepEqual(await country(area), ["Bea"], String(area));
  // The stored band is unchanged, so installed clients can read every answer.
  await as(dan);
  await profile("Dan", "patras");
  assert.deepEqual(names(await find(ana, 4)), [
    ["Bea", 0, 2],
    ["Dan", null, 1],
  ]);
  await as(dan);
  await profile("Dan", "piraeus");
  assert.deepEqual((await find(cal, 4)).matches, []);

  // Nobody opted in, and a collector without an area takes part as well.
  const fromCal = await find(cal);
  assert.equal(fromCal.hasArea, false);
  assert.ok(fromCal.matches.every((m) => m.band === null));
  assert.ok(fromCal.matches.some((m) => m.alias === "Ana"));
  assert.deepEqual((await find(cal, 2)).matches, []);

  const [bea1] = all.matches;
  assert.deepEqual((await find(ana, null, bea1!.id)).matches, [
    {
      id: bea1!.id,
      alias: "Bea",
      area: "athens",
      band: 0,
      pairs: 2,
      giveTotal: 2,
      receiveTotal: 2,
      give: ["001", "A1"],
      receive: ["1", "B2"],
    },
  ]);

  // The list previews three codes, but its totals match the opened row.
  await as(ana);
  await stock(ana, 1, { "001": 2, A1: 2, B1: 2, C1: 2 });
  const rows = (await find(ana)).matches;
  assert.ok(rows.some((m) => m.giveTotal > 3 && m.receiveTotal < 3));
  for (const row of rows) {
    const opened = (await find(ana, null, row.id)).matches[0]!;
    assert.deepEqual(
      [row.giveTotal, row.receiveTotal],
      [opened.give.length, opened.receive.length],
      row.alias,
    );
  }

  await assert.rejects(find(ana, null, null, bea), { code: "42501" });
  await admin();
  await run("set role anon");
  await assert.rejects(
    query("select public.trade_suggestions($1,'fixture-special') as data", [
      ana,
    ]),
    { code: "42501" },
  );
  // Neither side of a block sees the other, nor does an unfinished account show.
  await admin();
  await run(`insert into private.collector_blocks values ('${bea}','${ana}')`);
  await run(
    `insert into private.inventory(user_id,edition,code,quantity) values ('${eve}','fixture-special','B1',3)`,
  );
  assert.deepEqual(
    (await find(ana)).matches.map((m) => m.alias),
    ["Dan", "Cal"],
  );
  assert.ok(!(await find(bea)).matches.some((m) => m.alias === "Ana"));
});

test("both simple lists count regardless of the last edit", async (t) => {
  const {
    as,
    query,
    profile,
    search,
    card,
    propose,
    accept,
    confirm,
    totals,
    owned,
  } = await setup(t);
  const edition = "fixture-special";
  const edit = async (
    id: string,
    revision: number,
    mode: string,
    missing: string[],
  ) => {
    await as(id);
    await query("select public.commit_collection($1,$2,$3)", [
      id,
      revision,
      JSON.stringify([{ edition, mode, missing }]),
    ]);
  };
  await as(bea);
  await profile("Bea", "thessaloniki");
  await edit(ana, 1, "duplicates", []);
  await edit(bea, 1, "missing", ["001", "A1"]);
  const result = async () =>
    (await search(bea)).results.find((r) => r.alias === "Ana");
  const first = await result();
  assert.ok(first);
  assert.equal(first.canReceive, 2);
  assert.equal(first.canGive, 0);
  await edit(ana, 2, "missing", ["1", "B2", "001"]);
  await edit(bea, 2, "duplicates", ["001", "A1"]);
  const both = await result();
  assert.equal(both?.canReceive, 2);
  assert.equal(both?.canGive, 2);
  const suggestions = async () => {
    await as(bea);
    return query<{
      matches: {
        alias: string;
        pairs: number;
        receive: string[];
        give: string[];
      }[];
    }>("select public.trade_suggestions($1,$2,$3) data", [
      bea,
      edition,
      first.id,
    ]);
  };
  const match = (await suggestions()).matches[0];
  assert.equal(match?.pairs, 2);
  assert.deepEqual(match?.receive.sort(), ["001", "A1"]);
  assert.deepEqual(match?.give.sort(), ["1", "B2"]);
  const details = await card(bea, first.id);
  assert.deepEqual(details.missing.sort(), ["1", "B2"]);
  assert.deepEqual(details.duplicates.map((d) => d.code).sort(), ["001", "A1"]);
  const before = await totals();
  const trade = await propose(
    bea,
    first.id,
    [{ code: "1", units: 1 }],
    [{ code: "001", units: 1 }],
  );
  const accepted = await accept(ana, trade);
  const half = await confirm(ana, accepted);
  await confirm(bea, half);
  assert.deepEqual(await totals(), before);
  assert.equal((await owned(bea))["001"], 1);
  assert.equal((await owned(ana))["1"], 1);
  const remaining = (await suggestions()).matches[0];
  assert.deepEqual(remaining?.give, ["B2"]);
  assert.deepEqual(remaining?.receive, ["A1"]);
});
