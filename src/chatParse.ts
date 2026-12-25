// Runtime validation of chat responses. Pure, so unit tests can import it.

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const events = [
  "proposed",
  "accepted",
  "rejected",
  "withdrawn",
  "cancel_requested",
  "cancelled",
  "confirmed",
  "completed",
  "expired",
  "reported",
] as const;
export type TradeEvent = (typeof events)[number];
export type FriendState = "none" | "friends" | "outgoing" | "incoming";
export type Partner = {
  id: string;
  alias: string;
  avatar: string | null;
  verified: boolean;
};
export type ChatMessage = {
  id: number;
  from: "me" | "partner" | "system";
  createdAt: string;
  tradeId: string | null;
} & (
  | {
      kind: "text";
      body: string | null;
      hidden: boolean;
      clientId: string | null;
    }
  | { kind: "system"; body: TradeEvent }
);
export type Thread = {
  partner: Partner;
  friend: FriendState;
  canSend: boolean;
  messages: ChatMessage[];
  hasMore: boolean;
};
export type Inbox = {
  unread: number;
  conversations: {
    partner: Partner;
    friend: FriendState;
    canSend: boolean;
    unread: number;
    last: ChatMessage | null;
  }[];
};
export const maxMessageLength = 1000;

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid chat response");
  return value as Record<string, unknown>;
}
export const count = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
export const isFriend = (value: unknown): value is FriendState =>
  value === "none" ||
  value === "friends" ||
  value === "outgoing" ||
  value === "incoming";

export function parsePartner(value: unknown): Partner {
  const { id, alias, avatar, verified } = object(value);
  if (
    typeof id !== "string" ||
    !uuid.test(id) ||
    typeof alias !== "string" ||
    !alias ||
    (avatar !== null && typeof avatar !== "string") ||
    typeof verified !== "boolean"
  )
    throw Error("Invalid chat partner");
  return { id, alias, avatar, verified };
}

export function parseBlocks(value: unknown): Partner[] {
  if (!Array.isArray(value)) throw Error("Invalid blocks");
  return value.map(parsePartner);
}

export function parseMessage(value: unknown): ChatMessage {
  const { id, kind, from, body, hidden, tradeId, createdAt, clientId } =
    object(value);
  if (
    !count(id) ||
    (from !== "me" && from !== "partner" && from !== "system") ||
    typeof createdAt !== "string" ||
    Number.isNaN(Date.parse(createdAt)) ||
    (tradeId !== null && (typeof tradeId !== "string" || !uuid.test(tradeId)))
  )
    throw Error("Invalid chat message");
  const base = {
    id: id as number,
    from: from as ChatMessage["from"],
    createdAt,
    tradeId,
  };
  if (kind === "system") {
    if (!events.includes(body as TradeEvent)) throw Error("Invalid chat event");
    return { ...base, kind, body: body as TradeEvent };
  }
  if (
    kind !== "text" ||
    from === "system" ||
    typeof hidden !== "boolean" ||
    (hidden
      ? body !== null
      : typeof body !== "string" || !body || body.length > maxMessageLength) ||
    (clientId !== null &&
      (typeof clientId !== "string" || !uuid.test(clientId)))
  )
    throw Error("Invalid chat message");
  return {
    ...base,
    kind,
    body: body as string | null,
    hidden,
    clientId: clientId as string | null,
  };
}

export function parseThread(value: unknown): Thread {
  const { partner, friend, canSend, messages, hasMore } = object(value);
  if (
    !isFriend(friend) ||
    typeof canSend !== "boolean" ||
    typeof hasMore !== "boolean" ||
    !Array.isArray(messages) ||
    messages.length > 100
  )
    throw Error("Invalid chat thread");
  return {
    partner: parsePartner(partner),
    friend,
    canSend,
    messages: messages.map(parseMessage),
    hasMore,
  };
}

export function parseInbox(value: unknown): Inbox {
  const { unread, conversations } = object(value);
  if (
    !count(unread) ||
    !Array.isArray(conversations) ||
    conversations.length > 100
  )
    throw Error("Invalid chat inbox");
  return {
    unread: unread as number,
    conversations: conversations.map((entry) => {
      const { partner, friend, canSend, unread, last } = object(entry);
      if (!isFriend(friend) || typeof canSend !== "boolean" || !count(unread))
        throw Error("Invalid conversation");
      return {
        partner: parsePartner(partner),
        friend,
        canSend,
        unread: unread as number,
        last: last === null ? null : parseMessage(last),
      };
    }),
  };
}

export type FriendEntry = Partner & { since: string };
export type Friends = {
  friends: FriendEntry[];
  incoming: FriendEntry[];
  outgoing: FriendEntry[];
};
/** How I and a collector relate: outgoing = I follow, incoming = they follow me. */
export function followState(lists: Friends, id: string): FriendState {
  for (const state of ["friends", "outgoing", "incoming"] as const)
    if (lists[state].some((f) => f.id === id)) return state;
  return "none";
}
export function parseFriends(value: unknown): Friends {
  const data = object(value);
  const list = (key: string) => {
    const items = data[key];
    if (!Array.isArray(items) || items.length > 500)
      throw Error("Invalid friends");
    return items.map((item) => {
      const since = object(item).since;
      if (typeof since !== "string" || Number.isNaN(Date.parse(since)))
        throw Error("Invalid friends");
      return { ...parsePartner(item), since };
    });
  };
  return {
    friends: list("friends"),
    incoming: list("incoming"),
    outgoing: list("outgoing"),
  };
}
