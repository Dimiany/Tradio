// Builds the sticker catalogue from catalogue/*.json + catalogue/*.csv.
//   npx tsx scripts/catalogue.ts                 writes src/catalogue.generated.ts
//   npx tsx scripts/catalogue.ts --check         fails if that file is out of date
//   npx tsx scripts/catalogue.ts --sql <name> <album>...
//                                                writes supabase/migrations/<name>.sql
// The client and the database must know the same codes: tests compare both.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export const kinds = [
  "intro",
  "badge",
  "team",
  "coach",
  "player",
  "special",
  "legend",
  "stadium",
  "history",
  "other",
] as const;
export const statuses = ["live", "coming-soon", "demo"] as const;
export type Kind = (typeof kinds)[number];
export type Status = (typeof statuses)[number];
type Text = { en: string; el: string };
export interface SourceSticker {
  code: string;
  name: string;
  section: string;
  kind: Kind;
  team: string;
}
export interface SourceAlbum {
  id: string;
  title: Text;
  season: string;
  publisher: string | null;
  sport: string;
  status: Status;
  sections: { key: string; title: Text }[];
  stickers: SourceSticker[];
}

const header = "code,name,section,kind,team";

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  const src = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') ((field += '"'), i++);
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === ",") (row.push(field), (field = ""));
    else if (c === "\n")
      (row.push(field), rows.push(row), (row = []), (field = ""));
    else field += c;
  }
  if (quoted) throw Error("Unterminated quote");
  if (field !== "" || row.length) (row.push(field), rows.push(row));
  return rows;
}

const isText = (v: unknown): v is Text =>
  !!v &&
  typeof v === "object" &&
  typeof (v as Text).en === "string" &&
  typeof (v as Text).el === "string" &&
  !!(v as Text).en.trim() &&
  !!(v as Text).el.trim();

export function loadAlbum(dir: string, id: string): SourceAlbum {
  const fail = (msg: string): never => {
    throw Error(`${id}: ${msg}`);
  };
  const meta = JSON.parse(readFileSync(join(dir, id + ".json"), "utf8"));
  if (meta.id !== id || !/^[a-z0-9-]{1,40}$/.test(id)) fail("bad id");
  if (!isText(meta.title)) fail("title needs en and el");
  if (typeof meta.season !== "string" || !meta.season) fail("season");
  if (meta.publisher !== null && typeof meta.publisher !== "string")
    fail("publisher");
  if (typeof meta.sport !== "string" || !meta.sport) fail("sport");
  if (!statuses.includes(meta.status)) fail("status");
  if (!Array.isArray(meta.sections)) fail("sections");
  const sections = meta.sections as SourceAlbum["sections"];
  const keys = new Set<string>();
  for (const s of sections) {
    if (!/^[a-z0-9-]{1,60}$/i.test(s?.key ?? "") || keys.has(s.key))
      fail("bad section key " + s?.key);
    if (!isText(s.title)) fail("section title " + s.key);
    keys.add(s.key);
  }
  const p = meta.provenance;
  if (!p || !Array.isArray(p.sources) || typeof p.notes !== "string")
    fail("provenance needs sources and notes");
  if (meta.status === "live" && !p.sources.length)
    fail("a live album needs at least one source");
  for (const s of p.sources)
    if (
      typeof s?.title !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(s?.accessed)
    )
      fail("each source needs a title and an accessed date");

  const csv = join(dir, id + ".csv");
  const stickers: SourceSticker[] = [];
  if (existsSync(csv)) {
    const [head, ...rows] = parseCsv(readFileSync(csv, "utf8"));
    if (head?.join(",") !== header) fail("CSV header must be " + header);
    const codes = new Set<string>();
    const used = new Set<string>();
    rows.forEach((r, i) => {
      const at = `row ${i + 2}`;
      if (r.length !== 5) fail(at + ": 5 fields expected");
      const [code, name, section, kind, team] = r as [
        string,
        string,
        string,
        string,
        string,
      ];
      if (!code || code !== code.trim() || code.length > 20)
        fail(at + ": bad code");
      if (codes.has(code)) fail(at + ": duplicate code " + code);
      if (section && !keys.has(section))
        fail(at + ": unknown section " + section);
      if (!(kinds as readonly string[]).includes(kind))
        fail(at + ": unknown kind " + kind);
      if (name !== name.trim() || team !== team.trim())
        fail(at + ": stray spaces");
      codes.add(code);
      used.add(section);
      stickers.push({ code, name, section, kind: kind as Kind, team });
    });
    // Sections must be contiguous so the album reads page by page.
    let last = "";
    const seen = new Set<string>();
    for (const s of stickers) {
      if (s.section !== last && seen.has(s.section) && s.section)
        fail("section " + s.section + " is split");
      seen.add(s.section);
      last = s.section;
    }
    for (const k of keys) if (!used.has(k)) fail("unused section " + k);
  }
  if (meta.status === "coming-soon" ? stickers.length : !stickers.length)
    fail(
      meta.status === "coming-soon"
        ? "a coming-soon album has no stickers yet"
        : "no stickers",
    );
  return {
    id,
    title: meta.title,
    season: meta.season,
    publisher: meta.publisher,
    sport: meta.sport,
    status: meta.status,
    sections,
    stickers,
  };
}

