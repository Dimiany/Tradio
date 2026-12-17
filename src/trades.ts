// Trades and collector search: network calls. Screens live in TradeScreens.tsx.
import { accounts } from "./accounts";
import { clientId } from "./chat";
import type { Album } from "./domain";
import {
  parseCard,
  parseSearch,
  parseTrade,
  parseTrades,
  type Line,
  type RatingTag,
  type ReportReason,
  type Trade,
} from "./tradeParse";
export * from "./tradeParse";

async function tradeRequest(name: string, params: Record<string, unknown>) {
  if (!accounts) throw Error("Missing configuration");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await accounts
      .rpc(name, params)
      .abortSignal(controller.signal);
    if (response.error) throw response.error;
    return response.data as unknown;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchTrades(owner: string) {
  return parseTrades(await tradeRequest("my_trades", { p_owner: owner }));
}

export async function searchCollectors(owner: string, album: Album, page = 0) {
  const raw = await tradeRequest("search_collectors", {
    p_owner: owner,
    p_edition: album.id,
    p_page: page,
  });
  const pageData = parseSearch(album, raw);
  // parseSearch validates the array and preserves its order.
  const rows = (raw as { results: unknown[] }).results;
  return {
    ...pageData,
    results: pageData.results.map((row, i) => ({
      ...row,
      trustSource: rows[i],
    })),
  };
}

export async function fetchCard(owner: string, album: Album, id: string) {
  const raw = await tradeRequest("collector_card", {
    p_owner: owner,
    p_id: id,
    p_edition: album.id,
  });
  return { ...parseCard(album, raw), trustSource: raw };
}

/**
 * Pass the same request ID when retrying an uncertain call: the server then
 * returns the stored result instead of creating a second proposal.
 */
export async function proposeTrade(
  owner: string,
  request: string,
  album: Album,
  partner: string,
  give: Line[],
  receive: Line[],
) {
  return parseTrade(
    await tradeRequest("propose_trade", {
      p_owner: owner,
      p_request: request,
      p_edition: album.id,
      p_match: partner,
      p_give: give,
      p_receive: receive,
      p_slot: null,
    }),
  );
}

const commands = {
  accept: "accept_trade",
  cancel: "cancel_trade",
  confirm: "confirm_trade",
} as const;

/** accept, cancel (withdraw, reject or ask to cancel) or confirm the handover. */
export async function tradeCommand(
  owner: string,
  command: keyof typeof commands,
  trade: Trade,
  request = clientId(),
) {
  return parseTrade(
    await tradeRequest(commands[command], {
      p_owner: owner,
      p_request: request,
      p_trade: trade.id,
      p_version: trade.version,
    }),
  );
}

export async function reportTrade(
  owner: string,
  trade: Trade,
  reason: ReportReason,
) {
  return parseTrade(
    await tradeRequest("report_trade", {
      p_owner: owner,
      p_trade: trade.id,
      p_reason: reason,
    }),
  );
}

export async function rateTrade(
  owner: string,
  trade: Trade,
  stars: number,
  tags: RatingTag[],
) {
  await tradeRequest("rate_trade", {
    p_owner: owner,
    p_trade: trade.id,
    p_stars: stars,
    p_tags: tags,
  });
}
