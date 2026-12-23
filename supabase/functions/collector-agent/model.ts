import type { Locale, ProposalKind } from "./parser.ts";

export type Turn = { role: "user" | "assistant"; text: string };
export type Counts = { have: number; missing: number; spares: number };
export const screens = [
  "home",
  "albums",
  "search",
  "trades",
  "chat",
  "profile",
  "settings",
  "support",
] as const;
export const bulkActions = ["complete", "clear", "clear_spares"] as const;
/** `codes` is a list for the parser; `names` are looked up by the app. */
type Stickers = { codes: string; names: string[] };
export type Intent =
  | ({ result: "lookup" } & Stickers)
  | ({ result: "collectors" } & Stickers)
  | ({ result: "proposal"; kind: ProposalKind } & Stickers)
  | ({
      result: "bulk";
      action: (typeof bulkActions)[number];
      team: string;
    } & Stickers)
  | { result: "undo" }
  | { result: "help" }
  | { result: "list"; status: "missing" | "spares"; team: string }
  | { result: "progress" }
  | { result: "trades" }
  | { result: "open"; screen: (typeof screens)[number] }
  | { result: "album"; album: string };
/** What the model said: words, or things for the app to do in order. */
export type Answer = string | Intent[];

export const model = "@cf/google/gemma-4-26b-a4b-it";

const stickers = {
  codes: {
    type: "array",
    items: { type: "string" },
    description:
      'Codes exactly as the user wrote them, such as "12" or "S250". A range is "12-16". Repeat a code once per copy.',
  },
  names: {
    type: "array",
    items: { type: "string" },
    description:
      "Players, coaches or teams the user named instead of a code. Never guess the code of a name. Repeat a name once per copy.",
  },
};
const tool = (name: string, description: string, properties: object = {}) => ({
  type: "function",
  function: {
    name,
    description,
    parameters: {
      type: "object",
      properties,
      required: Object.keys(properties).filter(
        (key) =>
          !["codes", "names", "team", "except_codes", "except_names"].includes(
            key,
          ),
      ),
    },
  },
});
const tools = [
  tool(
    "check_stickers",
    "Show whether the user has, misses or has spares of specific stickers, by code or by name.",
    stickers,
  ),
  tool(
    "list_stickers",
    "List the stickers the user is missing, or the spares they can swap, optionally for one team or section.",
    {
      status: { type: "string", enum: ["missing", "spares"] },
      team: { type: "string", description: "Team or section, if named." },
    },
  ),
  tool(
    "show_progress",
    "Show how complete the album is, with totals of missing and spare stickers.",
  ),
  tool(
    "find_collectors",
    "Show collectors who can swap with the user. Give codes or names only if the user asks who has specific stickers.",
    stickers,
  ),
  tool(
    "show_trades",
    "Show the user's open trades and proposals waiting for an answer.",
  ),
  tool(
    "propose_change",
    "Show a change to the user's collection for them to confirm. add: stickers they just got or found. remove: stickers they gave away, swapped or lost. duplicates: the total spares they say they have. missing: stickers they say they need.",
    {
      kind: {
        type: "string",
        enum: ["add", "remove", "duplicates", "missing"],
      },
      ...stickers,
    },
  ),
  tool(
    "change_all",
    'Show a change to the whole album, or to one whole team or section, for the user to confirm. Always use it instead of propose_change for "all", a whole team, "everything", "the whole album" or "the rest", without asking for codes. complete: record every sticker still missing as owned, for example "fill in my album", "add them all", "I have everything". clear: empty the album. clear_spares: take away all spares and keep one copy of each. "I have all except 45" is complete with except_codes ["45"].',
    {
      action: { type: "string", enum: bulkActions },
      team: {
        type: "string",
        description: "Team or section, only if the user limits it to one.",
      },
      except_codes: {
        ...stickers.codes,
        description:
          'Codes the user excludes, such as "12". A range is "12-16".',
      },
      except_names: {
        ...stickers.names,
        description: "Players, coaches or teams the user excludes by name.",
      },
    },
  ),
  tool("undo_last", "Take back the last change the user saved in this chat."),
  tool(
    "show_help",
    "Show what you can do. Use it when the user asks what you can do or how you can help.",
  ),
  tool("open_screen", "Take the user to a screen of the app.", {
    screen: { type: "string", enum: screens },
  }),
  tool("choose_album", "Switch to another album of the user.", {
    album: { type: "string", description: "The album id." },
  }),
];

const guide = `How Tradio works: the user follows albums and records stickers by tapping them in Albums or by telling you. An album can be tracked in full, or as a list of only spares or only missing stickers. To swap, the user opens a collector in Trades and sends a proposal; the other side accepts or declines; they agree on a meeting in Chat and swap in person; each confirms the handover in Trades and can then rate the other. The swap area (a city or country) is set in Profile. Language and account are in Settings. You can: record stickers the user got or gave away, by number, range or name; fill in or empty the whole album or one team; undo the last change; look up stickers; list missing stickers and spares; show progress; find collectors to swap with; show open trades; open screens; switch album.`;

/**
 * The model picks what the app should do or answers in words. The app reads
 * the collection itself, so a reply cannot invent a sticker or a collector.
 */
