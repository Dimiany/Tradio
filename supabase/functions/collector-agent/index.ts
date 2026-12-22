const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function parseCodes(text: string) {
  const codes: string[] = [];
  const upper = text.toUpperCase();
  for (const m of upper.matchAll(/\b(SR|S)(\d{3})\b/g)) {
    codes.push(`${m[1]}${m[2]}`);
  }
  const withoutExtra = upper.replace(/\b(SR|S)\d{3}\b/g, " ");
  for (const m of withoutExtra.matchAll(/\b(\d{1,3})\s*-\s*(\d{1,3})\b/g)) {
    const start = Number(m[1]);
    const end = Number(m[2]);
    if (end >= start && end - start <= 100) {
      for (let n = start; n <= end; n++) codes.push(String(n));
    }
  }
  const withoutRanges = withoutExtra.replace(/\b\d{1,3}\s*-\s*\d{1,3}\b/g, " ");
  for (const m of withoutRanges.matchAll(/\b(\d{1,3})\b/g)) {
    codes.push(m[1]!);
  }
  return [...new Set(codes)];
}

async function askModel(message: string): Promise<string> {
  const accountId = Deno.env.get("CF_ACCOUNT_ID") ?? "";
  const token = Deno.env.get("CF_API_TOKEN") ?? "";
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/meta/llama-3.1-8b-instruct-fp8-fast`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "cf-aig-gateway-id": "tradio-agent",
      },
      body: JSON.stringify({
        messages: [
          {
            role: "system",
            content:
              "Είσαι ο βοηθός συλλέκτη του Tradio, ελληνικής εφαρμογής ανταλλαγής αυτοκόλλητων. Απαντάς σύντομα, στα ελληνικά, στον ενικό. Δεν επινοείς κωδικούς, πλήθη ή χρήστες. Αν δεν ξέρεις, το λες. Το Euroleague 2026-27 έχει 468 αυτοκόλλητα + 40 Extra (S233-S252 Rare, SR233-SR252 Super-Rare).",
          },
          { role: "user", content: message },
        ],
        max_tokens: 300,
      }),
    },
  );
  if (!res.ok) return "Ο βοηθός δεν είναι διαθέσιμος αυτή τη στιγμή.";
  const data = await res.json();
  return data?.result?.response ?? "Δεν κατάλαβα, δοκίμασε αλλιώς.";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const publishable =
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
    Deno.env.get("SUPABASE_ANON_KEY") ??
    req.headers.get("apikey") ??
    "";

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: publishable },
  });
  if (!userRes.ok) return json({ error: "invalid_user" }, 401);
  const user = await userRes.json();

  let body: { message?: string; album?: string } = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const message = String(body.message ?? "").slice(0, 2000);
  const lower = message.toLowerCase();
  const kind = /λείπ|λειπ|missing/.test(lower)
    ? "missing"
    : /διπλ|dipla|duplicates/.test(lower)
    ? "duplicates"
    : "unknown";
  const codes = parseCodes(message);

  if (kind !== "unknown" && codes.length > 0 && !body.album) {
    return json({
      ok: true,
      version: 7,
      needsAlbum: true,
      question: "Σε ποιο άλμπουμ;",
      kind,
      codes,
    });
  }

  if (kind !== "unknown" && codes.length > 0) {
    return json({
      ok: true,
      version: 7,
      userId: user.id,
      album: body.album,
      kind,
      codes,
      confirm: true,
    });
  }

  const reply = await askModel(message);
  return json({ ok: true, version: 7, userId: user.id, kind, codes, reply });
});
