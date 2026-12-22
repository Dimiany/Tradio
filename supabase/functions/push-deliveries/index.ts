/// <reference path="./runtime.d.ts" />
import { encrypt, vapid } from "./crypto.ts";
import { parsePushPayload } from "./payload.ts";

function env(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw Error("Missing configuration");
  return value;
}
// Compares digests so the time taken does not depend on where the inputs differ.
async function sameSecret(given: string | null, expected: string) {
  const digest = async (value: string) =>
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    );
  const [a, b] = await Promise.all([digest(given ?? ""), digest(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return given !== null && diff === 0;
}
async function rpc(name: string, args: unknown): Promise<unknown> {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const response = await fetch(env("SUPABASE_URL") + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw Error("RPC failed");
  return response.status === 204 ? null : response.json();
}
function parseDelivery(row: unknown) {
  if (!row || typeof row !== "object") throw Error("Invalid delivery");
  const { subscription, attempt, endpoint, p256dh, auth, deadline, payload } =
    Object.fromEntries(Object.entries(row));
  if (
    typeof subscription !== "string" ||
    typeof attempt !== "number" ||
    typeof deadline !== "string" ||
    !Number.isFinite(Date.parse(deadline)) ||
    typeof p256dh !== "string" ||
    typeof auth !== "string" ||
    typeof endpoint !== "string" ||
    !/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com|web\.push\.apple\.com)\//.test(
      endpoint,
    )
  )
    throw Error("Invalid delivery");
  return {
    subscription,
    attempt,
    endpoint,
    p256dh,
    auth,
    deadline,
    payload: parsePushPayload(payload),
  };
}

Deno.serve(async (request: Request) => {
  try {
    if (
      request.method !== "POST" ||
      !(await sameSecret(
        request.headers.get("authorization"),
        "Bearer " + env("PUSH_SECRET"),
      ))
    )
      return new Response(null, { status: 401 });
    const pub = env("VAPID_PUBLIC_KEY"),
      priv = env("VAPID_PRIVATE_KEY"),
      subject = env("VAPID_SUBJECT");
    const data = await rpc("claim_push_deliveries", { p_limit: 20 });
    if (!Array.isArray(data)) throw Error("Invalid batch");
    const queue = data.map(parseDelivery);
    const results: {
      subscription: string;
      attempt: number;
      notification_id: string;
      status: number;
    }[] = [];
    // Serialize each endpoint so that a later topic replaces an earlier one.
    const devices = [...new Set(queue.map((row) => row.endpoint))];
    await Promise.all(
      Array.from({ length: 5 }, async () => {
        while (devices.length) {
          const device = devices.shift();
          for (const {
            endpoint,
            payload,
            p256dh,
            auth,
            deadline,
            subscription,
            attempt,
          } of queue.filter((row) => row.endpoint === device)) {
            let status = 0;
            try {
              const body = await encrypt(JSON.stringify(payload), p256dh, auth);
              const authorization = await vapid(
                new URL(endpoint).origin,
                subject,
                pub,
                priv,
              );
              const ttl = Math.floor(
                (Date.parse(deadline) - Date.now()) / 1000,
              );
              if (ttl >= 0) {
                const response = await fetch(endpoint, {
                  method: "POST",
                  redirect: "error",
                  signal: AbortSignal.timeout(4000),
                  headers: {
                    Authorization: authorization,
                    TTL: String(ttl),
                    Urgency: payload.event === "proposed" ? "high" : "normal",
                    Topic:
                      payload.trade_id?.replaceAll("-", "") ??
                      "watch-" + payload.notification_id,
                    "Content-Type": "application/octet-stream",
                    "Content-Encoding": "aes128gcm",
                  },
                  body,
                });
                status = response.status;
                await response.body?.cancel();
              }
            } catch {
              /* Never include provider data or capabilities in logs. */
            }
            results.push({
              subscription,
              attempt,
              notification_id: payload.notification_id,
              status,
            });
            if (status === 404 || status === 410) break;
          }
        }
      }),
    );
    if (results.length)
      await rpc("complete_push_deliveries", { p_items: results });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 500 });
  }
});
