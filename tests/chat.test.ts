import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { fixtureMigrations } from "./migrations";

type Message = {
  id: number;
  kind: "text" | "system";
  from: "me" | "partner" | "system";
  body: string | null;
  hidden: boolean;
  tradeId: string | null;
  clientId: string | null;
};
type Thread = {
  partner: { id: string; alias: string };
  friend: string;
  canSend: boolean;
  messages: Message[];
  hasMore: boolean;
};
type Inbox = {
  unread: number;
  conversations: {
    partner: { alias: string };
    unread: number;
    canSend: boolean;
    last: Message;
  }[];
};

const user = (index: number) =>
  "20000000-0000-4000-8000-" + String(index).padStart(12, "0");
const [ana, bea, cal, dan] = [user(1), user(2), user(3), user(4)];

async function setup(t: { after: (close: () => Promise<void>) => void }) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
 create publication supabase_realtime;
 create role authenticated;
 create role anon;
 create schema auth;
 create table auth.users(id uuid primary key, raw_user_meta_data jsonb, email text,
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
  const people: [string, string, Record<string, number>][] = [
    [ana, "Ana", { "001": 3 }],
    [bea, "Bea", { "1": 3 }],
    [cal, "Cal", {}],
    [dan, "Dan", {}],
  ];
  const ids: Record<string, string> = {};
  for (const [id, alias, codes] of people) {
    await admin();
    await query(
      "insert into auth.users(id,raw_user_meta_data) values ($1,$2)",
      [id, JSON.stringify({ adult: true, terms: 1 })],
    );
    await as(id);
    await query(
      "select public.save_collector_profile($1,'en',null::text,false) as data",
      [alias],
    );
    if (Object.keys(codes).length)
      await query("select public.commit_inventory($1,0,$2::jsonb) as data", [
        id,
        JSON.stringify(
          Object.entries(codes).map(([code, quantity]) => ({
            edition: "fixture-special",
            code,
            quantity,
          })),
        ),
      ]);
    await admin();
    ids[id] = await query<string>(
      "select match_id as data from private.profiles where user_id=$1",
      [id],
    );
  }
  const idOf = (id: string) => ids[id]!;

  const send = async (
    actor: string,
    partner: string,
    body: string,
    client = randomUUID(),
  ) => {
    await as(actor);
    return query<Message>("select public.send_message($1,$2,$3,$4) as data", [
      actor,
      idOf(partner),
      client,
      body,
    ]);
  };
  const thread = async (actor: string, partner: string, before?: number) => {
    await as(actor);
    return query<Thread>(
      "select public.chat_messages($1,$2,$3::bigint,$4) as data",
      [actor, idOf(partner), before ?? null, 3],
    );
  };
  const inbox = async (actor: string) => {
    await as(actor);
    return query<Inbox>("select public.chat_conversations($1) as data", [
      actor,
    ]);
  };
  const call = async <T>(actor: string, fn: string, partner: string) => {
    await as(actor);
    return query<T>(`select public.${fn}($1,$2) as data`, [
      actor,
      idOf(partner),
    ]);
  };
  const propose = async (actor: string, partner: string) => {
    await as(actor);
    return query<{ id: string; version: number }>(
      "select public.propose_trade($1,$2,'fixture-special',$3,$4::jsonb,$5::jsonb) as data",
      [
        actor,
        randomUUID(),
        idOf(partner),
        JSON.stringify([{ code: "001", units: 1 }]),
        JSON.stringify([{ code: "1", units: 1 }]),
      ],
    );
  };
  const revision = async (id: string) => {
    await admin();
    return query<number | undefined>(
      "select revision::int as data from public.chat_versions where user_id=$1",
      [id],
    );
  };
  return {
    db,
    run,
    query,
    admin,
    as,
    idOf,
    send,
    thread,
    inbox,
    call,
    propose,
    revision,
  };
}

