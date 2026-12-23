import type { Locale, ProposalKind } from "./parser.ts";

export type Turn = { role: "user" | "assistant"; text: string };
export type Counts = { have: number; missing: number; spares: number };
export type Intent =
  | { result: "reply"; reply: string }
  | { result: "lookup"; codes: string }
  | { result: "collectors" }
  | { result: "proposal"; kind: ProposalKind; codes: string };

export const model = "@cf/google/gemma-4-26b-a4b-it";

const codes = {
  type: "array",
  items: { type: "string" },
  description:
    'Codes exactly as the user wrote them, such as "12" or "S250". A range is "12-16".',
};
const tool = (
  name: string,
  description: string,
  properties: object = {},
  required: string[] = [],
) => ({
  type: "function",
  function: {
    name,
    description,
    parameters: { type: "object", properties, required },
  },
});
const tools = [
  tool(
    "check_stickers",
    "Show whether the user has, misses or has spares of specific stickers.",
    { codes },
    ["codes"],
  ),
  tool(
    "find_collectors",
    "Show collectors who can swap stickers with the user in this album.",
  ),
  tool(
    "propose_change",
    "Show a change to the user's collection for them to confirm. add: stickers they just got or found, repeating a code once per copy. duplicates: the spares they say they have, repeating a code once per spare copy. missing: stickers they say they need.",
    {
      kind: { type: "string", enum: ["add", "duplicates", "missing"] },
      codes,
    },
    ["kind", "codes"],
  ),
];

/**
 * The model only picks one intent or writes small talk. The app answers from
 * the collection itself, so a reply cannot invent a sticker or a collector.
 */
export function modelRequest(
  locale: Locale,
  message: string,
  history: readonly Turn[],
  album: { title: string; base: number; extra: string[] } | null,
  counts: Counts | null,
) {
  const facts = album
    ? `Current album: ${album.title}, ${album.base} base stickers${album.extra.length ? ` and ${album.extra.length} Extra (${album.extra.join(", ")})` : ""}.` +
      (counts
        ? ` The user has ${counts.have} of the base stickers, misses ${counts.missing} and holds ${counts.spares} spare copies.`
        : " The user keeps only a simple list, so totals are unknown.")
    : "No album is selected.";
  return {
    model,
    max_tokens: 900,
    temperature: 0.2,
    tools,
    messages: [
      {
        role: "system",
        content: `You are the assistant of Tradio, an app where sticker collectors track albums and swap spares. Reply in ${locale === "el" ? "Greek" : "English"}, in one to three short, natural sentences of plain text without Markdown. ${facts} Use a tool whenever the user asks about specific stickers, asks who can swap, or says what they got, have spare or need. Never state facts about specific stickers, players or collectors yourself. You cannot save or send anything: changes are saved only when the user confirms them in the app. For topics unrelated to collecting, say briefly that you only help with the collection.`,
      },
      ...history.map(({ role, text }) => ({ role, content: text })),
      { role: "user", content: message },
    ],
  };
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** Null for anything that is not a known intent or a non-empty reply. */
export function modelIntent(data: unknown): Intent | null {
  const choice =
    record(data) && Array.isArray(data.choices) ? data.choices[0] : null;
  const message = record(choice) && record(choice.message) && choice.message;
  if (!message) return null;
  const call = Array.isArray(message.tool_calls) ? message.tool_calls[0] : null;
  if (record(call) && record(call.function)) {
    const { name, arguments: raw } = call.function;
    let input: unknown;
    try {
      input = typeof raw === "string" ? JSON.parse(raw || "{}") : raw;
    } catch {
      return null;
    }
    if (name === "find_collectors") return { result: "collectors" };
    if (
      !record(input) ||
      !Array.isArray(input.codes) ||
      !input.codes.length ||
      input.codes.length > 200 ||
      !input.codes.every((code) => /^[^,;/]{1,20}$/.test(String(code).trim()))
    )
      return null;
    const list = input.codes.map((code) => String(code).trim()).join(", ");
    if (name === "check_stickers") return { result: "lookup", codes: list };
    if (
      name === "propose_change" &&
      (input.kind === "add" ||
        input.kind === "duplicates" ||
        input.kind === "missing")
    )
      return { result: "proposal", kind: input.kind, codes: list };
    return null;
  }
  const reply = typeof message.content === "string" && message.content.trim();
  return reply ? { result: "reply", reply: reply.slice(0, 1800) } : null;
}
