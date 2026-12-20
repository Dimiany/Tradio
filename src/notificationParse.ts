// Runtime validation of notification responses. Pure, so unit tests can import it.
import {
  count,
  parsePartner,
  type Partner,
  type TradeEvent,
} from "./chatParse";

const tradeEvents: readonly string[] = [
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
] satisfies TradeEvent[];
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export type NotificationEvent =
  TradeEvent | "friend_request" | "friend_accepted";
export type Notification = {
  id: number;
  event: NotificationEvent;
  tradeId: string | null;
  edition: string | null;
  createdAt: string;
  read: boolean;
  /** Null once the other collector deleted their account or lost their alias. */
  partner: Partner | null;
};
export type Notifications = {
  unread: number;
  hasMore: boolean;
  items: Notification[];
};

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid notifications response");
  return value as Record<string, unknown>;
}

export function parseNotification(value: unknown): Notification {
  const { id, event, tradeId, edition, createdAt, read, partner } =
    object(value);
  const friend = event === "friend_request" || event === "friend_accepted";
  if (
    !count(id) ||
    typeof event !== "string" ||
    (!friend && !tradeEvents.includes(event)) ||
    (friend
      ? tradeId !== null || edition !== null
      : typeof tradeId !== "string" ||
        !uuid.test(tradeId) ||
        typeof edition !== "string") ||
    typeof createdAt !== "string" ||
    Number.isNaN(Date.parse(createdAt)) ||
    typeof read !== "boolean"
  )
    throw Error("Invalid notification");
  return {
    id: id as number,
    event: event as NotificationEvent,
    tradeId: tradeId as string | null,
    edition: edition as string | null,
    createdAt,
    read,
    partner: partner === null ? null : parsePartner(partner),
  };
}

export function parseNotifications(value: unknown): Notifications {
  const { unread, hasMore, items } = object(value);
  if (!count(unread) || typeof hasMore !== "boolean" || !Array.isArray(items))
    throw Error("Invalid notifications response");
  return {
    unread: unread as number,
    hasMore,
    items: items.map(parseNotification),
  };
}

/** Where tapping a notification leads: a trade's detail or the friend requests. */
export function notificationTarget(n: Notification): {
  tab: "trades" | "chat";
  param: string;
} {
  if (n.event === "friend_request") return { tab: "chat", param: "requests" };
  if (n.event === "friend_accepted")
    return n.partner
      ? { tab: "chat", param: n.partner.id }
      : { tab: "chat", param: "requests" };
  return { tab: "trades", param: "detail:" + n.tradeId };
}

export { parsePushPayload } from "../supabase/functions/push-deliveries/payload";

export function parsePushResult(value: unknown) {
  if (value !== null && value !== "") throw Error("Invalid push response");
}