test("a proposal opens the chat, which stays open after the trade closes", async (t) => {
  const {
    run,
    query,
    admin,
    as,
    idOf,
    send,
    thread,
    inbox,
    propose,
    revision,
  } = await setup(t);

  await assert.rejects(send(ana, bea, "Hello"), /Chat unavailable/);
  const trade = await propose(ana, bea);
  const opened = await thread(bea, ana);
  assert.equal(opened.canSend, true);
  assert.deepEqual(
    opened.messages.map((m) => [m.kind, m.from, m.body, m.tradeId]),
    [["system", "partner", "proposed", trade.id]],
  );

  const client = randomUUID();
  const hello = await send(
    bea,
    ana,
    "  Hi Ana!\nSaturday at the park?  ",
    client,
  );
  assert.deepEqual(
    [hello.from, hello.body],
    ["me", "Hi Ana!\nSaturday at the park?"],
  );
  assert.deepEqual(
    await send(bea, ana, "Hi Ana!\nSaturday at the park?", client),
    hello,
    "a retry returns the stored message",
  );
  await assert.rejects(
    send(bea, ana, "Something else", client),
    /Client ID reused/,
  );
  await assert.rejects(send(bea, ana, "   "), /1 to 1000 characters/);
  await assert.rejects(send(bea, ana, "x".repeat(1001)), /1 to 1000/);
  await assert.rejects(send(bea, ana, "bell\u0007"), /1 to 1000/);
  await send(bea, ana, "x".repeat(1000));
  // Phone numbers are allowed; clients show a warning instead.
  await send(bea, ana, "Call me on 6900000000");

  // Unread counts, read markers and the realtime hint row.
  const before = await revision(ana);
  assert.equal((await inbox(ana)).unread, 3);
  assert.equal((await inbox(bea)).unread, 0, "my own messages are read");
  const page = await thread(ana, bea);
  assert.equal(page.messages.length, 3);
  assert.equal(page.hasMore, true);
  const older = await thread(ana, bea, page.messages.at(-1)!.id);
  assert.deepEqual(
    older.messages.map((m) => m.body),
    ["proposed"],
  );
  assert.equal(older.hasMore, false);
  assert.equal(older.messages[0]!.from, "me", "I proposed");
  await as(ana);
  assert.equal(
    await query<number>("select public.mark_chat_read($1,$2,$3) as data", [
      ana,
      idOf(bea),
      hello.id,
    ]),
    2,
  );
  assert.equal(
    await query<number>("select public.mark_chat_read($1,$2) as data", [
      ana,
      idOf(bea),
    ]),
    0,
  );
  assert.ok((await revision(ana))! > before!);

  // A third collector cannot read, write or see the pair's hint rows.
  await assert.rejects(send(cal, ana, "Hi"), /Chat unavailable/);
  assert.deepEqual((await thread(cal, ana)).messages, []);
  await as(cal);
  assert.equal(
    await query<number>(
      "select count(*)::int as data from public.chat_versions",
    ),
    0,
  );
  await assert.rejects(
    run("select * from private.messages"),
    /permission denied/,
  );
  await assert.rejects(
    query("select public.send_message($1,$2,$3,'x')", [
      ana,
      idOf(bea),
      randomUUID(),
    ]),
    /Wrong or inactive session/,
  );
  await run("reset role; set role anon");
  await assert.rejects(
    query("select public.chat_conversations($1)", [ana]),
    /permission denied/,
  );

  // Trade events are posted, and the chat stays open after the trade closes.
  await as(ana);
  await query("select public.cancel_trade($1,$2,$3,$4)", [
    ana,
    randomUUID(),
    trade.id,
    trade.version,
  ]);
  const closed = await thread(bea, ana);
  assert.equal(closed.messages[0]!.body, "withdrawn");
  assert.equal(closed.canSend, true);
  await send(bea, ana, "No problem, next time");

  const list = await inbox(ana);
  assert.deepEqual(
    list.conversations.map((c) => [c.partner.alias, c.unread, c.last.body]),
    // My own withdrawal is not unread for me.
    [["Bea", 1, "No problem, next time"]],
  );

  // At most 20 messages a minute.
  await admin();
  await run(
    `update private.messages set created_at=now()-interval '2 minutes' where sender='${bea}'`,
  );
  for (let i = 0; i < 20; i++) await send(ana, bea, "Message " + i);
  await assert.rejects(send(ana, bea, "One too many"), /Message limit/);
});

