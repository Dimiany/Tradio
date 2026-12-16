// This test can only target the disposable CI stack on loopback.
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
const password = randomUUID();
async function signup(c) {
  const email = randomUUID() + "@example.com";
  const result = await c.auth.signUp({
    email,
    password,
    options: { data: { adult: true } },
  });
  assert.ifError(result.error);
  assert.ok(!result.data.session);
  assert.ok((await c.auth.signInWithPassword({ email, password })).error);
  for (let i = 0; i < 20; i++) {
    const inbox = await fetch("http://127.0.0.1:54324/api/v1/messages").then(
      (r) => r.json(),
    );
    const letter = inbox.messages.find((m) =>
      m.To.some((x) => x.Address === email),
    );
    if (!letter) {
      await delay(400);
      continue;
    }
    const message = await fetch(
      "http://127.0.0.1:54324/api/v1/message/" + letter.ID,
    ).then((r) => r.json());
    const token = message.HTML.match(/\b[0-9]{8}\b/)?.[0];
    if (!token)
      console.log({
        hasHtml: !!message.HTML,
        hasLink: message.HTML.includes("href="),
        hasTemplate: message.HTML.includes("within 10 minutes"),
        shortCode: /\b[0-9]{6}\b/.test(message.HTML),
      });
    assert.ok(token, "Expected verification code template");
    assert.ifError(
      (await c.auth.verifyOtp({ type: "signup", email, token })).error,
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
await signup(a);
await signup(b);
const write = (c, p_area) =>
  c.rpc("save_collector_profile", {
    p_area,
    p_alias: "Demo",
    p_language: "el",
    p_consent: !!p_area,
  });
assert.ifError((await write(a, "athens")).error);
assert.equal((await a.rpc("collector_profile")).data.area, "athens");
assert.deepEqual((await b.rpc("collector_profile")).data, {
  area: null,
  alias: null,
  language: "en",
});
assert.ok((await write(b, "piraeus")).error);
assert.ifError((await write(a, null)).error);
assert.equal((await a.rpc("collector_profile")).data.area, null);
console.log(
  "Verified signup, confirmation, login, owner-only profile and location withdrawal.",
);
