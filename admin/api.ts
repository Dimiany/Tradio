const url = document.documentElement.dataset.url!;
const apikey = document.documentElement.dataset.key!;
export type Session = { owner: string; token: string; expiresAt: number };
const maxSessionMs = 3_600_000;
const sessionKey = "tradio.admin.session:" + url;
export const totals = [
  "collectors",
  "live_albums",
  "inventory_rows",
  "open_trades",
  "completed_trades",
  "open_reports",
] as const;
export const stockKeys = [
  "active_today",
  "holders",
  "spare_holders",
  "singles",
  "kept",
  "duplicates",
  "reserved_copies",
  "available",
] as const;
export const activity = ["dau", "wau", "mau"] as const;
export const events = [
  "registrations",
  "trades_proposed",
  "trades_accepted",
  "trades_completed",
  "messages_sent",
] as const;
/** The outcomes that the server accepts for a report, safest first. */
export type Outcome = "dismissed" | "hidden" | "completed" | "cancelled";
const reasons = {
  trade: ["no_show", "wrong_stickers", "damaged", "behaviour", "other"],
  message: ["spam", "abuse", "scam", "other"],
} as const;
const states = [
  "proposed",
  "accepted",
  "completed",
  "cancelled",
  "rejected",
  "withdrawn",
  "expired",
] as const;
export type Report = {
  id: string;
  kind: keyof typeof reasons;
  reason: (typeof reasons)[keyof typeof reasons][number];
  created: string;
  reporter: string | null;
  reported: string | null;
  body: string | null;
  state: (typeof states)[number] | null;
};
type Counts<K extends string> = Record<K, number>;
export type Day = Counts<
  (typeof events)[number] | (typeof activity)[number]