test("friends can chat without a trade; blocks close the chat", async (t) => {
  const { query, as, send, thread, inbox, call } = await setup(t);

  assert.equal(await call<string>(cal, "request_friend", dan), "outgoing");
  assert.equal(await call<string>(cal, "request_friend", dan), "outgoing");
  assert.equal((await thread(dan, cal)).friend, "incoming");
  await assert.rejects(send(cal, dan, "Hi"), /Chat unavailable/);
  assert.equal(await call<string>(dan, "request_friend", cal), "friends");
  await as(cal);
  const friends = await query<{ friends: { alias: string }[] }>(
    "select public.my_friends($1) as data",
    [cal],
  );
  assert.deepEqual(
    friends.friends.map((f) => f.alias),
    ["Dan"],
  );
  await send(cal, dan, "Hi friend");
  assert.equal((await thread(dan, cal)).canSend, true);

  await call(dan, "remove_friend", cal);
  assert.equal((await thread(dan, cal)).canSend, false);
  await assert.rejects(send(cal, dan, "Still there?"), /Chat unavailable/);
  assert.equal((await thread(dan, cal)).messages.length, 1, "history stays");

  // A block ends the friendship and hides the conversation from the blocker.
  await call(cal, "request_friend", dan);
  await call(dan, "request_friend", cal);
  await call(dan, "block_collector", cal);
  await assert.rejects(thread(dan, cal), /Collector not found/);
  assert.equal((await inbox(dan)).conversations.length, 0);
  const blocked = await thread(cal, dan);
  assert.deepEqual([blocked.canSend, blocked.friend], [false, "none"]);
  await assert.rejects(send(cal, dan, "Why?"), /Chat unavailable/);
  await assert.rejects(
    call(cal, "request_friend", dan),
    /Collector unavailable/,
  );

  // At most 20 new friend requests a day. Removed requests no longer count.
  for (let i = 0; i < 21; i++) {
    const id = user(100 + i);
    await query("reset role");
    await query(
      "insert into auth.users(id,raw_user_meta_data) values ($1,$2)",
      [id, JSON.stringify({ adult: true, terms: 1 })],
    );
    await query("update private.profiles set alias=$2 where user_id=$1", [
      id,
      "Extra " + i,
    ]);
    const match = await query<string>(
      "select match_id as data from private.profiles where user_id=$1",
      [id],
    );
    await as(cal);
    if (i < 20)
      await query("select public.request_friend($1,$2)", [cal, match]);
    else
      await assert.rejects(
        query("select public.request_friend($1,$2)", [cal, match]),
        /Daily friend request limit/,
      );
  }
});