export function modelRequest(
  locale: Locale,
  message: string,
  history: readonly Turn[],
  album: { title: string; base: number; extra: string[] },
  albums: readonly { id: string; title: string }[],
  counts: Counts | null,
) {
  const facts =
    `Current album: ${album.title}, ${album.base} base stickers${album.extra.length ? ` and ${album.extra.length} Extra (${album.extra.join(", ")})` : ""}.` +
    (counts
      ? ` The user has ${counts.have} of the base stickers, misses ${counts.missing} and holds ${counts.spares} spare copies.`
      : " The user keeps only a simple list, so totals are unknown.") +
    ` Albums of the user: ${albums.map(({ id, title }) => `${title} (id ${id})`).join("; ")}.`;
  return {
    model,
    max_tokens: 900,
    temperature: 0.2,
    // Thinking made answers several times slower and could use up the tokens.
    chat_template_kwargs: { enable_thinking: false },
    tools,
    messages: [
      {
        role: "system",
        content: `You are the assistant inside Tradio, an app where sticker collectors track albums and swap spares. Reply in ${locale === "el" ? "Greek" : "English"}, warmly and naturally, in one to three short sentences of plain text without Markdown. ${facts} ${guide} Act with the tools instead of explaining: use one whenever the user asks about stickers, progress, collectors or trades, wants to go somewhere, or says what they got, gave, have spare or need. Every change is shown to the user for confirmation first, so propose it at once instead of asking whether to go ahead. Users often write Greek without accents or in Latin letters, such as "symplirose ta ola" for "συμπλήρωσέ τα όλα" and "pira" for "πήρα". In Greek call stickers "αυτοκόλλητα". Call several tools when the message asks for several things. If it is about another album, call choose_album together with the other tool. Earlier turns tell you what words such as "it" or "those" mean. When the user corrects a change that is not saved yet, propose the whole corrected change again. If you cannot tell which stickers they mean, ask one short question. Never state facts about specific stickers, players or collectors yourself, and never say that something was saved, sent or changed. You cannot send messages or proposals; the user does that with the buttons shown. For topics unrelated to collecting or Tradio, say briefly what you can help with.`,
      },
      ...history.map(({ role, text }) => ({ role, content: text })),
      { role: "user", content: message },
    ],
  };
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function readStickers(input: Record<string, unknown>): Stickers | null {
  const read = (value: unknown, limit: number, valid: RegExp) => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > limit) return null;
    const list = value.map((item) => String(item).trim());
    return list.every((item) => valid.test(item)) ? list : null;
  };
  const codes = read(input.codes, 200, /^[^,;/]{1,20}$/);
  const names = read(input.names, 20, /^[^\n]{1,60}$/);
  return codes && names ? { codes: codes.join(", "), names } : null;
}

/** The model sometimes joins two calls of a tool as `{…}{…}`. */
function readInputs(raw: unknown): unknown[] {
  if (typeof raw !== "string") return [raw ?? {}];
  try {
    return [JSON.parse(raw || "{}")];
  } catch {
    try {
      return JSON.parse(`[${raw.replace(/\}\s*\{/g, "},{")}]`);
    } catch {
      return [null];
    }
  }
}

function readCall(call: unknown): (Intent | null)[] {
  if (!record(call) || !record(call.function)) return [null];
  const { name, arguments: raw } = call.function;
  return readInputs(raw).map((input) =>
    record(input)
      ? // Or it asks for the whole album through the tool for single stickers.
        readIntent(
          name === "propose_change" && "action" in input ? "change_all" : name,
          input,
        )
      : null,
  );
}

function readIntent(
  name: unknown,
  input: Record<string, unknown>,
): Intent | null {
  if (name === "show_progress") return { result: "progress" };
  if (name === "show_trades") return { result: "trades" };
  if (name === "undo_last") return { result: "undo" };
  if (name === "show_help") return { result: "help" };
  if (name === "change_all") {
    const action = bulkActions.find((known) => known === input.action);
    const team = input.team ?? "";
    const except = readStickers({
      codes: input.except_codes,
      names: input.except_names,
    });
    return action && except && typeof team === "string" && team.length <= 60
      ? { result: "bulk", action, team: team.trim(), ...except }
      : null;
  }
  if (name === "choose_album")
    return typeof input.album === "string"
      ? { result: "album", album: input.album }
      : null;
  if (name === "open_screen") {
    const screen = screens.find((known) => known === input.screen);
    return screen ? { result: "open", screen } : null;
  }
  if (name === "list_stickers") {
    const team = input.team ?? "";
    return (input.status === "missing" || input.status === "spares") &&
      typeof team === "string" &&
      team.length <= 60
      ? { result: "list", status: input.status, team: team.trim() }
      : null;
  }
  const found = readStickers(input);
  if (!found) return null;
  if (name === "find_collectors") return { result: "collectors", ...found };
  if (!found.codes && !found.names.length) return null;
  if (name === "check_stickers") return { result: "lookup", ...found };
  return name === "propose_change" &&
    (input.kind === "add" ||
      input.kind === "remove" ||
      input.kind === "duplicates" ||
      input.kind === "missing")
    ? { result: "proposal", kind: input.kind, ...found }
    : null;
}

/** Null unless every requested step is known, so nothing is skipped quietly. */
export function modelAnswer(data: unknown): Answer | null {
  const choice =
    record(data) && Array.isArray(data.choices) ? data.choices[0] : null;
  const message = record(choice) && record(choice.message) && choice.message;
  if (!message) return null;
  if (Array.isArray(message.tool_calls) && message.tool_calls.length) {
    const intents = message.tool_calls.flatMap(readCall);
    return intents.length <= 5 &&
      intents.every((intent): intent is Intent => intent !== null)
      ? intents
      : null;
  }
  const reply =
    typeof message.content === "string" &&
    message.content.replace(/\*\*|^#+ /gm, "").trim();
  return reply ? reply.slice(0, 1800) : null;
}
