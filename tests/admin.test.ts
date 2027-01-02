import test from "node:test";
import assert from "node:assert/strict";
import { database } from "./database";
import { migrations } from "./migrations";

test("only active owners can read bounded, identity-free cockpit results", async (t) => {
  const db = await database(t, migrations());
  const owner = "10000000-0000-4000-8000-000000000001",
    other = "10000000-0000-4000-8000-000000000002",
    third = "10000000-0000-4000-8000-000000000003";
  await db.exec(`
insert into auth.users(id) values ('${owner}'),('${other}'),('${third}');
update private.profiles set alias='Atlas' where user_id='${owner}';
insert into private.admin_roles(user_id,role) values ('${owner}','owner');
insert into private.inventory(user_id,edition,code,quantity) values ('${other}','euroleague-2025-26','001',3);
insert into private.trades(edition,proposer,recipient,state,expires_at)
select 'euroleague-2025-26','${owner}','${other}',s,now()+interval '1 day' from unnest(array['proposed','accepted','completed','cancelled']) s;
insert into private.trade_reports(trade_id,reporter,reason) select id,'${other}','other' from private.trades where state='accepted';
insert into private.daily_metrics select date '2024-01-01'+n,1,2,3,4,5,6,7,8,now() from generate_series(0,400) n;
`);
  const login = (id: string) =>
    db.exec(
      `reset role; set role authenticated; set request.jwt.claim.sub='${id}'`,
    );
  const totals = (id: string) =>
    db.query("select * from public.admin_totals($1)", [id]);
  const metrics = (id: string, offset: number | null = 399) =>
    db.query(
      "select * from public.admin_metrics($1,date '2024-01-01',date '2024-01-01'+$2::int)",
      [id, offset],
    );
  const stock = (id: string) =>
    db.query("select * from public.admin_stock($1)", [id]);
  const details = async (id: string, name = "Beacon") =>
    (
      await db.query<{ r: Record<string, unknown> }>(
        "select public.admin_collector($1,$2) r",
        [id, name],
      )
    ).rows[0]!.r;
  const directory = (
    id: string,
    query = "",
    after: string | null = null,
    days = 0,
  ) =>
    db.query<{ username: string }>(
      "select * from public.admin_collectors($1,$2,$3,$4)",
      [id, query, after, days],
    );
  const denied = async (id: string) => {
    await assert.rejects(directory(id), { code: "42501" });
    await assert.rejects(stock(id), { code: "42501" });
    await assert.rejects(totals(id), { code: "42501" });
    await assert.rejects(metrics(id), { code: "42501" });
    await assert.rejects(details(id), { code: "42501" });
  };
  await db.exec("set role anon");
  await denied(owner);
  for (const id of [other, third]) {
    await login(id);
    await denied(id);
    await denied(owner);
  }
  await login(owner);
  await denied(other);
  await assert.rejects(db.exec("select * from private.admin_roles"), {
    code: "42501",
  });
  await assert.rejects(db.exec("select * from private.daily_metrics"), {
    code: "42501",
  });
  await assert.rejects(
    db.exec(
      `insert into private.admin_roles(user_id,role) values ('${other}','owner')`,
    ),
    { code: "42501" },
  );
  assert.deepEqual((await totals(owner)).rows, [
    {
      collectors: 1,
      live_albums: 3,
      inventory_rows: 1,
      open_trades: 2,
      completed_trades: 1,
      open_reports: 1,
    },
  ]);
  await db.exec(`reset role; set request.jwt.claim.sub='';
    update private.profiles set alias='Beacon' where user_id='${other}';
    update auth.users set email='beacon@example.invalid',email_confirmed_at=now() where id='${other}';
    update private.profiles set alias='Comet' where user_id='${third}';
    update private.inventory set quantity=4,reserved=1;
    insert into private.inventory(user_id,edition,code,quantity,reserved) values
      ('${other}','euroleague-2025-26','002',1,0),
      ('${owner}','euroleague-2025-26','001',3,2),
      ('${third}','euroleague-2025-26','001',9,0);
    insert into private.collection_modes values
      ('${owner}','euroleague-2025-26','duplicates'),
      ('${third}','euroleague-2025-26','missing');
    insert into private.activity_days values
      ('${other}',(now() at time zone 'utc')::date),
      ('${other}',(now() at time zone 'utc')::date-1);`);
  await login(owner);
  const people = await directory(owner);
  assert.deepEqual(
    people.fields.map((f) => f.name),
    ["username", "joined", "last_active", "singles", "duplicates", "available"],
  );
  assert.deepEqual(
    people.rows.map((row) => Object.values(row).slice(3)),
    [
      [0, 2, 0],
      [1, 3, 2],
      [0, 0, 0],
    ],
  );
  await db.exec("reset role");
  const [title] = (
    await db.query<{ en: string; el: string; total: number }>(
      `select title_en en,title_el el,(select count(*)::int from private.sticker_codes
         where edition=a.id) total from private.albums a where id='euroleague-2025-26'`,
    )
  ).rows;
  assert.ok(title!.total > 400);
  await login(owner);
  // One collector: the albums add up to the directory's own totals.
  assert.deepEqual(await details(owner), {
    email: "beacon@example.invalid",
    confirmed: true,
    openTrades: 2,
    completedTrades: 1,
    albums: [
      {
        album: "euroleague-2025-26",
        en: title!.en,
        el: title!.el,
        mode: "full",
        total: title!.total,
        stickers: 2,
        singles: 1,
        duplicates: 3,
        available: 2,
      },
    ],
  });
  assert.deepEqual((await details(owner, "Comet")).albums, []);
  await assert.rejects(details(owner, "Nobody"), { code: "PT404" });
  await assert.rejects(
    db.query("select * from private.account_contact($1)", [other]),
    { code: "42501" },
  );
  assert.deepEqual((await directory(owner, "EaC")).rows, [people.rows[1]]);
  assert.deepEqual((await directory(owner, "%")).rows, []);
  assert.deepEqual((await directory(owner, "", "beacon")).rows, [
    people.rows[2],
  ]);
  assert.deepEqual((await directory(owner, "", null, 1)).rows, [
    people.rows[1],
  ]);
  await assert.rejects(directory(owner, "", null, 2), { code: "22023" });
  await assert.rejects(directory(owner, "a".repeat(31)), { code: "22023" });
  assert.deepEqual((await stock(owner)).rows, [
    {
      active_today: 1,
      holders: 2,
      spare_holders: 1,
      singles: 1,
      kept: 2,
      duplicates: 5,
      reserved_copies: 3,
      available: 2,
    },
  ]);
  await db.exec(`reset role; set request.jwt.claim.sub=''; update private.profiles set active=false where user_id='${other}';
    delete from private.inventory where user_id='${owner}'`);
  await login(owner);
  assert.deepEqual((await stock(owner)).rows, [
    {
      active_today: 0,
      holders: 0,
      spare_holders: 0,
      singles: 0,
      kept: 0,
      duplicates: 0,
      reserved_copies: 0,
      available: 0,
    },
  ]);
  assert.deepEqual((await directory(owner, "beacon")).rows, []);
  await assert.rejects(details(owner), { code: "PT404" });
  await db.exec(`reset role;
    insert into auth.users(id) select md5('directory'||n)::uuid from generate_series(1,24) n;
    update private.profiles set alias='Pilot'||lpad(n::text,2,'0') from generate_series(1,24) n
      where user_id=md5('directory'||n)::uuid;`);
  await login(owner);
  const page = (await directory(owner, "pilot")).rows;
  assert.equal(page.length, 21);
  const next = (await directory(owner, "pilot", page[19]!.username)).rows;
  assert.equal(next.length, 4);
  assert.deepEqual(next[0], page[20]);
  const result = await metrics(owner);
  assert.equal(result.rows.length, 400);
  assert.deepEqual(
    result.fields.map((f) => f.name),
    [
      "day",
      "dau",
      "wau",
      "mau",
      "registrations",
      "trades_proposed",
      "trades_accepted",
      "trades_completed",
      "messages_sent",
      "computed_at",
    ],
  );
  assert.deepEqual(
    Object.values(result.rows[0] as object).slice(1, -1),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
  assert.equal((await metrics(owner, 0)).rows.length, 1);
  for (const offset of [400, -1, null])
    await assert.rejects(metrics(owner, offset), { code: "22023" });
  await db.exec(
    `reset role; update private.profiles set active=false where user_id='${owner}'`,
  );
  await login(owner);
  await denied(owner);
  await db.exec(
    "reset role; update private.profiles set active=true; delete from private.admin_roles",
  );
  await login(owner);
  await denied(owner);
});

test("only the owner reads and resolves reports", async (t) => {
  const db = await database(t, migrations());
  const owner = "10000000-0000-4000-8000-000000000001",
    ana = "10000000-0000-4000-8000-000000000002",
    bea = "10000000-0000-4000-8000-000000000003";
  await db.exec(`
insert into auth.users(id) values ('${owner}'),('${ana}'),('${bea}');
update private.profiles set alias=case user_id when '${owner}' then 'Atlas' when '${ana}' then 'Ana' else 'Bea' end;
insert into private.admin_roles(user_id,role) values ('${owner}','owner');
insert into private.trades(edition,proposer,recipient,state,expires_at)
  select 'euroleague-2025-26','${ana}','${bea}',s,now()+interval '1 day' from unnest(array['accepted','completed']) s;
insert into private.trade_reports(trade_id,reporter,reason,created_at)
  select id,'${bea}','no_show',now()-interval '2 days' from private.trades where state='accepted';
insert into private.trade_reports(trade_id,reporter,reason,created_at)
  select id,'${ana}','damaged',now()-interval '1 day' from private.trades where state='completed';
insert into private.message_reports(reporter,reported,reason,body) values ('${ana}','${bea}','abuse','Rude');`);
  const login = (id: string) =>
    db.exec(
      `reset role; set role authenticated; set request.jwt.claim.sub='${id}'`,
    );
  type Report = {
    id: string;
    kind: string;
    reason: string;
    reporter: string;
    reported: string;
    body: string | null;
    trade_state: string | null;
  };
  const list = async (id = owner) =>
    (await db.query<Report>("select * from public.admin_reports($1)", [id]))
      .rows;
  const resolve = (
    { kind, id }: { kind: string; id: string },
    outcome: string | null,
    as = owner,
  ) =>
    db.query("select public.admin_resolve_report($1,$2,$3,$4)", [
      as,
      kind,
      id,
      outcome,
    ]);
  await login(owner);
  const [first, second, third] = await list();
  assert.deepEqual(
    [first, second, third].map((r) => [
      r!.kind,
      r!.reason,
      r!.reporter,
      r!.reported,
      r!.body,
      r!.trade_state,
    ]),
    [
      ["trade", "no_show", "Bea", "Ana", null, "accepted"],
      ["trade", "damaged", "Ana", "Bea", null, "completed"],
      ["message", "abuse", "Ana", "Bea", "Rude", null],
    ],
  );
  // A party, another account and a visitor have no access, also for themselves.
  for (const id of [ana, bea]) {
    await login(id);
    for (const as of [id, owner]) {
      await assert.rejects(list(as), { code: "42501" });
      await assert.rejects(resolve(third!, "hidden", as), { code: "42501" });
    }
    await assert.rejects(
      db.query("select private.resolve_report($1,'dismissed')", [first!.id]),
      { code: "42501" },
    );
  }
  await db.exec("reset role; set role anon");
  await assert.rejects(list(), { code: "42501" });
  await assert.rejects(resolve(third!, "hidden"), { code: "42501" });

  await login(owner);
  await assert.rejects(resolve(third!, "completed"), { code: "22023" });
  await assert.rejects(resolve(third!, null), { code: "22023" });
  await assert.rejects(resolve({ ...third!, kind: "other" }, "hidden"), {
    code: "22023",
  });
  await assert.rejects(resolve(second!, "cancelled"), { code: "PT409" });
  assert.equal((await list()).length, 3);
  await resolve(third!, "hidden");
  await assert.rejects(resolve(third!, "hidden"), { code: "PT404" });
  await resolve(second!, "dismissed");
  await resolve(first!, "cancelled");
  assert.deepEqual(await list(), []);
  await db.exec("reset role");
  assert.deepEqual(
    (
      await db.query<{ state: string }>(
        "select state from private.trades order by state",
      )
    ).rows.map((r) => r.state),
    ["cancelled", "completed"],
  );
  // With no open trade or report left, both sides can delete their account.
  await db.exec(`delete from auth.users where id in ('${ana}','${bea}')`);
});