export function loadCatalogue(dir = "catalogue"): SourceAlbum[] {
  const order: unknown = JSON.parse(
    readFileSync(join(dir, "index.json"), "utf8"),
  );
  if (!Array.isArray(order) || new Set(order).size !== order.length)
    throw Error("catalogue/index.json must list each album once");
  return order.map((id) => loadAlbum(dir, String(id)));
}

export function renderTs(albums: SourceAlbum[]): string {
  const out = [
    "// Generated by scripts/catalogue.ts from catalogue/. Do not edit.",
    'import type { AlbumSource } from "./catalogue";',
    "",
    "export const catalogueData: readonly AlbumSource[] = [",
  ];
  for (const a of albums) {
    if (a.status === "demo")
      out.push('  ...(process.env.EXPO_PUBLIC_GUEST_MODE === "1" ? [');
    const { stickers, ...rest } = a;
    out.push("  {");
    for (const [k, v] of Object.entries(rest))
      out.push(`    ${k}: ${JSON.stringify(v)},`);
    out.push("    stickers: [");
    for (const s of stickers)
      out.push(
        "      " +
          JSON.stringify([s.code, s.name, s.section, s.kind, s.team]) +
          ",",
      );
    out.push("    ],", "  },");
    if (a.status === "demo") out.push("  ] satisfies AlbumSource[] : []),");
  }
  out.push("];", "");
  return out.join("\n");
}

const lit = (v: string | null) =>
  v === null ? "null" : "'" + v.replace(/'/g, "''") + "'";

// Upserts albums, sections and codes. A code that the database holds but the
// catalogue no longer lists stops the migration: removals need their own
// guarded migration because collectors may own, trade or await that code.
export function renderSql(albums: SourceAlbum[]): string {
  const out = [
    "-- Generated by scripts/catalogue.ts from catalogue/. Edit the catalogue, not this file.",
  ];
  for (const a of albums) {
    out.push(
      "",
      `-- ${a.id}: ${a.stickers.length} stickers`,
      "insert into private.albums(id,title_en,title_el,season,publisher,sport,status) values",
      `  (${[a.id, a.title.en, a.title.el, a.season, a.publisher, a.sport, a.status].map(lit).join(",")})`,
      "on conflict(id) do update set title_en=excluded.title_en,title_el=excluded.title_el,season=excluded.season,",
      "  publisher=excluded.publisher,sport=excluded.sport,status=excluded.status,updated_at=now();",
    );
    if (a.sections.length)
      out.push(
        "insert into private.album_sections(edition,key,position,title_en,title_el) values",
        a.sections
          .map(
            (s, i) =>
              `  (${lit(a.id)},${lit(s.key)},${i + 1},${lit(s.title.en)},${lit(s.title.el)})`,
          )
          .join(",\n"),
        "on conflict(edition,key) do update set position=excluded.position,title_en=excluded.title_en,title_el=excluded.title_el;",
      );
    if (!a.stickers.length) continue;
    out.push(
      "do $$ begin",
      `  if exists(select from private.sticker_codes where edition=${lit(a.id)} and code<>all(array[${a.stickers.map((s) => lit(s.code)).join(",")}]))`,
      `  then raise exception '${a.id}: the database holds codes the catalogue no longer lists'; end if;`,
      "end $$;",
      "insert into private.sticker_codes(edition,code,position,name,section,kind,team) values",
      a.stickers
        .map(
          (s, i) =>
            `  (${lit(a.id)},${lit(s.code)},${i + 1},${lit(s.name || null)},${lit(s.section || null)},${lit(s.kind)},${lit(s.team || null)})`,
        )
        .join(",\n"),
      "on conflict(edition,code) do update set position=excluded.position,name=excluded.name,",
      "  section=excluded.section,kind=excluded.kind,team=excluded.team;",
    );
  }
  return out.join("\n") + "\n";
}

const target = "src/catalogue.generated.ts";
if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/catalogue.ts")) {
  const args = process.argv.slice(2);
  const albums = loadCatalogue();
  if (args[0] === "--sql") {
    const [, name, ...ids] = args;
    if (!name || !/^\d{14}_[a-z0-9_]+$/.test(name) || !ids.length)
      throw Error("usage: --sql <timestamp_name> <album>...");
    const chosen = ids.map(
      (id) => albums.find((a) => a.id === id) ?? fail(`unknown album ${id}`),
    );
    if (chosen.some((a) => a.status === "demo"))
      fail("Demo albums are test fixtures only");
    const file = `supabase/migrations/${name}.sql`;
    if (existsSync(file))
      throw Error(file + " exists: migrations are immutable");
    writeFileSync(file, renderSql(chosen));
    console.log("wrote", file);
  } else if (args[0] === "--check") {
    if (
      readFileSync(target, "utf8").replace(/\r\n/g, "\n") !== renderTs(albums)
    ) {
      console.error(target + " is out of date: run npm run catalogue");
      process.exit(1);
    }
  } else {
    writeFileSync(target, renderTs(albums));
    console.log("wrote", target, albums.map((a) => a.id).join(", "));
  }
}
function fail(msg: string): never {
  throw Error(msg);
}
