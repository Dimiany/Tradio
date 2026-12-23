import {
  modelAnswer,
  modelRequest,
  type Answer,
  type Counts,
  type Intent,
  type Turn,
} from "./model.ts";
import { declaration, parseEntries, type Code } from "./parser.ts";

type Settings = {
  supabaseUrl: string;
  publishableKey: string;
  pilotOwner: string;
  cloudflareAccount: string;
  cloudflareToken: string;
  budgetUrl: string;
  budgetToken: string;
  subjectKey: string;
};
type Album = { id: string; en: string; el: string };
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const json = (body: object, status = 200) =>
  Response.json(body, { status, headers });
const problem = (error: string, status = 400) => json({ error }, status);
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const isAlbum = (value: unknown): value is Album =>
  record(value) &&
  typeof value.id === "string" &&
  typeof value.en === "string" &&
  typeof value.el === "string";
const isCode = (value: unknown): value is Code =>
  record(value) &&
  typeof value.code === "string" &&
  (value.printed === null || typeof value.printed === "string");
const isCatalogueAlbum = (value: unknown): value is Album & { codes: Code[] } =>
  record(value) &&
  Array.isArray(value.codes) &&
  value.codes.every(isCode) &&
  isAlbum(value);

const isTurn = (value: unknown): value is Turn =>
  record(value) &&
  (value.role === "user" || value.role === "assistant") &&
  typeof value.text === "string" &&
  value.text.length <= 600;
const isCounts = (value: unknown): value is Counts =>
  record(value) &&
  [value.have, value.missing, value.spares].every(
    (count) =>
      typeof count === "number" &&
      Number.isSafeInteger(count) &&
      count >= 0 &&
      count <= 100_000,
  );