> & { day: string };
export type Snapshot = {
  counts: Counts<(typeof totals)[number]>;
  stock: Counts<(typeof stockKeys)[number]>;
  rows: Day[];
  reports: Report[];
  from: string;
  to: string;
  days: number;
};
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;
export function restoreSession(): Session | undefined {
  try {
    const stored = sessionStorage.getItem(sessionKey);
    if (stored === null) return;
    const data: unknown = JSON.parse(stored);
    const now = Date.now();
    if (
      record(data) &&
      typeof data.owner === "string" &&
      data.owner.length > 0 &&
      typeof data.token === "string" &&
      data.token.length > 0 &&
      typeof data.expiresAt === "number" &&
      data.expiresAt > now &&
      data.expiresAt <= now + maxSessionMs
    )
      return {
        owner: data.owner,
        token: data.token,
        expiresAt: data.expiresAt,
      };
  } catch {
    // A blocked or malformed store cannot restore a session.
  }
  forgetSession();
}
export function rememberSession(session: Session) {
  try {
    sessionStorage.setItem(sessionKey, JSON.stringify(session));
  } catch {
    // The current page can still use its in-memory session.
  }
}
export function forgetSession() {
  try {
    sessionStorage.removeItem(sessionKey);
  } catch {
    // Storage can be disabled by the browser.
  }
}
function counts<K extends string>(
  v: unknown,
  keys: readonly K[],
): v is Counts<K> {
  return (
    record(v) &&
    keys.every(
      (k) =>
        typeof v[k] === "number" && Number.isSafeInteger(v[k]) && v[k] >= 0,
    )
  );
}
async function post(
  path: string,
  body: object,
  token?: string,
): Promise<unknown> {
  const response = await fetch(url + path, {
    method: "POST",
    headers: {
      apikey,
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 204) return;
  const data: unknown = await response.json();
  if (!response.ok)
    throw Error(
      record(data) && data.code === "42501"
        ? "denied"
        : !token && response.status === 400
          ? "invalid"
          : token && response.status === 401
            ? "expired"
            : record(data) && (data.code === "PT404" || data.code === "PT409")
              ? "stale"
              : "failed",
    );
  return data;
}
export async function login(email: string, password: string): Promise<Session> {
  const data = await post("/auth/v1/token?grant_type=password", {
    email,
    password,
  });
  if (
    !record(data) ||
    !record(data.user) ||
    typeof data.user.id !== "string" ||
    typeof data.access_token !== "string" ||
    typeof data.expires_in !== "number" ||
    data.expires_in <= 0
  )
    throw Error();
  return {
    owner: data.user.id,
    token: data.access_token,
    expiresAt: Date.now() + Math.min(data.expires_in * 1000, maxSessionMs),
  };
}
export function logout(session: Session) {
  void post("/auth/v1/logout?scope=local", {}, session.token).catch(() => {});
}
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
export async function load(session: Session, days: number): Promise<Snapshot> {
  const now = Date.now(),
    from = iso(now - days * 86400000),
    to = iso(now - 86400000);
  const args = { p_owner: session.owner };
  const [summary, inventory, history, open] = await Promise.all([
    post("/rest/v1/rpc/admin_totals", args, session.token),
    post("/rest/v1/rpc/admin_stock", args, session.token),
    post(
      "/rest/v1/rpc/admin_metrics",
      { ...args, p_from: from, p_to: to },
      session.token,
    ),
    post("/rest/v1/rpc/admin_reports", args, session.token),
  ]);
  if (
    !Array.isArray(summary) ||
    summary.length !== 1 ||
    !counts(summary[0], totals) ||
    !Array.isArray(inventory) ||
    inventory.length !== 1 ||
    !counts(inventory[0], stockKeys) ||
    inventory[0].singles > inventory[0].kept ||
    inventory[0].spare_holders > inventory[0].holders ||
    inventory[0].reserved_copies + inventory[0].available !==
      inventory[0].duplicates ||
    !Number.isSafeInteger(inventory[0].kept + inventory[0].duplicates) ||
    !Array.isArray(history) ||
    history.length > days ||
    !Array.isArray(open) ||
    open.length > 50
  )
    throw Error();
  let previous = "";
  const rows = history.map((row: unknown): Day => {
    if (
      !record(row) ||
      typeof row.day !== "string" ||
      !/^\d{4}-\d\d-\d\d$/.test(row.day) ||
      iso(Date.parse(row.day)) !== row.day ||
      row.day < from ||
      row.day > to ||
      row.day <= previous
    )
      throw Error();
    const day = row.day;
    if (!counts(row, [...activity, ...events])) throw Error();
    previous = day;
    return { ...row, day };
  });
  return {
    counts: summary[0],
    stock: inventory[0],
    rows,
    reports: open.map(parseReport),
    from,
    to,
    days,
  };
}

const text = (v: unknown): v is string | null =>
  v === null || typeof v === "string";
function parseReport(r: unknown): Report {
  if (
    !record(r) ||
    typeof r.id !== "string" ||
    (r.kind !== "trade" && r.kind !== "message") ||
    typeof r.created_at !== "string" ||
    Number.isNaN(Date.parse(r.created_at)) ||
    !text(r.reporter) ||
    !text(r.reported) ||
    !text(r.body)
  )
    throw Error();
  const { id, kind, created_at: created, reporter, reported, body } = r;
  const reason = reasons[kind].find((k) => k === r.reason);
  const state = states.find((k) => k === r.trade_state) ?? null;
  if (!reason || (kind === "trade") !== !!state) throw Error();
  return { id, kind, reason, created, reporter, reported, body, state };
}
export function outcomes({ kind, state }: Report): Outcome[] {
  if (kind === "message") return ["dismissed", "hidden"];
  return state === "accepted"
    ? ["dismissed", "completed", "cancelled"]
    : ["dismissed"];
}
export async function resolveReport(
  session: Session,
  { kind, id }: Report,
  outcome: Outcome,
) {
  await post(
    "/rest/v1/rpc/admin_resolve_report",
    { p_owner: session.owner, p_kind: kind, p_report: id, p_outcome: outcome },
    session.token,
  );
}

export type Collector = {
  username: string;
  joined: string;
  last_active: string | null;
  singles: number;
  duplicates: number;
  available: number;
};
const albumKeys = [
  "stickers",
  "total",
  "singles",
  "duplicates",
  "available",
] as const;
export type CollectorDetails = {
  email: string | null;
  confirmed: boolean;
  openTrades: number;
  completedTrades: number;
  albums: ({ en: string; el: string; full: boolean } & Record<
    (typeof albumKeys)[number],
    number
  >)[];
};
/** One collector, asked for by name. Nothing is kept outside the open view. */
export async function collectorDetails(
  session: Session,
  username: string,
): Promise<CollectorDetails> {
  const r = await post(
    "/rest/v1/rpc/admin_collector",
    { p_owner: session.owner, p_username: username },
    session.token,
  );
  if (!record(r)) throw Error();
  const { email, confirmed, albums } = r;
  if (
    !(email === null || typeof email === "string") ||
    typeof confirmed !== "boolean" ||
    !Array.isArray(albums) ||
    !counts(r, ["openTrades", "completedTrades"] as const)
  )
    throw Error();
  const { openTrades, completedTrades } = r;
  return {
    email,
    confirmed,
    openTrades,
    completedTrades,
    albums: albums.map((a: unknown) => {
      if (!record(a)) throw Error();
      const { album, mode } = a;
      // An album outside the catalogue keeps its id as a name.
      const en = a.en ?? album,
        el = a.el ?? album;
      if (
        typeof en !== "string" ||
        typeof el !== "string" ||
        (mode !== "full" && mode !== "duplicates") ||
        !counts(a, albumKeys)
      )
        throw Error();
      const { stickers, total, singles, duplicates, available } = a;
      return {
        ...{ en, el, full: mode === "full" },
        ...{ stickers, total, singles, duplicates, available },
      };
    }),
  };
}
function nullableDate(value: unknown): value is string | null {
  return (
    value === null ||
    (typeof value === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(value) &&
      iso(Date.parse(value)) === value)
  );
}
export async function findCollectors(
  session: Session,
  search: string,
  after: string | null,
  days: number,
): Promise<Collector[]> {
  const result = await post(
    "/rest/v1/rpc/admin_collectors",
    { p_owner: session.owner, p_search: search, p_after: after, p_days: days },
    session.token,
  );
  if (!Array.isArray(result) || result.length > 21) throw Error();
  return result.map((r: unknown) => {
    if (
      !record(r) ||
      typeof r.username !== "string" ||
      !r.username.trim() ||
      Array.from(r.username).length > 30 ||
      !nullableDate(r.joined) ||
      r.joined === null ||
      !nullableDate(r.last_active)
    )
      throw Error();
    const { username, joined, last_active } = r;
    if (
      !counts(r, ["singles", "duplicates", "available"] as const) ||
      r.available > r.duplicates
    )
      throw Error();
    const { singles, duplicates, available } = r;
    return { username, joined, last_active, singles, duplicates, available };
  });
}