test("reports, moderation, purge after 90 days and the deletion guard", async (t) => {
  const { db, run, query, admin, as, send, thread, inbox, propose, idOf } =
    await setup(t);
  const trade = await propose(ana, bea);
  const rude = await send(bea, ana, "Rude message");
  const mine = await send(ana, bea, "My message");

  await as(ana);
  await assert.rejects(
    query("select public.report_message($1,$2,'abuse')", [ana, mine.id]),
    /Message not found/,
  );
  await as(cal);
  await assert.rejects(
    query("select public.report_message($1,$2,'abuse')", [cal, rude.id]),
    /Message not found/,
  );
  await as(ana);
  await assert.rejects(
    query("select public.report_message($1,$2,'other_reason')", [ana, rude.id]),
    /Choose a report reason/,
  );
  await query("select public.report_message($1,$2,'abuse')", [ana, rude.id]);
  await query("select public.report_message($1,$2,'abuse')", [ana, rude.id]);
  await admin();
  assert.equal(
    await query<number>(
      "select count(*)::int as data from private.message_reports",
    ),
    1,
  );

  // Open trades and open reports keep old messages; then the purge removes them.
  await run(`update private.messages set created_at=now()-interval '91 days'`);
  assert.equal(
    await query<number>("select private.purge_messages() as data"),
    0,
  );
  await as(ana);
  await query("select public.cancel_trade($1,$2,$3,$4)", [
    ana,
    randomUUID(),
    trade.id,
    trade.version,
  ]);
  await admin();
  await run(
    `update private.messages set created_at=now()-interval '91 days' where body<>'withdrawn'`,
  );
  assert.equal(
    await query<number>("select private.purge_messages() as data"),
    0,
    "an open message report keeps the conversation",
  );
  await assert.rejects(
    run(`delete from auth.users where id='${bea}'`),
    /Resolve pending trades and reports/,
  );

  const reportId = (
    await db.query<{ id: string }>("select id from private.message_reports")
  ).rows[0]!.id;
  assert.equal(
    await query<string>(
      "select private.resolve_message_report($1,'hidden') as data",
      [reportId],
    ),
    "hidden",
  );
  const hidden = (await thread(ana, bea)).messages.find(
    (m) => m.id === rude.id,
  );
  assert.deepEqual([hidden?.hidden, hidden?.body], [true, null]);

  await admin();
  // The proposal, the reported message and my reply. The recent withdrawal stays.
  assert.equal(
    await query<number>("select private.purge_messages() as data"),
    3,
  );
  assert.deepEqual(
    (await thread(ana, bea)).messages.map((m) => m.body),
    ["withdrawn"],
  );
  await admin();
  assert.equal(
    await query<string>("select body as data from private.message_reports"),
    "Rude message",
    "the report keeps its copy",
  );
  // The guard passes now. Only the collector themselves can delete the account.
  await as(ana);
  await assert.rejects(
    query("select public.delete_account($1)", [bea]),
    /Wrong session/,
  );
  await as(bea);
  await query("select public.delete_account($1)", [bea]);
  await assert.rejects(
    query("select public.delete_account($1)", [bea]),
    /Inactive account/,
  );
  await assert.rejects(
    query("select public.chat_conversations($1)", [bea]),
    /inactive session/,
  );

  // The past trade keeps an empty, inactive profile.
  await admin();
  assert.deepEqual(
    (
      await db.query(
        `select alias,avatar,active,deleted_at is not null deleted,match_id=$2 same_id,
          (select count(*)::int from auth.users where id=$1) auth
         from private.profiles where user_id=$1`,
        [bea, idOf(bea)],
      )
    ).rows,
    [
      {
        alias: null,
        avatar: null,
        active: false,
        deleted: true,
        same_id: false,
        auth: 0,
      },
    ],
  );
  assert.deepEqual(
    (await db.query(`select body,reported,status from private.message_reports`))
      .rows,
    [{ body: null, reported: null, status: "resolved" }],
    "the report keeps its outcome without the text",
  );
  assert.equal(
    await query<number>(
      `select count(*)::int as data from private.messages m
       join private.conversations c on c.id=m.conversation_id where $1 in (c.user_a,c.user_b)`,
      [bea],
    ),
    0,
  );
  assert.equal(
    await query<number>(
      `select (select count(*) from private.inventory where user_id=$1)
        + (select count(*) from public.inventory_versions where user_id=$1)
        + (select count(*) from private.friendships where $1 in (user_a,user_b))
        + (select count(*) from private.collector_blocks where $1 in (blocker,blocked))
        + (select count(*) from private.location_events where user_id=$1)
        + (select count(*) from public.chat_versions where user_id=$1) as data`,
      [bea],
    ),
    0,
  );
  assert.deepEqual((await inbox(ana)).conversations, []);
  await assert.rejects(send(ana, bea, "Still there?"), /Collector not found/);
  await as(ana);
  const history = await query<{ state: string; partner: { alias: null } }[]>(
    "select public.my_trades($1) as data",
    [ana],
  );
  assert.deepEqual(
    history.map((h) => [h.state, h.partner.alias]),
    [["withdrawn", null]],
  );
});