export function createCollectorAgent(
  settings: Settings,
  send: typeof fetch = fetch,
) {
  async function askModel(
    owner: string,
    body: ReturnType<typeof modelRequest>,
  ): Promise<{ answer: Answer } | "quota" | "unclear" | null> {
    if (
      !settings.budgetUrl ||
      !settings.budgetToken ||
      !settings.subjectKey ||
      !settings.cloudflareAccount ||
      !settings.cloudflareToken
    )
      return null;
    try {
      // Keyed with a secret only this function holds, so the budget Worker
      // and anyone who knows account ids cannot link a counter to a user.
      const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(settings.subjectKey),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );
      const digest = await crypto.subtle.sign(
        "HMAC",
        key,
        new TextEncoder().encode("tradio-agent-budget:" + owner),
      );
      const subject = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      const budget = await send(settings.budgetUrl, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + settings.budgetToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ subject }),
        redirect: "error",
        signal: AbortSignal.timeout(4000),
      });
      if (budget.status === 429) return "quota";
      if (budget.status !== 204) return null;
      const response = await send(
        `https://api.cloudflare.com/client/v4/accounts/${settings.cloudflareAccount}/ai/v1/chat/completions`,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + settings.cloudflareToken,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          redirect: "error",
          signal: AbortSignal.timeout(25_000),
        },
      );
      // Workers AI answers 429 once the free daily allocation is used up.
      if (response.status === 429) return "quota";
      if (!response.ok) return null;
      const answer = modelAnswer(await response.json());
      return answer ? { answer } : "unclear";
    } catch {
      return null;
    }
  }

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return problem("method_not_allowed", 405);
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer "))
      return problem("unauthorized", 401);
    if (
      !settings.pilotOwner ||
      !settings.supabaseUrl ||
      !settings.publishableKey
    )
      return problem("disabled", 403);
    try {
      const upstream = {
        Authorization: authorization,
        apikey: settings.publishableKey,
      };
      const user = await send(settings.supabaseUrl + "/auth/v1/user", {
        headers: upstream,
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (!user.ok) return problem("unauthorized", 401);
      const actor: unknown = await user.json();
      if (!record(actor) || actor.id !== settings.pilotOwner)
        return problem("disabled", 403);
      const text = await request.text();
      if (text.length > 12_000) return problem("message_length");
      let payload: unknown;
      try {
        payload = JSON.parse(text);
      } catch {
        return problem("invalid_json");
      }
      if (
        !record(payload) ||
        (payload.album !== undefined &&
          (typeof payload.album !== "string" ||
            !/^[a-z0-9-]{1,80}$/.test(payload.album))) ||
        (payload.history !== undefined &&
          (!Array.isArray(payload.history) ||
            payload.history.length > 10 ||
            !payload.history.every(isTurn))) ||
        (payload.counts !== undefined && !isCounts(payload.counts))
      )
        return problem("invalid_request");
      const access = payload.access === true;
      const message =
        typeof payload.message === "string" ? payload.message.trim() : "";
      if (!access && (!message || message.length > 1000))
        return problem("message_length");
      if (!access && !payload.album) return problem("invalid_request");
      const locale = payload.locale === "el" ? "el" : "en";
      const catalogue = await send(
        settings.supabaseUrl + "/rest/v1/rpc/collector_agent_catalogue",
        {
          method: "POST",
          headers: { ...upstream, "Content-Type": "application/json" },
          body: JSON.stringify({
            p_owner: actor.id,
            p_album: access ? null : (payload.album ?? null),
          }),
          redirect: "error",
          signal: AbortSignal.timeout(5000),
        },
      );
      if (catalogue.status === 403) return problem("disabled", 403);
      if (catalogue.status === 404) return problem("album_unavailable", 404);
      if (!catalogue.ok) return problem("unavailable", 503);
      const context: unknown = await catalogue.json();
      if (
        !record(context) ||
        !Array.isArray(context.albums) ||
        !context.albums.every(isAlbum)
      )
        return problem("unavailable", 503);
      const version = 10;
      if (access) return json({ version, result: "access" });
      const { album, albums } = context;
      if (!isCatalogueAlbum(album) || album.id !== payload.album)
        return problem("unavailable", 503);
      // Codes are checked here; the app looks names up in the same catalogue.
      const prepare = (intent: Intent): object => {
        if (!("codes" in intent)) return intent;
        const single =
          intent.result !== "proposal" || intent.kind === "missing";
        return {
          ...intent,
          codes: undefined,
          ...parseEntries(
            album.codes,
            intent.codes,
            single ? "missing" : "duplicates",
          ),
        };
      };
      const act = (intents: Intent[]) =>
        json({
          version,
          result: "actions",
          album: album.id,
          actions: intents.map(prepare),
        });
      // An explicit declaration needs no model and keeps working without one.
      const command = declaration(message);
      if (
        command &&
        !command.mixed &&
        /\d/.test(command.input) &&
        // A question or other words around the codes are for the model.
        !/[?;]\s*$/.test(message) &&
        !parseEntries(album.codes, command.input, command.kind).invalid.some(
          (token) => !/\d/.test(token),
        )
      )
        return act([
          {
            result: "proposal",
            kind: command.kind,
            codes: command.input,
            names: [],
          },
        ]);
      const extra = album.codes.flatMap(({ printed }) =>
        printed ? [printed] : [],
      );
      const prompt = modelRequest(
        locale,
        message,
        (payload.history as Turn[] | undefined) ?? [],
        {
          title: album[locale],
          base: album.codes.length - extra.length,
          extra,
        },
        albums.map((item) => ({ id: item.id, title: item[locale] })),
        (payload.counts as Counts | undefined) ?? null,
      );
      let result = await askModel(actor.id, prompt);
      // The same words usually get a usable answer the second time.
      if (result === "unclear") result = await askModel(actor.id, prompt);
      if (result === "quota") return problem("quota", 429);
      if (result === "unclear") return problem("unclear", 422);
      if (!result) return problem("unavailable", 503);
      const { answer } = result;
      if (typeof answer === "string")
        return json({ version, result: "reply", reply: answer });
      if (
        answer.some(
          (intent) =>
            intent.result === "album" &&
            !albums.some(({ id }) => id === intent.album),
        )
      )
        return problem("unclear", 422);
      return act(answer);
    } catch {
      return problem("unavailable", 503);
    }
  };
}
