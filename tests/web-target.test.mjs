import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import test from "node:test";
import { webHeaders } from "../scripts/web-target.mjs";

const production = "zztwmvjrddrvnxcpnvba.supabase.co";
const staging = "bdbvleiixcpfplpuyepx.supabase.co";
const headers = readFileSync("public/_headers", "utf8");
const main = {
  WORKERS_CI_BRANCH: "main",
  EXPO_PUBLIC_SUPABASE_URL: "https://" + production,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local_check",
};
const stage = {
  ...main,
  TRADIO_TARGET: "staging",
  EXPO_PUBLIC_SUPABASE_URL: "https://" + staging,
};

test("each Worker permits only its own HTTPS and Realtime endpoints", () => {
  for (const [env, host] of [
    [main, production],
    [stage, staging],
    [{ ...stage, WORKERS_CI_BRANCH: "feature/test" }, staging],
  ]) {
    const result = webHeaders(env, headers);
    assert.deepEqual(result.match(/(?:https|wss):\/\/[^\s;]+\.supabase\.co/g), [
      "https://" + host,
      "wss://" + host,
    ]);
  }
});

test("reject production previews and mismatched or missing settings", () => {
  for (const env of [
    { ...main, WORKERS_CI_BRANCH: "feature/test" },
    { ...main, TRADIO_TARGET: "staging" },
    { ...stage, TRADIO_TARGET: "production" },
    { ...stage, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "" },
    { ...stage, EXPO_PUBLIC_GUEST_MODE: "1" },
  ])
    assert.throws(() => webHeaders(env, headers));
});
