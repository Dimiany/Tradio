import test from "node:test";
import assert from "node:assert/strict";
import {
  decode,
  encode,
  encrypt,
  vapid,
} from "../supabase/functions/push-deliveries/crypto";
import { parsePushPayload } from "../src/notificationParse";
import { pushCopy } from "../src/pushCopy";
test("RFC 8291 Appendix A, entire aes128gcm record", async () => {
  const header = decode(
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  );
  const curve = { name: "ECDH", namedCurve: "P-256" };
  const publicKey = await crypto.subtle.importKey(
    "raw",
    header.slice(21),
    curve,
    true,
    [],
  );
  const privateKey = await crypto.subtle.importKey(
    "jwk",
    {
      ...(await crypto.subtle.exportKey("jwk", publicKey)),
      key_ops: ["deriveBits"],
      d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
    },
    curve,
    false,
    ["deriveBits"],
  );
  const record = await encrypt(
    "When I grow up, I want to be a watermelon",
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
    "BTBZMqHH6r4Tts7J_aSIgg",
    header.slice(0, 16),
    { privateKey, publicKey },
  );
  assert.deepEqual(record.slice(0, 86), header);
  assert.equal(
    encode(record.slice(86)),
    "8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ",
  );
});
test("VAPID signs for the service origin", async () => {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const token = await vapid(
    "https://fcm.googleapis.com",
    "https://example.org",
    encode(
      new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)),
    ),
    (await crypto.subtle.exportKey("jwk", pair.privateKey)).d!,
  );
  const [h, b, s] = token.slice(8).split(",")[0]!.split(".");
  assert.equal(
    JSON.parse(new TextDecoder().decode(decode(b!))).aud,
    "https://fcm.googleapis.com",
  );
  assert.ok(
    await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pair.publicKey,
      decode(s!),
      new TextEncoder().encode(h + "." + b),
    ),
  );
});
test("worker translations cover only push events and payload strips extras", () => {
  const payload = {
    event: "proposed",
    notification_id: "1",
    trade_id: crypto.randomUUID(),
  };
  assert.deepEqual(parsePushPayload({ ...payload, extra: true }), payload);
  for (const bad of [
    { event: "friend_request" },
    { trade_id: "../" },
    { notification_id: 0 },
  ])
    assert.throws(() => parsePushPayload({ ...payload, ...bad }));
  for (const { events } of Object.values(pushCopy)) {
    assert.equal(Object.keys(events).length, 7);
    for (const [event, text] of Object.entries(events)) {
      assert.ok(text);
      if (event === "spare_available") {
        const watch = {
          event,
          edition: "fixture-special",
          code: "A1",
          notification_id: "11",
        };
        assert.deepEqual(
          parsePushPayload({ ...watch, holder: "private" }),
          watch,
        );
        assert.throws(() => parsePushPayload({ ...watch, edition: "../" }));
        assert.throws(() => parsePushPayload({ ...watch, code: null }));
      } else parsePushPayload({ ...payload, event });
    }
  }
});

test("sender authenticates, limits parallel sends, sets headers and reports statuses", async (t) => {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const point = encode(
    new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)),
  );
  const config: Record<string, string> = {
    PUSH_SECRET: crypto.randomUUID(),
    SUPABASE_URL: "https://example.org",
    SUPABASE_SERVICE_ROLE_KEY: crypto.randomUUID(),
    VAPID_SUBJECT: "https://example.org",
    VAPID_PUBLIC_KEY: point,
    VAPID_PRIVATE_KEY: (await crypto.subtle.exportKey("jwk", pair.privateKey))
      .d!,
  };
  let handler!: (request: Request) => Promise<Response>;
  Object.defineProperty(globalThis, "Deno", {
    configurable: true,
    value: {
      env: { get: (key: string) => config[key] },
      serve: (fn: typeof handler) => {
        handler = fn;
      },
    },
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, "Deno");
  });
  const rows = Array.from({ length: 8 }, (_, i) => ({
    subscription: crypto.randomUUID(),
    attempt: 1,
    endpoint: "https://fcm.googleapis.com/send/" + i,
    p256dh: point,
    auth: encode(crypto.getRandomValues(new Uint8Array(16))),
    deadline: new Date(Date.now() + 60000).toISOString(),
    payload:
      i === 7
        ? {
            event: "spare_available",
            notification_id: "8",
            edition: "fixture-special",
            code: "A1",
          }
        : {
            event: i === 0 ? "proposed" : "accepted",
            trade_id: crypto.randomUUID(),
            notification_id: String(i + 1),
          },
  }));
  let active = 0,
    peak = 0,
    claims = 0;
  const sends: Request[] = [];
  let completed: unknown;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/claim_push_deliveries")) {
      claims++;
      return Response.json(rows);
    }
    if (url.endsWith("/complete_push_deliveries")) {
      completed = JSON.parse(String(init.body)).p_items;
      return new Response(null, { status: 204 });
    }
    sends.push(new Request(url, init));
    peak = Math.max(peak, ++active);
    await new Promise((resolve) => setTimeout(resolve, 30));
    active--;
    return new Response(null, { status: url.endsWith("/0") ? 410 : 201 });
  });
  await import("../supabase/functions/push-deliveries/index");
  const invoke = (token: string) =>
    handler(
      new Request("https://example.org", {
        method: "POST",
        headers: { authorization: "Bearer " + token },
      }),
    );
  assert.equal((await invoke("incorrect")).status, 401);
  assert.equal(claims, 0);
  assert.equal((await invoke(config.PUSH_SECRET!)).status, 204);
  assert.equal(sends.length, 8);
  assert.ok(peak > 1 && peak <= 5);
  for (const request of sends) {
    const row = rows.find((item) => item.endpoint === request.url)!;
    const headers = request.headers;
    assert.equal(
      headers.get("Topic"),
      row.payload.trade_id?.replaceAll("-", "") ?? "watch-8",
    );
    assert.equal(
      headers.get("Urgency"),
      row.payload.event === "proposed" ? "high" : "normal",
    );
    assert.equal(headers.get("Content-Encoding"), "aes128gcm");
    assert.equal(request.redirect, "error");
    assert.ok(
      Number(headers.get("TTL")) > 0 && Number(headers.get("TTL")) <= 60,
    );
    assert.ok(headers.get("Authorization")?.startsWith("vapid t="));
    assert.ok(
      !(await request.text()).includes(
        row.payload.trade_id ?? "fixture-special",
      ),
    );
  }
  assert.ok(Array.isArray(completed));
  assert.equal(completed.length, rows.length);
  const results = completed;
  for (const [index, row] of rows.entries())
    assert.deepEqual(
      results.find((item) => item.subscription === row.subscription),
      {
        subscription: row.subscription,
        attempt: 1,
        notification_id: row.payload.notification_id,
        status: index === 0 ? 410 : 201,
      },
    );
});
