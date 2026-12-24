import { readFileSync, writeFileSync } from "node:fs";

const production = "zztwmvjrddrvnxcpnvba.supabase.co";
const staging = "bdbvleiixcpfplpuyepx.supabase.co";

export function webHeaders(env, headers) {
  const branch = env.WORKERS_CI_BRANCH;
  const target = env.TRADIO_TARGET ?? "production";
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  // Local guest and disposable Supabase builds have no hosted target.
  if (!branch && !env.TRADIO_TARGET && url !== "https://" + staging)
    return headers;

  const preview = branch && branch !== "main";
  const useStaging = target === "staging" || (!branch && !env.TRADIO_TARGET);
  if (
    !["production", "staging"].includes(target) ||
    (preview && !useStaging) ||
    url !== "https://" + (useStaging ? staging : production) ||
    !env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_") ||
    env.EXPO_PUBLIC_GUEST_MODE === "1"
  )
    throw new Error("Check Worker target, Supabase URL and publishable key.");

  return useStaging ? headers.replaceAll(production, staging) : headers;
}

if (import.meta.main) {
  const path = "dist/_headers";
  const headers = webHeaders(
    process.env,
    readFileSync("public/_headers", "utf8"),
  );
  if (process.argv.includes("--headers")) writeFileSync(path, headers);
}
