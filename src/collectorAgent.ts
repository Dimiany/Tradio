import { accounts } from "./accounts";
import { parseCollectorAgent } from "./collectorAgentParse";
import type { Album } from "./domain";
import type { Language } from "./copy";

export async function collectAgent(
  owner: string,
  locale: Language,
  input?: {
    message: string;
    album?: Album;
    history: { role: "user" | "assistant"; text: string }[];
    counts?: { have: number; missing: number; spares: number };
  },
) {
  if (!accounts) throw Error("disabled");
  const {
    data: { session },
    error: sessionError,
  } = await accounts.auth.getSession();
  if (sessionError || session?.user.id !== owner) throw Error("disabled");
  const { data, error, response } = await accounts.functions.invoke<unknown>(
    "collector-agent",
    {
      headers: { Authorization: "Bearer " + session.access_token },
      body: input
        ? { ...input, locale, album: input.album?.id }
        : { access: true },
      timeout: 40000,
    },
  );
  if (error) {
    if (response?.status === 429) throw Error("quota");
    if (response?.status === 403) throw Error("disabled");
    if (response?.status === 400) {
      const problem: unknown = await response.json().catch(() => null);
      if (
        problem &&
        typeof problem === "object" &&
        "error" in problem &&
        problem.error === "mixed"
      )
        throw Error("mixed");
    }
    throw Error("unavailable");
  }
  return parseCollectorAgent(data, input?.album);
}
