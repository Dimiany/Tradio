// This test can only target the disposable CI stack on loopback.
import { execFile, execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const local = "http://127.0.0.1:54321";
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const client = () =>
  createClient(local, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
const a = client(),
  b = client();
// Auth requires lower and upper case letters and a digit.
const password = randomUUID() + "Aa1";
async function signup(c, language) {
  const email = randomUUID() + "@example.com";
  const result = await c.auth.signUp({
    email,
    password,
    options: { data: { adult: true, language } },
  });
  assert.ifError(result.error);
  assert.ok(!result.data.session);
  assert.ok((await c.auth.signInWithPassword({ email, password })).error);
  let firstMessage;
  for (let i = 0; i < 30; i++) {
    const inbox = await fetch("http://127.0.0.1:54324/api/v1/messages").then(
      (r) => r.json(),
    );
    const letter = inbox.messages.find(
      (m) => m.ID !== firstMessage && m.To.some((x) => x.Address === email),
    );
    if (!letter) {
      await delay(400);
      continue;
    }
    const message = await fetch(
      "http://127.0.0.1:54324/api/v1/message/" + letter.ID,
    ).then((r) => r.json());
    const token = message.HTML.match(/#confirm\/([\w-]+)"/)?.[1];
    if (!token)
      console.log({
        hasHtml: !!message.HTML,
        hasLink: message.HTML.includes("href="),
        hasTemplate: message.HTML.includes("within 24 hours"),
      });
    assert.ok(token, "Expected confirmation link");
    // The email follows the language of the page, subject included.
    assert.equal(
      /[Α-Ωα-ω]/.test(message.Subject + message.HTML),
      language === "el",
    );
    assert.equal(message.Subject.includes("Confirm"), language === "en");
    if (!firstMessage) {
      firstMessage = letter.ID;
      await delay(1200); // local email.max_frequency is one second
      assert.ifError((await c.auth.resend({ type: "signup", email })).error);
      continue;
    }
    assert.ifError(
      (await c.auth.verifyOtp({ type: "signup", token_hash: token })).error,
    );
    assert.ifError((await c.auth.signOut({ scope: "local" })).error);
    assert.ifError(
      (await c.auth.signInWithPassword({ email, password })).error,
    );
    return;
  }
  throw Error("No message in disposable local inbox");
}
assert.ok((await a.rpc("collector_profile")).error);
await signup(a, "el");
await signup(b, "en");
// A reset email follows the page that asked for it, else the sign-up language,
// else Greek (a Google account has no sign-up language).
async function recovery(c, page, english) {
  const { email } = (await c.auth.getUser()).data.user;
  const seen = async () =>
    (
      await fetch("http://127.0.0.1:54324/api/v1/messages").then((r) =>
        r.json(),
      )
    ).messages.filter((m) => m.To.some((x) => x.Address === email));
  const before = new Set((await seen()).map((m) => m.ID));
  await delay(1200); // local email.max_frequency is one second
  const redirectTo = page && "http://127.0.0.1:4173" + page;
  assert.ifError(
    (await client().auth.resetPasswordForEmail(email, { redirectTo })).error,
  );
  for (let i = 0; i < 30; i++) {
    const letter = (await seen()).find((m) => !before.has(m.ID));
    if (!letter) {
      await delay(400);
      continue;
    }
    const { Subject, HTML } = await fetch(
      "http://127.0.0.1:54324/api/v1/message/" + letter.ID,
    ).then((r) => r.json());
    assert.match(HTML, /#reset\/[\w-]+"/);
    if (page) assert.ok(HTML.includes(`href="${redirectTo}#reset/`));
    assert.equal(/[Α-Ωα-ω]/.test(Subject + HTML), !english);
    assert.equal(Subject === "Reset your password", english);
    return;
  }
  throw Error("No reset message in disposable local inbox");
}
await recovery(a, "/en/", true);
await recovery(b, "/", false);
await recovery(b, undefined, true);
assert.ifError((await b.auth.updateUser({ data: { language: null } })).error);
await recovery(b, undefined, false);
assert.ifError((await b.auth.updateUser({ data: { language: "en" } })).error);
const owner = (await a.auth.getUser()).data.user.id;
const agent = (client, id) =>
  client.rpc("collector_agent_catalogue", {
    p_owner: id,
    p_album: "euroleague-2026-27",
  });
const agentEdition = await agent(a, owner);
assert.ifError(agentEdition.error);
assert.equal(agentEdition.data.album.codes.length, 508);
assert.equal(
  agentEdition.data.album.codes.filter(({ printed }) => printed !== null)
    .length,
  40,
);
assert.equal((await agent(b, owner)).error?.code, "42501");
assert.ok((await agent(client(), owner)).error);
// An installed client cannot revive a retired edition. Rejection leaves revision zero.
const retired = await a.rpc("commit_inventory", {
  p_owner: owner,
  p_revision: 0,
  p_changes: [{ edition: "hoops-demo", code: "1", quantity: 1 }],
});
assert.equal(retired.error?.code, "22023");
assert.equal(
  (
    await a.rpc("collector_matches", {
      p_owner: owner,
      p_edition: "special-demo",
    })
  ).error?.code,
  "22023",
);
const edit = (c, n) =>
  c.rpc("commit_inventory", {
    p_owner: owner,
    p_revision: 0,
    p_changes: [{ edition: "fifa-world-cup-2026", code: "MEX 1", quantity: n }],
  });
assert.equal((await edit(b, 1)).error.code, "42501");
const results = await Promise.all([edit(a, 1), edit(a, 2)]);
assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
assert.equal((await a.rpc("inventory_snapshot")).data.revision, 1);
assert.equal((await b.rpc("inventory_snapshot")).data.revision, 0);
assert.deepEqual((await b.from("inventory_versions").select("*")).data, []);
const write = (c, p_area, p_alias = "Demo") =>
  c.rpc("save_collector_profile", {
    p_area,
    p_alias,
    p_language: "el",
    p_consent: !!p_area,
  });
assert.ifError((await write(a, "athens")).error);
assert.equal((await a.rpc("collector_profile")).data.area, "athens");
assert.deepEqual((await b.rpc("collector_profile")).data, {
  area: null,
  alias: null,
  language: "en",
  avatar: null,
  termsAccepted: false,
  emailVerified: true,
});
assert.ok((await write(b, "piraeus")).error);
assert.ifError((await write(b, "athens", "Partner")).error);
const partner = (await b.auth.getUser()).data.user.id;
const edition = "euroleague-2025-26";
const find = (c, p_owner, p_match = null) =>
  c.rpc("collector_matches", { p_owner, p_edition: edition, p_match });
const configure = (c, p_owner) =>
  c.rpc("save_match_settings", { p_owner, p_edition: edition, p_band: 0 });
assert.ok((await find(client(), owner)).error);
assert.equal((await find(b, owner)).error.code, "42501");
for (const [c, p_owner, p_revision, code] of [
  [a, owner, 1, "001"],
  [b, partner, 0, "002"],
]) {
  const saved = await c.rpc("commit_inventory", {
    p_owner,
    p_revision,
    p_changes: [{ edition, code, quantity: 2 }],
  });
  assert.ifError(saved.error);
}
assert.ifError((await configure(a, owner)).error);
assert.deepEqual((await find(a, owner)).data.matches, []);
assert.ifError((await configure(b, partner)).error);
const [offer] = (await find(a, owner)).data.matches;
assert.notEqual(offer.id, partner);
assert.deepEqual(offer, {
  id: offer.id,
  alias: "Partner",
  band: 0,
  pairs: 1,
  give: ["001"],
  receive: ["002"],
});
assert.deepEqual((await find(a, owner, offer.id)).data.matches, [offer]);
assert.ifError((await write(a, null)).error);
assert.equal((await a.rpc("collector_profile")).data.area, null);
assert.deepEqual((await find(b, partner)).data.matches, []);
console.log(
  "Verified signup, owner-only inventory, reciprocal discovery and location withdrawal.",
);

// Exercise the real PostgREST grants. Only the disposable CI database can
// provision this temporary role. Never print identities or JWTs.
const cockpit = () => a.rpc("admin_totals", { p_owner: owner });
assert.equal((await cockpit()).error?.code, "42501");
assert.match(owner, /^[0-9a-f-]{36}$/);
const sql = (input) =>
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_sticker-exchange",
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input, stdio: ["pipe", "ignore", "ignore"] },
  );
sql(
  `insert into private.admin_roles(user_id,role) values ('${owner}','owner');`,
);
try {
  const filters = { p_owner: owner, p_search: "", p_after: null, p_days: 0 };
  assert.ifError((await a.rpc("admin_collectors", filters)).error);
  assert.equal((await b.rpc("admin_collectors", filters)).error?.code, "42501");
  const { data: self } = await a.rpc("admin_collectors", filters);
  const one = { p_owner: owner, p_username: self[0].username };
  const details = await a.rpc("admin_collector", one);
  assert.ifError(details.error);
  assert.match(details.data.email, /@/);
  assert.equal((await b.rpc("admin_collector", one)).error?.code, "42501");
  const stock = await a.rpc("admin_stock", { p_owner: owner });
  assert.ifError(stock.error);
  assert.equal(
    stock.data[0].duplicates,
    stock.data[0].reserved_copies + stock.data[0].available,
  );
  assert.equal(
    (await b.rpc("admin_stock", { p_owner: owner })).error?.code,
    "42501",
  );
  const snapshot = await cockpit();
  assert.ifError(snapshot.error);
  assert.equal(snapshot.data[0].live_albums, 3);
  assert.ifError(
    (
      await a.rpc("admin_metrics", {
        p_owner: owner,
        p_from: "2026-01-01",
        p_to: "2026-01-01",
      })
    ).error,
  );
  assert.equal(
    (await b.rpc("admin_totals", { p_owner: owner })).error?.code,
    "42501",
  );
} finally {
  sql(`delete from private.admin_roles where user_id='${owner}';`);
}
assert.equal((await cockpit()).error?.code, "42501");

// Two independent PostgreSQL sessions. Keep the winning transaction open
// long enough for the other claim to see the same uncommitted candidate.
assert.match(partner, /^[0-9a-f-]{36}$/);
const trade = randomUUID();
const device = "https://fcm.googleapis.com/send/" + randomUUID();
assert.ifError(
  (
    await a.rpc("save_push_subscription", {
      p_owner: owner,
      p_endpoint: device,
      p_p256dh: "B" + "A".repeat(86),
      p_auth: "A".repeat(22),
      p_lang: "el",
    })
  ).error,
);
sql(`insert into private.trades(id,edition,proposer,recipient,expires_at) values ('${trade}','fifa-world-cup-2026','${partner}','${owner}',now()+interval '1 day');
 insert into private.notifications(user_id,event,trade_id) values ('${owner}','proposed','${trade}');`);
function parallelClaim() {
  return new Promise((resolve, reject) => {
    execFile(
      "docker",
      [
        "exec",
        "supabase_db_sticker-exchange",
        "psql",
        "-U",
        "postgres",
        "-d",
        "postgres",
        "-Atq",
        "-v",
        "ON_ERROR_STOP=1",
        "-c",
        "begin; set local role service_role; select jsonb_array_length(public.claim_push_deliveries(10)); select pg_sleep(1); commit;",
      ],
      (err, out) =>
        err ? reject(Error("Local claim failed")) : resolve(Number(out.trim())),
    );
  });
}
try {
  assert.deepEqual(
    (await Promise.all([parallelClaim(), parallelClaim()])).sort(),
    [0, 1],
  );
} finally {
  sql(`delete from private.trades where id='${trade}'`);
  assert.ifError(
    (
      await a.rpc("delete_push_subscription", {
        p_owner: owner,
        p_endpoint: device,
      })
    ).error,
  );
}
