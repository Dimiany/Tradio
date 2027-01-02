import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { database } from "./database";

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
  const db = await database(t);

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
    ids,
    idOf,
    send,
    thread,
    inbox,
    call,
    propose,
    revision,
  };
}

test("a proposal appears in the chat, which stays open after the trade closes", async (t) => {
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

  // A third collector cannot read the pair's messages or see their hint rows.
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

test("anyone can chat without a trade or a follow; blocks close the chat", async (t) => {
  const { query, as, idOf, send, thread, inbox, call } = await setup(t);

  // Strangers: either side can write first, and the other can answer.
  const strangers = await thread(dan, cal);
  assert.deepEqual([strangers.canSend, strangers.friend], [true, "none"]);
  await send(dan, cal, "Hello");
  await send(cal, dan, "Hello back");
  assert.equal((await inbox(cal)).conversations.length, 1);

  assert.equal(await call<string>(cal, "request_friend", dan), "outgoing");
  assert.equal(await call<string>(cal, "request_friend", dan), "outgoing");
  assert.equal((await thread(dan, cal)).friend, "incoming");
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
  assert.equal((await thread(dan, cal)).canSend, true, "no follow needed");
  await send(cal, dan, "Still there?");
  // Pages hold three messages here.
  const kept = await thread(dan, cal);
  assert.deepEqual(
    [kept.messages.map((m) => m.body), kept.hasMore],
    [["Still there?", "Hi friend", "Hello back"], true],
  );
  // Dan ended only his own follow. Cal still follows him and can stop too.
  assert.equal((await thread(dan, cal)).friend, "incoming");
  assert.equal((await thread(cal, dan)).friend, "outgoing");
  assert.equal(await call<string>(dan, "request_friend", cal), "friends");
  await call(cal, "remove_friend", dan);
  assert.equal((await thread(cal, dan)).friend, "incoming");
  assert.equal((await thread(dan, cal)).friend, "outgoing");
  await call(cal, "remove_friend", dan);
  assert.equal((await thread(dan, cal)).friend, "none", "removes a follower");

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

  // Only the blocker sees the block and can undo it. The friendship stays ended.
  const blocks = async (actor: string) => {
    await as(actor);
    return (
      await query<{ id: string; alias: string }[]>(
        "select public.my_blocks($1) as data",
        [actor],
      )
    ).map((b) => b.alias);
  };
  assert.deepEqual(await blocks(dan), ["Cal"]);
  assert.deepEqual(await blocks(cal), []);
  await call(cal, "unblock_collector", dan);
  await call(ana, "unblock_collector", cal);
  assert.deepEqual(await blocks(dan), ["Cal"], "others cannot lift a block");
  await as(ana);
  await assert.rejects(query("select public.my_blocks($1) as data", [dan]), {
    code: "42501",
  });
  await assert.rejects(
    query("select public.unblock_collector($1,$2) as data", [dan, idOf(cal)]),
    { code: "42501" },
  );
  await query("reset role");
  await query("set role anon");
  await assert.rejects(query("select public.my_blocks($1) as data", [dan]), {
    code: "42501",
  });
  await call(dan, "unblock_collector", cal);
  await call(dan, "unblock_collector", cal);
  assert.deepEqual(await blocks(dan), []);
  const again = await thread(dan, cal);
  assert.deepEqual([again.canSend, again.friend], [true, "none"]);
  assert.equal(await call<string>(cal, "request_friend", dan), "outgoing");
  await call(cal, "remove_friend", dan);

  // At most 50 new follows a day. Ended follows no longer count.
  for (let i = 0; i < 51; i++) {
    const id = user(100 + i);
    await query("reset role");
    await query(
      "insert into auth.users(id,raw_user_meta_data) values ($1,$2)",
      [id, JSON.stringify({ adult: true, terms: 1 })],
    );
    await query("update private.profiles set alias=$2 where user_id=$1", [
      id,
      "Extra" + i,
    ]);
    const match = await query<string>(
      "select match_id as data from private.profiles where user_id=$1",
      [id],
    );
    await as(cal);
    if (i < 50)
      await query("select public.request_friend($1,$2)", [cal, match]);
    else
      await assert.rejects(
        query("select public.request_friend($1,$2)", [cal, match]),
        /Daily follow limit/,
      );
  }
});

test("at most 10 people who have not answered in a day", async (t) => {
  const { query, run, admin, as, ids, send, call, propose } = await setup(t);
  await admin();
  const people: string[] = [];
  for (let i = 0; i < 13; i++) {
    const id = user(300 + i);
    people.push(id);
    await query("insert into auth.users(id) values ($1)", [id]);
    await query("update private.profiles set alias=$2 where user_id=$1", [
      id,
      "New" + i,
    ]);
    ids[id] = await query<string>(
      "select match_id as data from private.profiles where user_id=$1",
      [id],
    );
  }
  for (const id of people.slice(0, 10)) await send(ana, id, "Hi");
  await assert.rejects(send(ana, people[10]!, "Hi"), {
    code: "PT429",
    message: "New chat limit",
  });
  // Writing again to one of the ten is fine, and so are people already connected.
  await send(ana, people[0]!, "One more thing");
  await propose(ana, bea);
  await send(ana, bea, "About the trade");
  await call(cal, "request_friend", ana);
  await call(ana, "request_friend", cal);
  await send(ana, cal, "Hi friend");
  // Answering someone who wrote first never counts.
  await send(dan, ana, "Hello Ana");
  await send(ana, dan, "Hello Dan");
  await assert.rejects(send(ana, people[10]!, "Hi"), /New chat limit/);
  // An answer frees a place, and only one.
  await admin();
  await run(
    `insert into private.messages(conversation_id,sender,kind,body,client_id)
     select id,'${people[3]}','text','Yes',gen_random_uuid() from private.conversations
     where '${people[3]}' in (user_a,user_b)`,
  );
  await send(ana, people[10]!, "Hi");
  await assert.rejects(send(ana, people[11]!, "Hi"), /New chat limit/);
  // So does a day, and the limit is each sender's own.
  await send(bea, people[11]!, "Hi");
  await admin();
  await run(
    `update private.messages set created_at=now()-interval '25 hours' where sender='${ana}'`,
  );
  await send(ana, people[11]!, "Hi");
  await as(ana);
  await assert.rejects(
    query("select private.unanswered_chat($1,$2)", [ana, bea]),
    /permission denied/,
  );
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
  // Repeating a follow the same day does not notify again.
  await call(dan, "remove_friend", cal);
  await call(dan, "request_friend", cal);
  await call(cal, "remove_friend", dan);
  await call(dan, "remove_friend", cal);
  await call(cal, "request_friend", dan);
  assert.equal((await bell(cal)).items.length, 1);
  assert.equal((await bell(dan)).items.length, 1);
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

test("push device isolation, transfers, limits and erasure", async (t) => {
  const { db, as, run, admin, query } = await setup(t);
  await admin();
  // pg_cron is the only hosted-only part of the rollout check.
  const checks = readFileSync("supabase/checks/push.sql", "utf8").split(
    "-- Hosted schedule",
  )[0]!;
  const [role, functions, tables] = await db.exec(checks);
  assert.deepEqual(role?.rows, [{ isolated: true }]);
  assert.equal(functions?.rows.length, 5);
  for (const row of functions!.rows) assert.equal(row.correct, true);
  assert.equal(tables?.rows.length, 2);
  for (const row of tables!.rows) assert.equal(row.isolated, true);
  const endpoint = "https://fcm.googleapis.com/send/test";
  const save = (
    owner: string,
    url = endpoint,
    key = "B" + "A".repeat(86),
    auth = "A".repeat(22),
  ) =>
    query("select save_push_subscription($1,$2,$3,$4,'el')", [
      owner,
      url,
      key,
      auth,
    ]);
  await as(ana);
  await save(ana);
  await save(ana);
  for (const url of [
    "https://example.org/a",
    "https://fcm.googleapis.com@localhost/a",
    endpoint.replace("https", "http"),
    "https://fcm.googleapis.com.invalid/a",
  ])
    await assert.rejects(save(ana, url), { code: "22023" });
  await assert.rejects(
    query("select delete_push_subscription($1,$2)", [
      ana,
      "https://invalid.example/device",
    ]),
    { code: "22023" },
  );
  await assert.rejects(save(ana, endpoint, "bad"), { code: "22023" });
  await assert.rejects(save(ana, endpoint, undefined, "bad"), {
    code: "22023",
  });
  await as(cal);
  for (const sql of [
    "select delete_push_subscription('" + ana + "','x')",
    "select claim_push_deliveries(1)",
    "select complete_push_deliveries('[]')",
    "select * from private.push_subscriptions",
  ])
    await assert.rejects(run(sql), { code: "42501" });
  await assert.rejects(save(ana), { code: "42501" });
  await run("reset role; set role anon");
  await assert.rejects(save(ana), { code: "42501" });
  await as(bea);
  await save(bea);
  await admin();
  assert.equal(
    await query("select user_id as data from private.push_subscriptions"),
    bea,
  );
  await as(bea);
  await query("select delete_push_subscription($1,$2)", [bea, endpoint]);
  for (let i = 0; i < 5; i++) await save(bea, endpoint + i);
  await admin();
  await run(
    "update private.push_subscriptions set created_at=now()-interval '1 day' where endpoint='" +
      endpoint +
      "0'",
  );
  await as(bea);
  await save(bea);
  await admin();
  assert.deepEqual(
    await query(
      "select jsonb_build_object('count',count(*)::int,'oldest',count(*) filter (where endpoint=$1)::int) as data from private.push_subscriptions",
      [endpoint + "0"],
    ),
    { count: 5, oldest: 0 },
  );
  await as(bea);
  await query("select delete_account($1)", [bea]);
  await admin();
  assert.equal(
    await query("select count(*)::int as data from private.push_subscriptions"),
    0,
  );
});
test("push claim excludes read and answered proposals, leases, retries and retires a device", async (t) => {
  const { as, run, admin, query, propose } = await setup(t);
  await as(bea);
  await query(
    "select save_push_subscription($1,'https://web.push.apple.com/test','B'||repeat('A',86),repeat('A',22),'en')",
    [bea],
  );
  const trade = await propose(ana, bea);
  await admin();
  const claim = () =>
    query<
      {
        subscription: string;
        attempt: number;
        payload: { notification_id: string; event: string };
      }[]
    >("select claim_push_deliveries(10) as data");
  const service = () => run("reset role; set role service_role");
  await run("update private.notifications set read_at=now()");
  await service();
  assert.deepEqual(await claim(), []);
  await admin();
  await run(
    "update private.notifications set read_at=null; update private.trades set state='rejected'",
  );
  await service();
  assert.deepEqual(await claim(), []);
  await admin();
  await run("update private.trades set state='proposed'");
  await service();
  const both = (await Promise.all([claim(), claim()])).flat();
  assert.equal(both.length, 1);
  const first = both[0]!;
  assert.deepEqual(first.payload, {
    event: "proposed",
    notification_id: first.payload.notification_id,
    trade_id: trade.id,
  });
  const complete = (attempt: number, status: number) =>
    query("select complete_push_deliveries($1)", [
      JSON.stringify([
        {
          subscription: first.subscription,
          notification_id: first.payload.notification_id,
          attempt,
          status,
        },
      ]),
    ]);
  await complete(1, 503);
  assert.equal((await claim())[0]?.attempt, 2);
  await complete(1, 410);
  await complete(2, 410);
  await admin();
  assert.equal(
    await query("select count(*)::int as data from private.push_subscriptions"),
    0,
  );
});

test("push event eligibility, lease expiry and five attempt cap", async (t) => {
  const { as, run, admin, query } = await setup(t);
  await as(bea);
  await query(
    "select save_push_subscription($1,'https://updates.push.services.mozilla.com/wpush/v2/x','B'||repeat('A',86),repeat('A',22),'en')",
    [bea],
  );
  await admin();
  await run(`
 insert into private.trades(edition,proposer,recipient,state,expires_at,proposer_cancel_at)
 select 'fixture-special','${ana}','${bea}',state,now()+interval '1 day',cancelled from (values
 ('proposed',null::timestamptz),('accepted',null),('accepted',now()),('completed',null),('expired',null)) t(state,cancelled);
 insert into private.notifications(user_id,partner,event,trade_id)
 select recipient,proposer,case when proposer_cancel_at is not null then 'cancel_requested' else state end,id from private.trades;
 insert into private.trade_reports(trade_id,reporter,reason) select id,proposer,'other' from private.trades where state='completed';
 set role service_role;`);
  const claim = () =>
    query<
      {
        subscription: string;
        attempt: number;
        payload: { notification_id: string; event: string };
      }[]
    >("select claim_push_deliveries(10) as data");
  const batch = await claim();
  assert.deepEqual(batch.map((x) => x.payload.event).sort(), [
    "accepted",
    "cancel_requested",
    "completed",
    "expired",
    "proposed",
    "reported",
  ]);
  assert.deepEqual(await claim(), []);
  await run(
    "reset role; update private.push_deliveries set claimed_at=now()-interval '11 minutes';set role service_role",
  );
  for (let i = 2; i <= 5; i++) {
    const rows = await claim();
    assert.equal(rows.length, i === 2 ? 6 : 1);
    assert.equal(rows[0]?.attempt, i);
    await query("select complete_push_deliveries($1)", [
      JSON.stringify(
        rows.map(({ subscription, attempt, payload }, index) => ({
          subscription,
          attempt,
          notification_id: payload.notification_id,
          status: index === 0 ? 500 : 201,
        })),
      ),
    ]);
  }
  assert.deepEqual(await claim(), []);
  await admin();
  assert.equal(
    await query(
      "select count(*)::int as data from private.push_deliveries where status='sent'",
    ),
    5,
  );
  await run(
    "update private.profiles set active=false where user_id='" + bea + "'",
  );
  assert.equal(
    await query("select count(*)::int as data from private.push_subscriptions"),
    0,
  );
});