type Notifications = {
  unread: number;
  hasMore: boolean;
  items: {
    id: number;
    event: string;
    tradeId: string | null;
    edition: string | null;
    read: boolean;
    partner: { alias: string } | null;
  }[];
};

test("notifications for trade events and friend requests", async (t) => {
  const { run, query, admin, as, call, propose } = await setup(t);
  const bell = async (actor: string, before?: number, limit?: number) => {
    await as(actor);
    return query<Notifications>(
      "select public.my_notifications($1,$2::bigint,$3::int) as data",
      [actor, before ?? null, limit ?? null],
    );
  };
  const brief = (n: Notifications) =>
    n.items.map((i) => [i.event, i.partner?.alias ?? null, i.read]);

  // The recipient hears about a proposal; the proposer does not.
  const trade = await propose(ana, bea);
  const first = await bell(bea);
  assert.deepEqual(brief(first), [["proposed", "Ana", false]]);
  assert.equal(first.unread, 1);
  assert.equal(first.items[0]!.tradeId, trade.id);
  assert.equal(first.items[0]!.edition, "fixture-special");
  assert.deepEqual((await bell(ana)).items, []);

  await as(ana);
  await query("select public.cancel_trade($1,$2,$3,$4)", [
    ana,
    randomUUID(),
    trade.id,
    trade.version,
  ]);
  assert.deepEqual(brief(await bell(bea)), [
    ["withdrawn", "Ana", false],
    ["proposed", "Ana", false],
  ]);

  // Scheduled expiry has no actor and notifies both sides.
  const late = await propose(ana, bea);
  await admin();
  await run(
    `update private.trades set expires_at=now()-interval '1 minute' where id='${late.id}'`,
  );
  await run("select private.expire_trades()");
  assert.deepEqual(brief(await bell(ana)), [["expired", "Bea", false]]);
  assert.deepEqual(brief(await bell(bea)).slice(0, 2), [
    ["expired", "Ana", false],
    ["proposed", "Ana", false],
  ]);

  // Friend requests notify the addressee, acceptance notifies the requester.
  await call(cal, "request_friend", dan);
  await call(cal, "request_friend", dan);
  assert.deepEqual(brief(await bell(dan)), [["friend_request", "Cal", false]]);
  await call(dan, "request_friend", cal);
  assert.deepEqual(brief(await bell(cal)), [["friend_accepted", "Dan", false]]);
  assert.equal((await bell(dan)).items.length, 1, "no echo for my acceptance");

  // Paging and read markers.
  const all = await bell(bea);
  assert.equal(all.unread, 4);
  const page = await bell(bea, undefined, 2);
  assert.equal(page.items.length, 2);
  assert.equal(page.hasMore, true);
  const rest = await bell(bea, page.items.at(-1)!.id, 2);
  assert.deepEqual(brief(rest), [
    ["withdrawn", "Ana", false],
    ["proposed", "Ana", false],
  ]);
  assert.equal(rest.hasMore, false);
  await as(bea);
  assert.equal(
    await query<number>(
      "select public.mark_notifications_read($1,$2) as data",
      [bea, rest.items[0]!.id],
    ),
    2,
  );
  assert.equal(
    await query<number>("select public.mark_notifications_read($1) as data", [
      bea,
    ]),
    0,
  );
  assert.deepEqual(
    (await bell(bea)).items.map((i) => i.read),
    [true, true, true, true],
  );

  // Nobody else can read or mark them.
  await as(cal);
  await assert.rejects(
    query("select public.my_notifications($1)", [bea]),
    /Wrong or inactive session/,
  );
  await assert.rejects(
    query("select public.mark_notifications_read($1)", [bea]),
    /Wrong or inactive session/,
  );
  await assert.rejects(
    run("select * from private.notifications"),
    /permission denied/,
  );
  await run("reset role; set role anon");
  await assert.rejects(
    query("select public.my_notifications($1)", [bea]),
    /permission denied/,
  );

  // Purge after 90 days, and deactivation deletes the rows at once.
  await admin();
  await run(
    `update private.notifications set created_at=now()-interval '91 days' where user_id='${bea}'`,
  );
  assert.equal(
    await query<number>("select private.purge_notifications() as data"),
    4,
  );
  await run(`update private.profiles set active=false where user_id='${dan}'`);
  assert.equal(
    await query<number>(
      `select count(*)::int as data from private.notifications where user_id='${dan}'`,
    ),
    0,
  );
});

