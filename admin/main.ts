import { copy, type Label } from "./copy.js";
import {
  activity,
  events,
  login,
  collectorDetails,
  type CollectorDetails,
  findCollectors,
  type Collector,
  type Report,
  type Outcome,
  outcomes,
  resolveReport,
  logout,
  load,
  restoreSession,
  rememberSession,
  forgetSession,
  type Snapshot,
  type Session,
} from "./api.js";
const el = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const range = el<HTMLSelectElement>("#range"),
  metric = el<HTMLSelectElement>("#metric"),
  form = el<HTMLFormElement>("form"),
  out = el("#out"),
  article = el("article");
let lang: "en" | "el" = navigator.language.startsWith("el") ? "el" : "en";
let session: Session | undefined,
  snapshot: Snapshot | undefined,
  notice: Label | undefined,
  timer: number | undefined;
const label = (key: Label) => copy[lang][key];
const number = (n: number) => n.toLocaleString(lang);
function node(tag: string, text: string) {
  const item = document.createElement(tag);
  item.textContent = text;
  return item;
}
function cards(selector: string, keys: readonly Label[], values: string[]) {
  el(selector).replaceChildren(
    ...keys.map((key, i) => {
      const box = document.createElement("div");
      box.append(node("dt", label(key)), node("dd", values[i]!));
      const hint = ("hint_" + key) as Label;
      if (hint in copy.en) {
        const line = node("dd", label(hint));
        line.className = "hint";
        box.append(line);
      }
      return box;
    }),
  );
}
const series = () => {
  const event = events.find((k) => k === metric.value);
  return event ? [event] : activity;
};
function chart(data: Snapshot) {
  const { rows, from, days } = data;
  const box = el("#chart");
  box.replaceChildren();
  if (!rows.length) {
    box.textContent = label("missing");
    return;
  }
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const width = Math.max(280, box.clientWidth);
  svg.setAttribute("viewBox", `0 0 ${width} 220`);
  svg.setAttribute("aria-hidden", "true");
  function draw(tag: string, attrs: Record<string, string | number>) {
    const shape = document.createElementNS(svg.namespaceURI, tag);
    for (const [k, v] of Object.entries(attrs))
      shape.setAttribute(k, String(v));
    svg.append(shape);
    return shape;
  }
  const max =
    4 *
    Math.ceil(
      Math.max(1, ...rows.flatMap((row) => series().map((k) => row[k]))) / 4,
    );
  const x = (i: number) => 54 + (i * (width - 66)) / (days - 1);
  for (let i = 0; i <= 4; i++) {
    const y = 12 + i * 44;
    draw("line", { x1: 54, x2: width - 12, y1: y, y2: y });
    draw("text", { x: 0, y: y + 4 }).textContent = Intl.NumberFormat(lang, {
      notation: "compact",
    }).format((max * (4 - i)) / 4);
  }
  for (const i of [0, Math.floor(days / 2), days - 1]) {
    draw("text", {
      x: x(i),
      y: 214,
      "text-anchor": i === 0 ? "start" : i === days - 1 ? "end" : "middle",
    }).textContent = new Date(
      Date.parse(from) + i * 86400000,
    ).toLocaleDateString(lang, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  }
  for (const key of [...series()].reverse()) {
    const color = key === "wau" || key === "mau" ? key : "dau";
    let last = -2,
      d = "";
    for (const row of rows) {
      const i = (Date.parse(row.day) - Date.parse(from)) / 86400000,
        y = 188 - (row[key] / max) * 176;
      d += (i === last + 1 ? "L" : "M") + x(i) + " " + y;
      if (days <= 30 || i !== last + 1 || row === rows.at(-1))
        draw("circle", { class: color, cx: x(i), cy: y, r: 3 });
      last = i;
    }
    draw("path", { class: color, d });
  }
  box.append(svg);
}
function display(data: Snapshot) {
  const { counts, rows, from, to, days } = data;
  const { stock } = data;
  const live = { ...counts, ...stock, copies: stock.kept + stock.duplicates };
  function show(selector: string, keys: readonly (keyof typeof live)[]) {
    cards(
      selector,
      keys,
      keys.map((k) => number(live[k])),
    );
  }
  show("#counts", ["active_today", "collectors", "holders", "spare_holders"]);
  show("#trades", ["open_trades", "completed_trades", "open_reports"]);
  showReports();
  show("#stock", [
    "copies",
    "singles",
    "kept",
    "duplicates",
    "reserved_copies",
    "available",
  ]);
  show("#other", ["live_albums", "inventory_rows"]);
  cards(
    "#events",
    events,
    events.map((k) =>
      rows.length ? number(rows.reduce((n, r) => n + r[k], 0)) : "—",
    ),
  );
  const latest = rows.at(-1);
  el("#coverage").textContent =
    `${from} – ${to} UTC · ${rows.length}/${days} ${label("coverage")}` +
    (latest ? " · " + label("latest") + " " + latest.day : "");
  el("#legend").replaceChildren(
    ...series().map((k) => {
      const item = node(
        "span",
        label(k) +
          (metric.value === "active" ? " (" + k.toUpperCase() + ") " : " "),
      );
      item.className = k === "wau" || k === "mau" ? k : "dau";
      item.append(node("b", latest ? number(latest[k]) : "—"));
      return item;
    }),
  );
  chart(data);
  const keys = ["day", ...activity, ...events] as const;
  const header = node("tr", "");
  header.append(...keys.map((k) => node("th", label(k))));
  el("#daily thead").replaceChildren(header);
  el("#daily tbody").replaceChildren(
    ...[...rows].reverse().map((r) => {
      const tr = node("tr", "");
      tr.append(
        ...keys.map((k) => node("td", k === "day" ? r.day : number(r[k]))),
      );
      return tr;
    }),
  );
}
// Every decision asks once more in place, because most cannot be undone.
let asking: { id: string; outcome: Outcome } | undefined,
  resolving = false;
function button(text: string, action: () => void) {
  const item = document.createElement("button");
  item.type = "button";
  item.textContent = text;
  item.disabled = resolving;
  item.onclick = action;
  return item;
}
function ask(id: string, outcome?: Outcome) {
  asking = outcome && { id, outcome };
  showReports();
  // Rebuilding the list drops focus, so put it back on the same report.
  document
    .getElementById("report-" + id)
    ?.querySelector("button")
    ?.focus();
}
function reportItem(report: Report) {
  const item = document.createElement("li");
  item.id = "report-" + report.id;
  const title = node("h3", label(report.kind) + " · " + label(report.reason));
  title.id = "title-" + report.id;
  const facts = [
    new Date(report.created).toLocaleString(lang, {
      dateStyle: "medium",
      timeStyle: "short",
      hour12: false,
    }),
    label("from") + ": " + (report.reporter ?? "—"),
    label("against") + ": " + (report.reported ?? "—"),
  ];
  if (report.state)
    facts.push(
      label("tradeState") +
        ": " +
        label(report.state === "expired" ? "expired_trade" : report.state),
    );
  item.append(title, node("p", facts.join(" · ")));
  if (report.body !== null) item.append(node("blockquote", report.body));
  const actions = document.createElement("div");
  actions.className = "row";
  actions.setAttribute("role", "group");
  actions.setAttribute("aria-labelledby", title.id);
  if (asking?.id === report.id) {
    const { outcome } = asking;
    item.append(node("strong", label(`ask_${outcome}`)));
    actions.append(
      button(label("confirm"), () => void decide(report, outcome)),
      button(label("back"), () => ask(report.id)),
    );
  } else
    actions.append(
      ...outcomes(report).map((outcome) =>
        button(label(`do_${outcome}`), () => ask(report.id, outcome)),
      ),
    );
  item.append(actions);
  return item;
}
function showReports() {
  const reports = snapshot?.reports ?? [];
  el("#reports ul").replaceChildren(...reports.map(reportItem));
  el("#reportNote").textContent = !reports.length
    ? label("noReports")
    : reports.length === 50
      ? label("reportCap")
      : "";
}
async function decide(report: Report, outcome: Outcome) {
  if (!session || resolving) return;
  const request = generation;
  resolving = true;
  showReports();
  let result: Label = "resolved";
  try {
    await resolveReport(session, report, outcome);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (request !== generation) return;
    if (code !== "stale")
      return clear(code === "denied" || code === "expired" ? code : "failed");
    result = "stale";
  } finally {
    resolving = false;
    asking = undefined;
  }
  if (request === generation) await refresh(undefined, result);
}
const directory = el<HTMLDetailsElement>("#directory");
const filters = el<HTMLFormElement>("#filters");
const query = el<HTMLInputElement>("#query");
const windowFilter = el<HTMLSelectElement>("#window");
const prev = el<HTMLButtonElement>("#prev"),
  next = el<HTMLButtonElement>("#next");
let people: Collector[] = [],
  cursors: string[] = [],
  directoryRequest = 0;
// The one collector whose details are open.
let opened:
  | { username: string; details?: CollectorDetails; failed?: boolean }
  | undefined;
let state: Label | undefined,
  applied = "",
  daysFilter = 0;
function resetDirectory() {
  directoryRequest++;
  directory.open = false;
  opened = undefined;
  people = [];
  cursors = [];
  applied = "";
  daysFilter = 0;
  state = undefined;
  filters.reset();
  el("#directory tbody").replaceChildren();
  el("#result").textContent = "";
}
async function toggleDetails(username: string) {
  if (!session) return;
  if (opened?.username === username) {
    opened = undefined;
    return showDirectory();
  }
  const asked: typeof opened = { username };
  opened = asked;
  showDirectory();
  try {
    asked.details = await collectorDetails(session, username);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (opened === asked && (code === "denied" || code === "expired"))
      return clear(code);
    asked.failed = true;
  }
  if (opened === asked) showDirectory();
}
function detailsRow({ details: d, failed }: NonNullable<typeof opened>) {
  const row = node("tr", "");
  const cell = node("td", "") as HTMLTableCellElement;
  row.className = "details";
  cell.colSpan = 6;
  row.append(cell);
  if (!d) {
    cell.append(node("p", label(failed ? "detailsFailed" : "loading")));
    return row;
  }
  const group = (
    title: Label,
    hint: Label,
    facts: readonly (readonly [string, string])[],
  ) => {
    const list = node("dl", "");
    for (const [name, value] of facts) {
      const item = node("div", "");
      item.append(node("dt", name), node("dd", value));
      list.append(item);
    }
    const note = node("p", label(hint));
    note.className = "hint";
    cell.append(node("h3", label(title)), note, list);
  };
  group("account", "accountHint", [
    [label("email"), d.email ?? "—"],
    [label("emailState"), label(d.confirmed ? "confirmed" : "unconfirmed")],
  ]);
  group("trades", "tradesHint", [
    [label("openTrades"), number(d.openTrades)],
    [label("completedTrades"), number(d.completedTrades)],
  ]);
  const note = node("p", label(d.albums.length ? "albumsHint" : "noStock"));
  note.className = "hint";
  cell.append(node("h3", label("albums")), note);
  for (const a of d.albums) {
    const list = node("dl", "");
    const fact = (key: Label, value: string) => {
      const item = node("div", "");
      item.append(node("dt", label(key)), node("dd", value));
      list.append(item);
    };
    fact("listKind", label(a.full ? "fullAlbum" : "duplicatesOnly"));
    if (a.full) {
      fact("stickers", `${number(a.stickers)} / ${number(a.total)}`);
      fact("singles", number(a.singles));
    }
    fact("duplicates", number(a.duplicates));
    fact("available", number(a.available));
    cell.append(node("h4", a[lang]), list);
  }
  return row;
}
function showDirectory() {
  const columns = [
    "username",
    "joined",
    "last_active",
    "singles",
    "duplicates",
    "available",
  ] as const;
  const header = node("tr", "");
  header.append(...columns.map((k) => node("th", label(k))));
  el("#directory thead").replaceChildren(header);
  const body = el("#directory tbody");
  body.replaceChildren(
    ...people.slice(0, 20).flatMap((person) => {
      const row = node("tr", "");
      const open = opened?.username === person.username ? opened : undefined;
      row.append(
        ...columns.map((k) => {
          const value = person[k];
          const cell = node(
            "td",
            typeof value === "number" ? number(value) : (value ?? "—"),
          );
          cell.dataset.column = label(k);
          if (k === "username") {
            const button = node("button", person.username) as HTMLButtonElement;
            button.type = "button";
            button.setAttribute("aria-expanded", String(!!open));
            button.onclick = () => {
              void toggleDetails(person.username);
              // Drawing the table again replaced the button in focus.
              body
                .querySelector<HTMLElement>(
                  `[data-username="${CSS.escape(person.username)}"]`,
                )
                ?.focus();
            };
            button.dataset.username = person.username;
            cell.replaceChildren(button);
          }
          return cell;
        }),
      );
      return open ? [row, detailsRow(open)] : [row];
    }),
  );
  el("#result").textContent = state
    ? label(state)
    : label("page") + " " + number(cursors.length + 1);
  const changed = query.value.trim() !== applied;
  prev.disabled =
    changed || (!!state && state !== "noResults") || !cursors.length;
  next.disabled = changed || people.length <= 20;
}
async function searchDirectory(path: string[]) {
  if (!session || !snapshot || !directory.open) return;
  const id = ++directoryRequest;
  cursors = path;
  people = [];
  opened = undefined;
  state = Array.from(applied).length > 30 ? "tooLong" : "loading";
  showDirectory();
  if (state === "tooLong") return;
  try {
    const rows = await findCollectors(
      session,
      applied,
      path.at(-1) ?? null,
      daysFilter,
    );
    if (id !== directoryRequest || !directory.open) return;
    people = rows;
    state = rows.length ? undefined : "noResults";
    showDirectory();
    el("#directory .scroll").scrollTo(0, 0);
  } catch (error) {
    if (id !== directoryRequest) return;
    const code = error instanceof Error ? error.message : "";
    clear(code === "denied" || code === "expired" ? code : "failed");
  }
}
function applyFilters() {
  applied = query.value.trim();
  daysFilter = Number(windowFilter.value);
  void searchDirectory([]);
}
directory.ontoggle = () => {
  if (directory.open) applyFilters();
  else resetDirectory();
};
filters.onsubmit = (e) => {
  e.preventDefault();
  applyFilters();
};
windowFilter.onchange = applyFilters;
query.oninput = () => {
  showDirectory();
};
prev.onclick = () => void searchDirectory(cursors.slice(0, -1));
next.onclick = () => {
  if (people.length > 20)
    void searchDirectory([...cursors, people[19]!.username]);
};
function render() {
  document.documentElement.lang = lang;
  document.title = "Tradio · " + label(session ? "overview" : "signin");
  el("#language").textContent = lang === "el" ? "English" : "Ελληνικά";
  document
    .querySelectorAll<HTMLElement>("[data-label]")
    .forEach((n) => (n.textContent = label(n.dataset.label as Label)));
  metric.setAttribute("aria-label", label("metric"));
  const selected = metric.value || "active";
  metric.replaceChildren(
    ...(["active", ...events] as const).map(
      (key) => new Option(label(key), key, false, key === selected),
    ),
  );
  range.setAttribute("aria-label", label("range"));
  for (const option of Array.from(range.options))
    option.textContent = option.value + " " + label("days");
  el("#notice").textContent = notice ? label(notice) : "";
  form.hidden = !!session;
  out.hidden = !session;
  article.hidden = !snapshot;
  el<HTMLButtonElement>("#submit").disabled = notice === "loading";
  if (snapshot) display(snapshot);
  if (directory.open) showDirectory();
}
let generation = 0;
function clearView(message?: Label) {
  generation++;
  resetDirectory();
  asking = undefined;
  clearTimeout(timer);
  session = undefined;
  snapshot = undefined;
  notice = message;
  form.reset();
  for (const selector of [
    "#counts",
    "#stock",
    "#reports ul",
    "#reportNote",
    "#other",
    "#coverage",
    "#legend",
    "#chart",
    "#events",
    "#daily tbody",
  ])
    el(selector).replaceChildren();
  render();
}
function clear(message?: Label) {
  forgetSession();
  if (session) logout(session);
  clearView(message);
}
function startSession(active: Session) {
  session = active;
  timer = window.setTimeout(
    () => clear("expired"),
    active.expiresAt - Date.now(),
  );
}
function resume() {
  const active = restoreSession();
  if (!active) return render();
  startSession(active);
  void refresh();
}
async function refresh(
  credentials?: { email: string; password: string },
  done?: Label,
) {
  resetDirectory();
  const request = ++generation;
  notice = "loading";
  snapshot = undefined;
  render();
  try {
    if (credentials) {
      const signed = await login(credentials.email, credentials.password);
      if (request !== generation) return logout(signed);
      rememberSession(signed);
      startSession(signed);
    }
    if (!session) return;
    const data = await load(session, Number(range.value));
    if (request !== generation) return;
    snapshot = data;
    notice = done;
    render();
  } catch (error) {
    if (request !== generation) return;
    const code = error instanceof Error ? error.message : "";
    clear(
      code === "invalid" || code === "denied" || code === "expired"
        ? code
        : "failed",
    );
  }
}
form.onsubmit = (e) => {
  e.preventDefault();
  const password = el<HTMLInputElement>("#password");
  void refresh({
    email: el<HTMLInputElement>("#email").value.trim(),
    password: password.value,
  });
  password.value = "";
};
el("#language").onclick = () => {
  lang = lang === "el" ? "en" : "el";
  render();
};
out.onclick = () => clear();
metric.onchange = () => {
  if (snapshot) display(snapshot);
};
range.onchange = el("#refresh").onclick = () => void refresh();
window.addEventListener("pagehide", () => clearView());
window.addEventListener("pageshow", (event) => {
  if (event.persisted) resume();
});
window.addEventListener("resize", () => {
  if (snapshot) chart(snapshot);
});
resume();
