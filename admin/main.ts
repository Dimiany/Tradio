import { copy, type Label } from "./copy.js";
import {
  activity,
  events,
  totals,
  login,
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
      return box;
    }),
  );
}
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
      Math.max(1, ...rows.flatMap((row) => activity.map((k) => row[k]))) / 4,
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
  for (const key of [...activity].reverse()) {
    let last = -2,
      d = "";
    for (const row of rows) {
      const i = (Date.parse(row.day) - Date.parse(from)) / 86400000,
        y = 188 - (row[key] / max) * 176;
      d += (i === last + 1 ? "L" : "M") + x(i) + " " + y;
      if (days <= 30 || i !== last + 1 || row === rows.at(-1))
        draw("circle", { class: key, cx: x(i), cy: y, r: 3 });
      last = i;
    }
    draw("path", { class: key, d });
  }
  box.append(svg);
}
function display(data: Snapshot) {
  const { counts, rows, from, to, days } = data;
  cards(
    "#counts",
    totals,
    totals.map((k) => number(counts[k])),
  );
  cards(
    "#events",
    events,
    events.map((k) =>
      rows.length ? number(rows.reduce((n, r) => n + r[k], 0)) : "—",
    ),
  );
  const latest = rows.at(-1);
  el("#coverage").textContent =
    `${from} – ${to} UTC · ${rows.length}/${days} ${label("available")}` +
    (latest ? " · " + label("latest") + " " + latest.day : "");
  el("#legend").replaceChildren(
    ...activity.map((k) => {
      const item = node("span", label(k) + " (" + k.toUpperCase() + ") ");
      item.className = k;
      item.append(node("b", latest ? number(latest[k]) : "—"));
      return item;
    }),
  );
  chart(data);
  const keys = ["day", ...activity, ...events] as const;
  const header = node("tr", "");
  header.append(...keys.map((k) => node("th", label(k))));
  el("thead").replaceChildren(header);
  el("tbody").replaceChildren(
    ...[...rows].reverse().map((r) => {
      const tr = node("tr", "");
      tr.append(
        ...keys.map((k) => node("td", k === "day" ? r.day : number(r[k]))),
      );
      return tr;
    }),
  );
}
function render() {
  document.documentElement.lang = lang;
  document.title = "Tradio · " + label(session ? "overview" : "signin");
  el("#language").textContent = lang === "el" ? "English" : "Ελληνικά";
  document
    .querySelectorAll<HTMLElement>("[data-label]")
    .forEach((n) => (n.textContent = label(n.dataset.label as Label)));
  range.setAttribute("aria-label", label("range"));
  for (const option of Array.from(range.options))
    option.textContent = option.value + " " + label("days");
  el("#notice").textContent = notice ? label(notice) : "";
  form.hidden = !!session;
  out.hidden = !session;
  article.hidden = !snapshot;
  el<HTMLButtonElement>("#submit").disabled = notice === "loading";
  if (snapshot) display(snapshot);
}
let generation = 0;
function clearView(message?: Label) {
  generation++;
  clearTimeout(timer);
  session = undefined;
  snapshot = undefined;
  notice = message;
  form.reset();
  for (const selector of [
    "#counts",
    "#coverage",
    "#legend",
    "#chart",
    "#events",
    "tbody",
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
async function refresh(credentials?: { email: string; password: string }) {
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
    notice = undefined;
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
range.onchange = el("#refresh").onclick = () => void refresh();
window.addEventListener("pagehide", () => clearView());
window.addEventListener("pageshow", (event) => {
  if (event.persisted) resume();
});
window.addEventListener("resize", () => {
  if (snapshot) chart(snapshot);
});
resume();