type TradeEmail = {
  id: number;
  event: string;
  to: string;
  language: string;
  partner: string | null;
  edition: string | null;
  tradeId: string | null;
  unsubscribe: string;
};
type Digest = {
  user: string;
  to: string;
  language: string;
  digest: string;
  friends: { event: string; partner: string }[];
  chats: number;
  upto: number;
  unsubscribe: string;
};

test("notification emails: claims, preferences, digest and unsubscribe", async (t) => {
  const { run, query, admin, as, call, propose, send } = await setup(t);
  const service = () => run("reset role; set role service_role");
  const claim = async () => {
    await service();
    return query<TradeEmail[]>(
      "select public.claim_notification_emails() as data",
    );
  };
  const claimDigests = async () => {
    await service();
    return query<Digest[]>("select public.claim_digest_emails() as data");
  };
  await admin();
  for (const [id, name] of [
    [ana, "ana"],
    [bea, "bea"],
    [cal, "cal"],
  ] as const)
    await run(
      `update auth.users set email='${name}@example.test',email_confirmed_at=now() where id='${id}'`,
    );
  // Dan never confirmed an address.
  await run(`update auth.users set email='dan@example.test' where id='${dan}'`);

  // Only the service role may claim; collectors and visitors may not.
  for (const role of ["authenticated", "anon"]) {
    await run(`reset role; set role ${role}`);
    await assert.rejects(
      query("select public.claim_notification_emails()"),
      /permission denied/,
    );
    await assert.rejects(
      query("select public.claim_digest_emails()"),
      /permission denied/,
    );
  }

  // A proposal emails the recipient once, with what the template needs.
  const trade = await propose(ana, bea);
  const first = await claim();
  assert.deepEqual(
    first.map((e) => [e.event, e.to, e.partner, e.edition, e.tradeId]),
    [["proposed", "bea@example.test", "Ana", "fixture-special", trade.id]],
  );
  assert.deepEqual(await claim(), [], "claimed rows wait for their lease");
  await service();
  assert.equal(
    await query<number>(
      "select public.complete_notification_emails($1::bigint[]) as data",
      [[first[0]!.id]],
    ),
    1,
  );

  // A withdrawal stays in the bell only.
  await as(ana);
  await query("select public.cancel_trade($1,$2,$3,$4)", [
    ana,
    randomUUID(),
    trade.id,
    trade.version,
  ]);
  assert.deepEqual(await claim(), []);

  // An unsent claim returns after the lease, and gives up after five attempts.
  await propose(ana, bea);
  const retry = await claim();
  assert.equal(retry.length, 1);
  for (let attempt = 2; attempt <= 5; attempt++) {
    await admin();
    await run(
      "update private.notifications set email_claimed_at=now()-interval '11 minutes'",
    );
    assert.deepEqual(
      (await claim()).map((e) => e.id),
      [retry[0]!.id],
      `attempt ${attempt}`,
    );
  }
  await admin();
  await run(
    "update private.notifications set email_claimed_at=now()-interval '11 minutes'",
  );
  assert.deepEqual(await claim(), []);

  // Opting out of trade emails, an unconfirmed address and old events skip rows.
  await admin();
  await run("update private.trades set created_at=now()-interval '2 days'");
  await as(bea);
  assert.deepEqual(
    await query(
      "select public.save_email_preferences($1,false,'weekly') as data",
      [bea],
    ),
    { trades: false, digest: "weekly" },
  );
  await propose(ana, bea);
  assert.deepEqual(await claim(), []);
  await as(bea);
  await query("select public.save_email_preferences($1,true,'daily')", [bea]);
  assert.deepEqual(await claim(), [], "skipped rows are not sent later");
  await admin();
  await run(`update auth.users set email_confirmed_at=null where id='${bea}'`);
  await propose(ana, bea);
  assert.deepEqual(await claim(), []);
  await admin();
  await run(`update auth.users set email_confirmed_at=now() where id='${bea}'`);
  await propose(ana, bea);
  await admin();
  await run(
    "update private.notifications set created_at=now()-interval '25 hours' where email_status is null",
  );
  assert.deepEqual(await claim(), []);

  // Preferences belong to their owner and are validated.
  await as(cal);
  await assert.rejects(
    query("select public.my_email_preferences($1)", [bea]),
    /Wrong or inactive session/,
  );
  await assert.rejects(
    query("select public.save_email_preferences($1,true,'hourly')", [cal]),
    /daily, weekly or off/,
  );
  assert.deepEqual(
    await query("select public.my_email_preferences($1) as data", [cal]),
    { trades: true, digest: "daily" },
  );
  await assert.rejects(
    run("select * from private.email_preferences"),
    /permission denied/,
  );

  // Digest: unread friend requests and fresh unread chat, never message text.
  await call(cal, "request_friend", dan);
  await call(cal, "request_friend", bea);
  await send(ana, bea, "Hello there");
  const digests = await claimDigests();
  assert.deepEqual(
    digests.map((d) => [d.user, d.to, d.friends, d.chats]),
    [
      [
        bea,
        "bea@example.test",
        [{ event: "friend_request", partner: "Cal" }],
        1,
      ],
    ],
    "Dan has no confirmed address; Ana and Cal have nothing unread",
  );
  assert.ok(!JSON.stringify(digests).includes("Hello there"));
  assert.deepEqual(await claimDigests(), [], "claimed digests wait");
  await service();
  await query("select public.complete_digest_emails($1::jsonb)", [
    JSON.stringify(digests.map((d) => ({ user: d.user, upto: d.upto }))),
  ]);

  // Nothing new: no digest. A new message is news, but daily digests are spaced.
  await admin();
  await run(
    "update private.messages set created_at=created_at-interval '22 hours'",
  );
  await run(
    "update private.email_preferences set digest_claimed_at=null,digest_sent_at=now()-interval '21 hours'",
  );
  assert.deepEqual(await claimDigests(), []);
  await send(ana, bea, "Spares?");
  await admin();
  await run(
    `update private.email_preferences set digest_sent_at=now()-interval '1 hour' where user_id='${bea}'`,
  );
  assert.deepEqual(await claimDigests(), [], "daily digests are spaced");
  await admin();
  await run(
    `update private.email_preferences set digest_sent_at=now()-interval '21 hours' where user_id='${bea}'`,
  );
  const second = await claimDigests();
  assert.deepEqual(
    second.map((d) => [d.user, d.friends, d.chats]),
    [[bea, [], 1]],
    "friend requests are not repeated",
  );

  // One-click unsubscribe works without a session and only with the token.
  await run("reset role; set role anon");
  assert.equal(
    await query<boolean>("select public.email_unsubscribe($1,'all') as data", [
      randomUUID(),
    ]),
    false,
  );
  assert.equal(
    await query<boolean>("select public.email_unsubscribe($1) as data", [
      second[0]!.unsubscribe,
    ]),
    true,
  );
  await as(bea);
  assert.deepEqual(
    await query("select public.my_email_preferences($1) as data", [bea]),
    { trades: false, digest: "off" },
  );
});
