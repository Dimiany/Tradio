import "./guest";
import { suggestEmail } from "../src/emailTypo";
import { parseAuthError } from "../src/authErrorParse";
import { quickMatches } from "../src/quickMatches";
import { resetToken, resetFailure } from "../src/resetLink";
import { hasRefusedCharacter } from "../src/aliasRules";
import { notificationLayout } from "../src/notificationLayout";
import {
  parseRequests,
  validEmail,
  stickerCount,
  validText,
} from "../src/requestParse";
import test from "node:test";
import assert from "node:assert/strict";
import {
  adjustCollection,
  haveTheRest,
  isFirstEntry,
  saveDuplicates,
  change,
  findAlbum,
  summarize,
  decode,
  reciprocal,
  foldPlain,
  foldSearch,
  searchMatcher,
  completionLabel,
  completionPercent,
  summarizeAlbum,
  searchScorer,
  displayCode,
  extraVariant,
  toonStarGroups,
  type Album,
} from "../src/domain";
import { inventoryPatch } from "../src/inventoryPatch";
import {
  googleAddress,
  readGoogleReturn,
  stripOAuthError,
} from "../src/oauthReturn";
import { searchAlbum } from "../src/publicStatsParse";
test("sync preserves edition codes and sends only absolute changes", () => {
  const before = {
    "hoops-demo": { "1": 1 },
    "special-demo": { "1": 1, "001": 2 },
  };
  const after = { "hoops-demo": { "1": 2 }, "special-demo": { "1": 1 } };
  assert.deepEqual(inventoryPatch(before, after), [
    { edition: "hoops-demo", code: "1", quantity: 2 },
    { edition: "special-demo", code: "001", quantity: 0 },
  ]);
  assert.deepEqual(inventoryPatch(before, before), []);
  const value = { library: before, owner: "account", revision: 2 };
  assert.deepEqual(parseSnapshot("account", value), {
    library: before,
    modes: {},
    missing: {},
    revision: 2,
  });
  assert.throws(() => parseSnapshot("other", value));
  assert.throws(() => parseSnapshot("account", { ...value, revision: -1 }));
});
import { packPreview } from "../src/preview";
import {
  parseFriends,
  parseInbox,
  parseMessage,
  parsePartner,
  parseThread,
} from "../src/chatParse";

const album = (id: string): Album => {
  const found = findAlbum(id);
  if (!found) throw Error("missing album " + id);
  return found;
};
const basket = album("hoops-demo"),
  special = album("special-demo");
test("pack preview counts new gaps once, including mixed-case and prefixed codes", () => {
  const preview = packPreview(special, { "1": 1 }, "001; a1, A1 1");
  assert.deepEqual(preview.input, ["001", "A1", "A1", "1"]);
  assert.equal(preview.fresh, 2);
  assert.equal(preview.duplicates, 2);
  assert.deepEqual(preview.invalid, []);
  assert.deepEqual(
    preview.entries.map((e) => [e.code, e.count, e.fresh]),
    [
      ["001", 1, true],
      ["A1", 2, true],
      ["1", 1, false],
    ],
  );
  assert.ok(preview.entries.every((e) => typeof e.name === "string"));
  assert.deepEqual(packPreview(basket, {}, "001 428 428").invalid, [
    "001",
    "428",
  ]);
});
test("duplicate copies fill one gap and removing the last makes it missing", () => {
  const stock = change(basket, {}, ["1", "1", "1", "2"], 1);
  assert.deepEqual(summarize(stock), { owned: 2, spares: 2 });
  assert.deepEqual(change(basket, stock, ["1", "1", "1"], -1), { "2": 1 });
  assert.throws(() => change(basket, {}, ["3"], -1));
});
test("preserves codes, scopes albums and rejects an entire invalid batch", () => {
  const stock = change(special, {}, ["001", "1", "A1"], 1);
  assert.equal(summarize(stock).owned, 3);
  assert.throws(() => change(basket, stock, ["1", "A1"], 1));
  assert.equal(stock["1"], 1);
  const library = { "special-demo": stock, "hoops-demo": { "1": 5 } };
  assert.deepEqual(decode(JSON.stringify(library)), library);
});
test("rejects malformed or out-of-catalogue storage", () => {
  for (const v of [
    null,
    [],
    { "hoops-demo": { "1": 0 } },
    { "hoops-demo": { "1": 1.3 } },
    { "hoops-demo": { A1: 1 } },
  ])
    assert.throws(() => decode(JSON.stringify(v)));
});
test("one pair per distinct gap, one-way matches count too", () => {
  assert.deepEqual(reciprocal({ "1": 5, "2": 3 }, { "3": 2 }), {
    give: ["1", "2"],
    receive: ["3"],
    pairs: 1,
  });
  assert.equal(reciprocal({ "1": 3 }, { "1": 1, "3": 4 }).pairs, 1);
});
test("chat responses are validated before use", () => {
  const partner = {
    id: "10000000-0000-4000-8000-000000000001",
    alias: "Bea",
    avatar: null,
    verified: true,
  };
  const text = {
    id: 7,
    kind: "text",
    from: "partner",
    body: "Hi",
    hidden: false,
    tradeId: null,
    createdAt: "2026-12-16T10:00:00Z",
    clientId: null,
  };
  const event = {
    ...text,
    id: 6,
    kind: "system",
    from: "me",
    body: "proposed",
  };
  const thread = parseThread({
    partner,
    friend: "none",
    canSend: true,
    messages: [text, event],
    hasMore: false,
  });
  assert.equal(thread.messages[1]?.body, "proposed");
  assert.deepEqual(
    parseMessage({ ...text, hidden: true, body: null }).body,
    null,
  );
  assert.throws(() => parseMessage({ ...text, body: "x".repeat(1001) }));
  assert.throws(() => parseMessage({ ...text, hidden: true }));
  assert.throws(() => parseMessage({ ...event, body: "hacked" }));
  assert.throws(() => parseMessage({ ...text, from: "system" }));
  assert.throws(() => parsePartner({ ...partner, id: "not-an-id" }));
  assert.throws(() => parseInbox({ unread: -1, conversations: [] }));
  assert.equal(
    parseInbox({
      unread: 1,
      conversations: [
        { partner, friend: "friends", canSend: true, unread: 1, last: text },
      ],
    }).conversations[0]?.last?.id,
    7,
  );
});
test("friend lists validate every entry", () => {
  const partner = {
    id: "10000000-0000-4000-8000-000000000001",
    alias: "Ana",
    avatar: "a01",
    verified: true,
  };
  const since = "2026-12-16T10:00:00Z";
  const friends = parseFriends({
    friends: [{ ...partner, since }],
    incoming: [],
    outgoing: [],
  });
  assert.equal(friends.friends[0]?.alias, "Ana");
  assert.throws(() =>
    parseFriends({ friends: [partner], incoming: [], outgoing: [] }),
  );
  assert.throws(() => parseFriends({ friends: [], incoming: [] }));
});

import {
  chosenLines,
  offer,
  parseCard,
  parseSearch,
  parseTrade,
  tradeActions,
  unavailableCodes,
  type Trade,
} from "../src/tradeParse";

const id = (n: number) =>
  "30000000-0000-4000-8000-" + String(n).padStart(12, "0");
const reputation = {
  rating: 4.5,
  ratings: 2,
  automaticRatings: 0,
  completed: 3,
  cancelled: 0,
  newCollector: false,
  verified: true,
  joinedAt: "2026-12-01T00:00:00Z",
};
const rawTrade = {
  id: id(1),
  edition: "special-demo",
  state: "proposed",
  version: 1,
  expiresAt: "2026-12-17T10:00:00Z",
  acceptedAt: null,
  completedAt: null,
  completion: null,
  role: "recipient",
  confirmed: { me: false, partner: false },
  cancelRequested: { me: false, partner: false },
  reported: false,
  rated: false,
  partner: { id: id(2), alias: "Bea", avatar: "a03", verified: true },
  slot: null,
  give: [{ code: "001", units: 2 }],
  receive: [
    { code: "1", units: 1 },
    { code: "A1", units: 1 },
  ],
};

test("trade responses keep printed codes and reject malformed lines", () => {
  const trade = parseTrade(rawTrade);
  assert.equal(trade.album.id, "special-demo");
  assert.deepEqual(trade.give, [{ code: "001", units: 2 }]);
  // A deleted partner keeps the trade readable without an alias.
  const gone = parseTrade({
    ...rawTrade,
    partner: { ...rawTrade.partner, alias: null, avatar: null },
  });
  assert.equal(gone.partner.alias, null);
  // Servers without the rated flag are still accepted.
  const { rated: _rated, ...older } = rawTrade;
  assert.equal(parseTrade(older).rated, false);
  for (const bad of [
    { ...rawTrade, edition: "unknown" },
    { ...rawTrade, state: "lost" },
    { ...rawTrade, give: [{ code: "428", units: 1 }] },
    { ...rawTrade, give: [{ code: "001", units: 0 }] },
    { ...rawTrade, give: [{ code: "001", units: 100 }] },
    {
      ...rawTrade,
      give: [
        { code: "001", units: 1 },
        { code: "001", units: 1 },
      ],
    },
    { ...rawTrade, partner: { ...rawTrade.partner, id: "x" } },
  ])
    assert.throws(() => parseTrade(bad));
});

test("trade actions follow role, state and the 30-day rating window", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  const base = parseTrade(rawTrade);
  const at = (patch: Partial<Trade>) =>
    tradeActions({ ...base, ...patch }, now);
  assert.deepEqual(at({}), ["accept", "reject"]);
  assert.deepEqual(at({ role: "proposer" }), ["withdraw"]);
  assert.deepEqual(at({ expiresAt: "2026-12-16T11:00:00Z" }), []);
  const accepted = { state: "accepted" as const };
  assert.deepEqual(at(accepted), ["confirm", "cancel", "report"]);
  assert.deepEqual(
    at({
      ...accepted,
      confirmed: { me: true, partner: false },
      cancelRequested: { me: false, partner: true },
      reported: true,
    }),
    ["agreeCancel"],
  );
  const done = {
    state: "completed" as const,
    completedAt: "2026-12-10T00:00:00Z",
  };
  assert.deepEqual(at(done), ["rate", "report"]);
  assert.deepEqual(at({ ...done, rated: true }), ["report"]);
  assert.deepEqual(at({ ...done, completedAt: "2026-11-01T00:00:00Z" }), [
    "report",
  ]);
  assert.deepEqual(at({ state: "expired" }), []);
});

test("search and cards validate codes, and offers respect both inventories", () => {
  const page = parseSearch(special, {
    page: 0,
    hasMore: false,
    results: [
      {
        id: id(3),
        alias: "Cal",
        avatar: null,
        area: null,
        band: null,
        mutual: 1,
        canReceive: 1,
        canGive: 2,
        receive: ["B1"],
        give: ["001", "A1"],
        reputation,
      },
    ],
  });
  assert.equal(page.results[0]?.alias, "Cal");
  assert.throws(() =>
    parseSearch(special, { page: 0, hasMore: false, results: [{}] }),
  );
  const card = parseCard(special, {
    id: id(3),
    alias: "Cal",
    avatar: null,
    area: "athens",
    band: 0,
    reputation,
    duplicates: [
      { code: "B1", available: 2 },
      { code: "001", available: 1 },
    ],
    missing: ["1", "A1", "C2"],
  });
  assert.throws(() =>
    parseCard(special, { ...card, reputation, missing: ["Z9"] }),
  );
  // I own 001×1, 1×3, A1×1 and miss B1: give only real spares they miss.
  const options = offer(special, { "001": 1, "1": 3, A1: 1 }, card);
  assert.deepEqual(options, {
    give: [{ code: "1", max: 2 }],
    receive: [{ code: "B1", max: 2 }],
  });
  assert.deepEqual(chosenLines(special, { B1: 2, "1": 0, "001": 1 }), [
    { code: "001", units: 1 },
    { code: "B1", units: 2 },
  ]);
  assert.deepEqual(unavailableCodes({ details: '["001","A1"]' }), [
    "001",
    "A1",
  ]);
  assert.deepEqual(unavailableCodes({ details: "oops" }), []);
  assert.deepEqual(unavailableCodes(null), []);
});
import { passwordChecks, passwordOk } from "../src/password";
test("passwords need 8 characters with an ASCII letter, a digit and a symbol", () => {
  assert.equal(passwordOk("swaps!2026"), true);
  assert.equal(passwordOk("SWAPS-2026"), true); // no lowercase needed
  assert.equal(passwordOk("sw!p202"), false); // 7 characters
  assert.equal(passwordOk("swaps2026"), false); // no symbol
  assert.equal(passwordOk("swaps!swaps"), false); // no digit
  assert.equal(passwordOk("!!!!2026"), false); // no letter
  assert.equal(passwordOk("swaps 2026"), false); // a space is not a symbol
  // Supabase counts only Latin letters, and Greek letters are not symbols.
  assert.equal(passwordOk("Ανταλλαγή2026"), false);
  assert.equal(passwordChecks("swaps2026").symbol, false);
  assert.equal(passwordChecks("swaps~2026").symbol, true);
});
import { readdirSync, readFileSync } from "node:fs";
import { areaCodes, areaName, countryOf, isArea } from "../src/areas";
test("areas: countries own their cities and every code exists in the database", () => {
  assert.equal(countryOf("piraeus"), "gr");
  assert.equal(countryOf("limassol"), "cy");
  assert.equal(countryOf("gr"), "gr");
  assert.equal(countryOf(null), null);
  assert.equal(isArea("athens"), true);
  assert.equal(isArea("atlantis"), false);
  assert.equal(areaName("heraklion", "el"), "Ηράκλειο");
  assert.equal(areaName("other", "en"), "Another country");
  assert.equal(countryOf("agios_nikolaos"), "gr");
  assert.equal(countryOf("paralimni"), "cy");
  assert.equal(countryOf("gb_london"), "gb");
  assert.equal(areaName("de_munich", "el"), "Μόναχο");
  assert.equal(new Set(areaCodes).size, areaCodes.length);
  for (const code of areaCodes) {
    assert.notEqual(areaName(code, "el"), code);
    assert.notEqual(areaName(code, "en"), code);
  }
  assert.equal(areaName("ptolemaida", "el"), "Πτολεμαΐδα");
  const sql = [
    "20261216000100_accounts",
    "20261216001300_more_areas",
    "20261217550000_greek_cities",
    "20261217570000_european_areas",
  ]
    .map((f) => readFileSync(`supabase/migrations/${f}.sql`, "utf8"))
    .join("\n");
  for (const code of areaCodes)
    assert.match(sql, new RegExp(`\\('${code}'\\)`));
});

test("a failed Google return loses its error parameters and keeps the rest", () => {
  assert.deepEqual(stripOAuthError("/", "", "#albums"), {
    failed: false,
    address: "",
  });
  assert.deepEqual(stripOAuthError("/", "?code=abc", ""), {
    failed: false,
    address: "",
  });
  assert.deepEqual(
    stripOAuthError(
      "/",
      "?error=access_denied&error_code=403&error_description=Denied&ref=x",
      "#albums",
    ),
    { failed: true, address: "/?ref=x#albums" },
  );
  assert.deepEqual(
    stripOAuthError("/", "", "#error=server_error&error_description=Oops"),
    { failed: true, address: "/" },
  );
  // App routes that merely contain the word are not errors.
  assert.equal(stripOAuthError("/", "", "#chat/errors").failed, false);
});

test("Google's page names this site and its answer works once, for this browser", () => {
  const address = new URL(
    googleAddress(
      "1-a.apps.googleusercontent.com",
      "https://tradio.gr/",
      "s",
      "h",
    ),
  );
  assert.equal(address.origin, "https://accounts.google.com");
  assert.equal(address.searchParams.get("redirect_uri"), "https://tradio.gr/");
  assert.equal(address.searchParams.get("response_type"), "id_token");
  assert.equal(address.searchParams.get("nonce"), "h");

  const saved = JSON.stringify({ state: "s", nonce: "raw", started: 1000 });
  const back = "#state=s&id_token=a.b.c&authuser=0";
  assert.deepEqual(readGoogleReturn(back, saved, 2000), {
    token: "a.b.c",
    nonce: "raw",
  });
  // App routes are not returns.
  assert.equal(readGoogleReturn("#albums", saved, 2000), undefined);
  assert.equal(readGoogleReturn("", null, 2000), undefined);
  // Forged, repeated, stale and damaged requests are refused.
  assert.equal(readGoogleReturn("#state=x&id_token=a", saved, 2000), null);
  assert.equal(readGoogleReturn("#id_token=a", saved, 2000), null);
  assert.equal(readGoogleReturn(back, null, 2000), null);
  assert.equal(readGoogleReturn(back, saved, 1000 + 600_001), null);
  assert.equal(readGoogleReturn(back, "{", 2000), null);
});

import { loadCatalogue, parseCsv, renderTs } from "../scripts/catalogue";
import { parseCodes, resolveCode } from "../src/preview";
import { catalogue, upcoming } from "../src/domain";
test("catalogue: the generated client file matches catalogue/ and the seed migration", () => {
  const source = loadCatalogue();
  assert.equal(
    readFileSync("src/catalogue.generated.ts", "utf8").replace(/\r\n/g, "\n"),
    renderTs(source),
    "run npm run catalogue",
  );
  // Albums are seeded by the first catalogue migration or by later upserts.
  const seed = readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .map((f) => readFileSync("supabase/migrations/" + f, "utf8"))
    .join("\n");
  for (const a of source)
    for (const s of a.stickers)
      assert.ok(
        seed.includes(`('${a.id}','${s.code.replace(/'/g, "''")}',`),
        `${a.id} ${s.code} is missing from the seed`,
      );
  assert.deepEqual(
    catalogue.map((a) => a.id),
    source.map((a) => a.id),
  );
});
test("catalogue: real albums keep their printed structure", () => {
  const wc = album("fifa-world-cup-2026");
  assert.equal(wc.codes.length, 980);
  const teams = wc.sections.filter((s) => /^[A-Z]{3}$/.test(s.key));
  assert.equal(teams.length, 48);
  for (const t of teams) {
    assert.equal(t.codes.length, 20, t.key);
    assert.equal(wc.sticker(t.key + " 1")?.kind, "badge");
    assert.equal(wc.sticker(t.key + " 13")?.kind, "team");
  }
  assert.equal(wc.codes[0], "00");
  const el = album("euroleague-2025-26");
  assert.equal(el.codes.length, 448);
  assert.equal(el.codes[0], "001");
  assert.equal(el.sticker("046")?.name, "Shane Larkin");
  assert.equal(el.sticker("046")?.team, "Anadolu Efes Istanbul");
  assert.equal(
    el.sections.filter((s) => el.sticker(s.codes[0] ?? "")?.kind === "badge")
      .length,
    20,
  );
  // No announced album is waiting for a checklist today.
  assert.deepEqual(upcoming, []);
  // EuroLeague 2026-27: 468 album stickers and 40 Extra Stickers (Panini).
  const next = album("euroleague-2026-27");
  assert.equal(next.status, "live");
  assert.equal(next.codes.length, 508);
  assert.equal(next.codes[0], "001");
  assert.equal(next.codes[507], "508");
  // 30 printed groups, 20 of them teams of 18, then 40 Extra Sticker slots.
  assert.equal(next.sections.length, 31);
  const clubs = next.sections.filter(
    (s) => next.sticker(s.codes[0] ?? "")?.kind === "badge",
  );
  assert.equal(clubs.length, 20);
  for (const c of clubs) assert.equal(c.codes.length, 18, c.key);
  assert.equal(next.sticker("271")?.team, "Olympiacos Piraeus");
  assert.equal(next.sticker("273")?.kind, "coach");
  assert.deepEqual(next.sections.at(-1)?.codes.length, 40);
  assert.equal(next.sticker("469")?.kind, "special");
  assert.deepEqual(
    decode(JSON.stringify({ "euroleague-2026-27": { "508": 2 } })),
    { "euroleague-2026-27": { "508": 2 } },
  );
});
test("catalogue: CSV fields may hold commas, quotes and line breaks", () => {
  assert.deepEqual(parseCsv('a,"b, ""c""",d\r\n"x\ny",,\n'), [
    ["a", 'b, "c"', "d"],
    ["x\ny", "", ""],
  ]);
  assert.throws(() => parseCsv('"open'));
});
test("bulk entry understands numbers, ranges, prefixes and padding", () => {
  const wc = album("fifa-world-cup-2026"),
    el = album("euroleague-2025-26");
  assert.deepEqual(parseCodes(el, "1, 5 12-14").codes, [
    "001",
    "005",
    "012",
    "013",
    "014",
  ]);
  assert.deepEqual(parseCodes(wc, "mex 3-5, ksa12 FWC 1 00").codes, [
    "MEX 3",
    "MEX 4",
    "MEX 5",
    "KSA 12",
    "FWC 1",
    "00",
  ]);
  assert.equal(resolveCode(wc, "bra-07"), "BRA 7");
  assert.equal(resolveCode(wc, "MEX 21"), null);
  assert.deepEqual(parseCodes(wc, "XYZ 1, 1-2000, 449").invalid, [
    "XYZ 1",
    "1-2000",
    "449",
  ]);
  // Identical numbers in different albums never cross over.
  assert.equal(resolveCode(basket, "001"), null);
  assert.equal(resolveCode(special, "001"), "001");
  assert.equal(resolveCode(special, "1"), "1");
});

import { seasonLabel } from "../src/catalogue";
test("album badges print the season in full", () => {
  assert.equal(seasonLabel("2025-26"), "2025-2026");
  assert.equal(seasonLabel("2026-27"), "2026-2027");
  assert.equal(seasonLabel("1999-00"), "1999-2000");
  assert.equal(seasonLabel("2026"), "2026");
  assert.equal(seasonLabel("1-427"), "");
});

import {
  notificationTarget,
  parseNotifications,
} from "../src/notificationParse";
import { ago, notificationCopy } from "../src/notificationCopy";
test("notifications: validation, targets and relative times", () => {
  const partner = {
    id: "30000000-0000-4000-8000-000000000001",
    alias: "Ana",
    avatar: null,
    verified: true,
  };
  const trade = "40000000-0000-4000-8000-000000000001";
  const parsed = parseNotifications({
    unread: 1,
    hasMore: false,
    items: [
      {
        id: 3,
        event: "proposed",
        tradeId: trade,
        edition: "fifa-world-cup-2026",
        createdAt: "2026-12-17T10:00:00Z",
        read: false,
        partner,
      },
      {
        id: 2,
        event: "friend_request",
        tradeId: null,
        edition: null,
        createdAt: "2026-12-17T09:00:00Z",
        read: true,
        partner: null,
      },
    ],
  });
  assert.equal(parsed.items.length, 2);
  assert.deepEqual(notificationTarget(parsed.items[0]!), {
    tab: "trades",
    param: "detail:" + trade,
  });
  assert.deepEqual(notificationTarget(parsed.items[1]!), {
    tab: "chat",
    param: "requests",
  });
  assert.deepEqual(
    notificationTarget({
      ...parsed.items[1]!,
      event: "friend_accepted",
      partner,
    }),
    { tab: "chat", param: partner.id },
  );
  const bad = (item: Record<string, unknown>) =>
    assert.throws(() =>
      parseNotifications({
        unread: 0,
        hasMore: false,
        items: [{ ...parsed.items[0]!, ...item }],
      }),
    );
  bad({ event: "hacked" });
  bad({ tradeId: null }); // trade events need a trade
  bad({ event: "friend_request" }); // friend events carry no trade
  bad({ createdAt: "yesterday" });
  bad({ id: -1 });
  assert.throws(() =>
    parseNotifications({ unread: -1, hasMore: false, items: [] }),
  );

  const t = notificationCopy.en;
  const now = Date.parse("2026-12-17T12:00:00Z");
  assert.equal(ago(t, "2026-12-17T11:59:40Z", now), "now");
  assert.equal(ago(t, "2026-12-17T11:15:00Z", now), "45 min");
  assert.equal(ago(t, "2026-12-17T07:00:00Z", now), "5 h");
  assert.equal(ago(t, "2026-12-14T12:00:00Z", now), "3 d");
  // Every event has text in both languages and names the collector.
  for (const lang of ["en", "el"] as const)
    for (const text of Object.values(notificationCopy[lang].events))
      assert.match(text, /\{name\}/);
});

import { pageIndex, readPages, swipeStep } from "../src/albumPages";
test("section pages clamp to the current edition and reject damaged preferences", () => {
  assert.equal(pageIndex(-1, 4), 0);
  assert.equal(pageIndex(4, 4), 3);
  assert.equal(pageIndex(1, 0), 0);
  for (const bad of ["2", null, NaN, 1.5, Infinity])
    assert.equal(pageIndex(bad, 5), 0);
  assert.deepEqual(readPages(null), {});
  assert.deepEqual(
    readPages({
      "fifa-world-cup-2026": 3,
      "euroleague-2025-26": 1,
      unknown: 8,
    }),
    { "fifa-world-cup-2026": 3, "euroleague-2025-26": 1 },
  );
});
test("short or vertical gestures do not turn a page", () => {
  assert.equal(swipeStep(10, 0), 0);
  assert.equal(swipeStep(80, 100), 0);
  assert.equal(swipeStep(-60, 10), 1);
  assert.equal(swipeStep(60, 10), -1);
});

test("request history accepts SQL variants and rejects malformed rows", () => {
  const date = "2026-12-17T10:20:30+00:00";
  const row = {
    id: "10000000-0000-0000-0000-000000000001",
    kind: "album",
    subject: "Season",
    body: "Notes",
    status: "open",
    album_name: "Season",
    sticker_count: 100000,
    created_at: date,
    handled_at: null,
    attachment_path: null,
  };
  const incident = {
    ...row,
    kind: "incident",
    album_name: null,
    sticker_count: null,
    handled_at: date,
    status: "closed",
  };
  const rows = parseRequests([
    row,
    incident,
    { ...incident, kind: "contact", status: "approved" },
    { ...row, status: "rejected", handled_at: date },
  ]);
  assert.deepEqual(
    rows.map((r) => r.status),
    ["open", "closed", "approved", "rejected"],
  );
  assert.equal(rows[0]?.stickerCount, 100000);
  assert.equal(rows[0]?.attached, false);
  const path = row.id + "/" + row.id;
  const [withFile] = parseRequests([{ ...incident, attachment_path: path }]);
  assert.equal(withFile?.attached, true);
  assert.equal(JSON.stringify(withFile).includes(path), false);
  assert.deepEqual(parseRequests([]), []);
  for (const invalid of [null, {}, [null]])
    assert.throws(() => parseRequests(invalid));
  for (const change of [
    { id: "bad" },
    { kind: "unknown" },
    { status: "other" },
    { status: "closed" },
    { handled_at: date },
    { created_at: "today" },
    { attachment_path: 1 },
    { album_name: null },
    { subject: " " },
    { body: "x".repeat(4001) },
    { kind: "incident" },
    ...[0, -1, 1.1, 100001, "3"].map((sticker_count) => ({ sticker_count })),
  ]) {
    assert.throws(() => parseRequests([incident, { ...row, ...change }]));
  }
});
test("request limits count Unicode characters and enforce email and sticker formats", () => {
  assert.ok(validText("🎨".repeat(120), 120));
  assert.ok(!validText("α".repeat(121), 120));
  assert.ok(validEmail("collector@example.org"));
  for (const email of ["a@b", "a b@c.de", "a@@b.de", "a".repeat(250) + "@b.co"])
    assert.ok(!validEmail(email));
  assert.equal(stickerCount("001"), 1);
  assert.equal(stickerCount("100000"), 100000);
  for (const count of ["", "0", "-1", "1.2", "1e3", "100001"])
    assert.equal(stickerCount(count), null);
});

import {
  activeAlbum,
  defaultFollowed,
  readFollowed,
  toggleAlbum,
} from "../src/followed";
test("follow defaults use positive stock, then the default edition", () => {
  assert.deepEqual(defaultFollowed({ "special-demo": { "1": 0 } }, true), [
    "fifa-world-cup-2026",
  ]);
  assert.deepEqual(
    defaultFollowed(
      { "special-demo": { "001": 1 }, "hoops-demo": { "1": 2 } },
      false,
    ),
    ["hoops-demo", "special-demo"],
  );
});
test("follow preferences drop retired IDs and duplicates", () => {
  const euro = "euroleague-2026-27";
  assert.equal(readFollowed("invalid"), undefined);
  assert.equal(readFollowed(["retired"]), undefined);
  assert.deepEqual(readFollowed([]), []);
  const ids = readFollowed([euro, null, "retired", euro, "hoops-demo"])!;
  assert.deepEqual(ids, [euro, "hoops-demo"]);
  assert.equal(activeAlbum(ids, "special-demo")?.id, euro);
  const removed = toggleAlbum(ids, euro);
  assert.equal(activeAlbum(removed, euro)?.id, "hoops-demo");
  assert.equal(
    activeAlbum(toggleAlbum(removed, "special-demo"), "special-demo")?.id,
    "special-demo",
  );
});

test("an empty or retired shelf has no active checklist", () => {
  assert.deepEqual(defaultFollowed({}, true), ["fifa-world-cup-2026"]);
  assert.deepEqual(defaultFollowed({}, false), []);
  assert.equal(activeAlbum([], "fifa-world-cup-2026"), undefined);
  assert.equal(activeAlbum(["retired"], "retired"), undefined);
  assert.deepEqual(readFollowed(["retired", "retired"]), undefined);
});
test("explicit unfollow overrides stock defaults without removing any copies", () => {
  const id = "special-demo";
  const library = Object.freeze({ [id]: Object.freeze({ "001": 3 }) });
  const original = defaultFollowed(library, false);
  const empty = toggleAlbum(original, id);
  assert.deepEqual(original, [id]);
  assert.deepEqual(readFollowed(empty) ?? defaultFollowed(library, false), []);
  assert.deepEqual(toggleAlbum(empty, id), original);
  assert.deepEqual(summarize(library[id]), { owned: 1, spares: 2 });
});

test("single sticker input resolves printed codes but never expands lists or ranges", () => {
  const wc = album("fifa-world-cup-2026");
  const euro = album("euroleague-2025-26");
  assert.equal(resolveCode(wc, " mex-02 "), "MEX 2");
  assert.equal(resolveCode(euro, "46"), "046");
  assert.equal(resolveCode(euro, "350"), "350");
  for (const input of [
    "",
    "MEX",
    "MEX 3-7",
    "MEX 1, MEX 2",
    "MEX 1-1",
    "gimenez",
  ])
    assert.equal(resolveCode(wc, input), null);
});

test("search folding matches Greek, Greeklish and accents", () => {
  const pairs = [
    ["Μουχαμέντ", "mouhamed"],
    ["Παπαγιάννης", "papagiannis"],
    ["Μπαρτσελόνα", "barcelona"],
    ["Ντόρσεϊ", "dorsey"],
    ["Γκραντ", "grant"],
    ["Ολυμπιακός", "olympiakos"],
    ["Ολυμπιακός", "olimpiakos"],
    ["Ολυμπιακός", "olympiacos"],
    ["Παναθηναϊκός", "panathinaikos"],
    ["Βεζένκοφ", "vezenkof"],
    ["Šarić", "saric"],
    ["Đorđević", "djordjevic"],
    ["Đorđević", "dordevic"],
    ["Łukasz", "lukasz"],
    ["Østergaard", "ostergaard"],
    ["Kılıç", "kilic"],
    ["Türkcan", "turkcan"],
  ] as const;
  for (const [name, query] of pairs)
    assert.equal(
      foldSearch(name).includes(foldSearch(query)),
      true,
      `${name} / ${query}`,
    );
  assert.equal(foldSearch("Γκραντ"), foldSearch("grant"));
  assert.equal(foldSearch("Ολυμπιακός"), "olibiakos");

  // Plain folding (codes) never guesses spellings.
  const codes = [
    ["MEX 3", "mex 3"],
    ["001", "001"],
    ["A1", "a1"],
    ["ENT 4", "ent 4"],
  ] as const;
  for (const [value, expected] of codes)
    assert.equal(foldPlain(value), expected);
  assert.equal(foldSearch("MEX 3"), "mex 3");
});

test("album search is fuzzy for names only and stays narrow", () => {
  const names = ["Jerian Grant", "Justin Anderson", "Belgrade", "Olympiacos"];
  const hit = (query: string, codes: string[] = ["001"], n = names) =>
    searchMatcher(query)?.(codes, n) ?? false;
  assert.equal(searchMatcher("  "), null);
  assert.equal(hit("γκραντ"), true);
  assert.equal(hit("ολυμπιακός"), true);
  assert.equal(hit("gkrant", ["001"], ["Jerian Grant"]), true);
  // Negatives: the fuzzy form must not match inside words or for short queries.
  assert.equal(hit("grant", ["001"], ["Belgrade"]), false);
  assert.equal(hit("gkrant", ["001"], ["Belgrade"]), false);
  assert.equal(hit("and", ["001"], ["Justin Anderson"]), true); // plain
  assert.equal(hit("and", ["001"], ["Adam Smith"]), false);
  assert.equal(hit("tsi", ["001"], ["Chima Moneke"]), false);
  // Codes match plainly only.
  assert.equal(hit("ent", ["ADE 4"], ["Nobody"]), false);
  assert.equal(hit("ntde", ["ADE 4"], ["Nobody"]), false);
  assert.equal(hit("ade 4", ["ADE 4"], ["Nobody"]), true);
  assert.equal(hit("001", ["001"], ["Nobody"]), true);
  assert.equal(hit("002", ["001"], ["Nobody"]), false);
});

test("Extra variants are split from the base album and never inflate completion", () => {
  const album = findAlbum("euroleague-2026-27")!;
  assert.equal(album.baseCodes.length, 468);
  assert.equal(album.extraCodes.length, 40);
  assert.equal(album.codes.length, 508);
  assert.deepEqual(album.baseCodes.concat(album.extraCodes), [...album.codes]);
  assert.ok(
    album.extraCodes.every((c) => album.sticker(c)?.section === "extra"),
  );
  assert.ok(
    album.baseCodes.every((c) => album.sticker(c)?.section !== "extra"),
  );
});

test("completion label and percent count only base stickers and translate Extra", () => {
  const album = findAlbum("euroleague-2026-27")!;
  const [first, second] = album.baseCodes as [string, string];
  const [extra] = album.extraCodes as [string];
  const stock = { [first]: 1, [second]: 3, [extra]: 2 };
  assert.equal(completionLabel(album, {}, "Extra"), "0 / 468 + 0/40 Extra");
  assert.equal(completionLabel(album, stock, "Extra"), "2 / 468 + 1/40 Extra");
  assert.equal(completionLabel(album, stock, "Extra"), "2 / 468 + 1/40 Extra");
  // Zero quantities do not count, and an Extra alone gives no percent.
  assert.equal(
    completionLabel(album, { [first]: 0 }, "Extra"),
    "0 / 468 + 0/40 Extra",
  );
  assert.equal(completionPercent(album, { [extra]: 1 }), 0);
  assert.equal(completionPercent(album, {}), 0);
  assert.equal(completionPercent(album, stock), 0);
  const all = Object.fromEntries(album.baseCodes.map((c) => [c, 1]));
  assert.equal(completionPercent(album, all), 100);
  assert.equal(completionPercent(album, { ...all, [first]: 0 }), 99);
  // Albums without Extra keep the plain "owned / total".
  const plain = findAlbum("hoops-demo")!;
  assert.equal(plain.extraCodes.length, 0);
  assert.equal(
    completionLabel(plain, { [plain.codes[0]!]: 1 }, "Extra"),
    `1 / ${plain.codes.length}`,
  );
});

test("public sticker search finds numbers and accented names and caps the list", () => {
  const album = findAlbum("euroleague-2025-26")!;
  const byNumber = searchAlbum(album, " 004 ", 24);
  assert.ok(byNumber.stickers.some((st) => st.code === "004"));
  assert.equal(
    byNumber.stickers.find((st) => st.code === "004")?.name,
    "Shane Larkin",
  );
  // Accents and case do not matter, Greek letters fold to Latin ones.
  assert.ok(searchAlbum(album, "CORDÍNIER", 24).stickers.length > 0);
  assert.ok(
    searchAlbum(album, "Παναθηναϊκός", 24).stickers.every(
      (st) =>
        st.team === "Panathinaikos AKTOR Athens" ||
        st.section === "panathinaikos-aktor-athens",
    ),
  );
  assert.ok(searchAlbum(album, "Παναθηναϊκός", 24).stickers.length > 0);
  // Empty result and blank query.
  assert.deepEqual(searchAlbum(album, "zzzzqq", 24), {
    stickers: [],
    hidden: 0,
    total: 0,
  });
  assert.deepEqual(searchAlbum(album, "   ", 24), {
    stickers: [],
    hidden: 0,
    total: 0,
  });
  // Long result lists are capped and report how many were left out.
  const capped = searchAlbum(album, "a", 24);
  assert.equal(capped.stickers.length, 24);
  assert.ok(capped.hidden > 0);
  assert.equal(searchAlbum(album, "a", 100000).hidden, 0);
});

import { shareList, albumUrl } from "../src/shareList";
test("summarizeAlbum is the one counts model for base, Extra and spares", () => {
  const euro = album("euroleague-2026-27");
  const stock = { "001": 1, "002": 3, "469": 2, "489": 1 };
  assert.deepEqual(summarizeAlbum(euro, stock), {
    base: { owned: 2, total: 468, missing: 466 },
    extra: { owned: 2, total: 40, missing: 38 },
    owned: 4,
    missing: 504,
    duplicateCodes: 2,
    spareCopies: 3,
    percent: 0,
    complete: false,
  });
  const full = Object.fromEntries(euro.baseCodes.map((c) => [c, 1]));
  const done = summarizeAlbum(euro, full);
  assert.equal(done.percent, 100);
  assert.equal(done.complete, true);
  assert.equal(done.base.missing, 0);
  // Extra alone never completes the album.
  const extraOnly = Object.fromEntries(euro.extraCodes.map((c) => [c, 1]));
  assert.equal(summarizeAlbum(euro, extraOnly).complete, false);
  assert.equal(summarizeAlbum(euro, extraOnly).percent, 0);
});

test("shareList invites, links and leaves out Rare and Super-Rare", () => {
  const euro = album("euroleague-2026-27");
  const stock = { "001": 1, "002": 3, "469": 2 };
  const el = shareList(euro, stock, "el");
  assert.deepEqual(el.split("\n").slice(0, 3), [
    "Δες τα διπλά μου στο Tradio!",
    "https://tradio.gr/albums/euroleague-2026-27/",
    "Tradio · Panini Euroleague 2026-2027",
  ]);
  assert.match(el, /Πρόοδος: 2\/468 \(0%\)/);
  assert.match(el, /Μου λείπουν \(466\): 003, 004/);
  assert.match(
    el,
    /Διπλά για ανταλλαγή \(1 κωδικός, 2 διπλά αντίτυπα\): 002 ×2$/m,
  );
  assert.doesNotMatch(el, /Extra|rare|\bSR?\d/i);
  const en = shareList(euro, stock, "en");
  assert.match(en, /Missing \(466\)/);
  assert.match(en, /Duplicates to swap \(1 code, 2 spare copies\)/);
  assert.ok(
    en.startsWith(
      "See my duplicates on Tradio!\nhttps://tradio.gr/en/albums/euroleague-2026-27/\n",
    ),
  );
  assert.doesNotMatch(en, /Extra|rare|\bSR?\d/i);
  assert.equal(
    albumUrl(euro, "el"),
    "https://tradio.gr/albums/euroleague-2026-27/",
  );
  const full = Object.fromEntries(euro.codes.map((c) => [c, 1]));
  assert.match(shareList(euro, full, "el"), /Πλήρες άλμπουμ/);
  assert.match(shareList(euro, full, "el"), /Μου λείπουν \(0\): κανένα/);
});

test("Euroleague Extra printed codes S/SR tie to the Toon Star base", () => {
  const euro = album("euroleague-2026-27");
  // Physical evidence 2026-12-19: S250 is the Rare T.J. Shorts Extra,
  // base 249 Facundo Campazzo, 250 T.J. Shorts.
  assert.equal(euro.sticker("249")?.name, "Facundo Campazzo");
  assert.equal(euro.sticker("250")?.name, "T.J. Shorts");
  assert.equal(displayCode(euro, "486"), "S250");
  assert.equal(displayCode(euro, "506"), "SR250");
  assert.equal(displayCode(euro, "250"), "250");
  assert.deepEqual(extraVariant(euro, "486"), {
    code: "486",
    displayCode: "S250",
    baseCode: "250",
    rarity: "rare",
    odds: 50,
  });
  assert.equal(extraVariant(euro, "506")?.odds, 150);
  const groups = toonStarGroups(euro);
  assert.equal(groups.length, 20);
  assert.equal(groups[17]?.name, "T.J. Shorts");
  assert.equal(groups[17]?.rare.displayCode, "S250");
  assert.equal(groups[17]?.superRare.displayCode, "SR250");
  // Counts stay 468 + 40 Extra; Extra alone never completes.
  const summary = summarizeAlbum(euro, { "486": 1, "506": 2 });
  assert.equal(summary.base.total, 468);
  assert.equal(summary.extra.total, 40);
  assert.equal(summary.complete, false);
  // Typed and pasted printed codes resolve to the internal slots.
  assert.equal(resolveCode(euro, "S250"), "486");
  assert.equal(resolveCode(euro, "sr250"), "506");
  assert.equal(resolveCode(euro, "S 250"), "486");
  assert.equal(resolveCode(euro, "S253"), null);
  assert.deepEqual(parseCodes(euro, "S249, SR250").codes, ["485", "506"]);
  assert.deepEqual(parseCodes(euro, "S233-S235").codes, ["469", "470", "471"]);
  assert.deepEqual(parseCodes(euro, "SR233-235").codes, ["489", "490", "491"]);
  // Search by printed code or name finds the same Toon Star stickers.
  // S250/SR250 each find their variant; the album row then shows both
  // chips. Searching the name finds base, Rare and Super-Rare together.
  const byName = searchAlbum(euro, "Shorts", 10).stickers.map((st) => st.code);
  assert.ok(byName.includes("250"));
  assert.ok(byName.includes("486"));
  assert.ok(byName.includes("506"));
  assert.equal(searchAlbum(euro, "S250", 10).stickers[0]?.code, "486");
  assert.equal(searchAlbum(euro, "SR250", 10).stickers[0]?.code, "506");
  // Extra variants are not shared, neither as printed nor as 469-508.
  const shared = shareList(euro, { "486": 2 }, "en");
  assert.match(shared, /Duplicates to swap \(0 codes, 0 spare copies\): none/);
  assert.doesNotMatch(shared, /\bSR?\d|\b48[6-9]\b|\b50[6-8]\b/);
});

test("bulk parser: partial ranges, dashes, slashes, quantities, labels", () => {
  const euro = album("euroleague-2026-27");
  const partial = parseCodes(euro, "460-520");
  assert.equal(partial.codes.length, 49);
  assert.equal(partial.codes[0], "460");
  assert.equal(partial.codes.at(-1), "508");
  assert.deepEqual(partial.invalid, ["509-520"]);
  assert.deepEqual(parseCodes(euro, "1–3").codes, ["001", "002", "003"]);
  assert.deepEqual(parseCodes(euro, "1/5/12").codes, ["001", "005", "012"]);
  assert.deepEqual(parseCodes(euro, "12x3, 5 x2, 7×2").codes, [
    "012",
    "012",
    "012",
    "005",
    "005",
    "007",
    "007",
  ]);
  assert.deepEqual(parseCodes(euro, "12x0").invalid, ["12X0"]);
  const wc = album("fifa-world-cup-2026");
  assert.deepEqual(parseCodes(wc, "MEX 3x2").codes, ["MEX 3", "MEX 3"]);
  assert.deepEqual(parseCodes(wc, "MEX 18-25").invalid, ["MEX 21-25"]);
  // Labelled pastes, including a shared Tradio list, parse as codes only.
  assert.deepEqual(parseCodes(euro, "Missing: 1, 5\nDuplicates: 12 ×2").codes, [
    "001",
    "005",
    "012",
    "012",
  ]);
  const shared = shareList(euro, { "001": 1, "002": 3 }, "el");
  const reparsed = parseCodes(euro, shared);
  assert.deepEqual(reparsed.invalid, []);
  assert.ok(reparsed.codes.includes("003"));
  assert.equal(reparsed.codes.filter((c) => c === "002").length, 2);
  for (const lang of ["el", "en"] as const)
    for (const mode of ["full", "duplicates", "missing"] as const)
      assert.deepEqual(
        parseCodes(
          euro,
          shareList(euro, { "002": 3 }, lang, undefined, mode, ["003"]),
        ).invalid.filter((word) => !/^(NONE|ΚΑΝΈΝΑ)$/.test(word)),
        [],
        `${lang} ${mode}`,
      );
});

test("search: token-AND, Greek names and ranking", () => {
  const euro = album("euroleague-2025-26");
  const codes = (query: string) =>
    searchAlbum(euro, query, 24).stickers.map((st) => st.code);
  // Greek, Greeklish and Latin spellings of the same names meet.
  for (const query of ["Σλούκας", "Sloukas", "sloukas"])
    assert.ok(codes(query).includes("269"), query);
  for (const query of ["Μπαρτζώκας", "Bartzokas", "Mpartzokas"])
    assert.ok(codes(query).includes("249"), query);
  for (const query of ["Βεζένκοφ", "Vezenkov", "Vezenkof"])
    assert.ok(codes(query).includes("258"), query);
  const scorer = searchScorer("Djordjevic")!;
  assert.notEqual(scorer(["001"], ["Aleksandar Đorđević"]), null);
  assert.notEqual(searchScorer("Đorđević")!(["001"], ["Djordjevic"]), null);
  // Reversed tokens still match; an unrelated token blocks the match.
  assert.ok(codes("Sloukas Kostas").includes("269"));
  assert.ok(codes("Kostas Sloukas").includes("269"));
  assert.deepEqual(codes("Sloukas Bartzokas"), []);
  // Ranking: exact code, then name prefix, then substring.
  assert.equal(codes("269")[0], "269");
  const ranked = searchAlbum(euro, "vezenkov", 24).stickers;
  assert.ok(ranked.length >= 3);
  assert.ok(ranked.every((st) => st.name.includes("Vezenkov")));
  const score = searchScorer("larkin")!;
  assert.ok(
    score(["046"], ["Shane Larkin"])! < score(["001"], ["Shanelarkin"])!,
  );
  assert.equal(searchScorer("269")!(["269"], ["Kostas Sloukas"]), 0);
});

test("search tab: packs, filters, counts and ranking", async () => {
  const { findStickers, isPackInput, stickerState } =
    await import("../src/stickerSearch");
  const album = findAlbum("fifa-world-cup-2026")!;
  // A single code or a name is a search; two or more copies are a pack.
  assert.equal(isPackInput(album, "ARG 17"), false);
  assert.equal(isPackInput(album, "messi"), false);
  assert.equal(isPackInput(album, "ARG 17 ARG 18"), true);
  assert.equal(isPackInput(album, "ARG 17x2"), true);
  assert.equal(isPackInput(album, "ARG 1-5"), true);
  assert.equal(isPackInput(album, "ARG 17 999"), false);

  const stock = { "ARG 17": 1, "ARG 18": 3 };
  // "arg 1" means the code ARG 1, never ARG 17 (whole code parts only).
  const one = findStickers(album, stock, "arg 1", "all", 100);
  assert.equal(one.rows[0]?.code, "ARG 1");
  assert.ok(!one.rows.some((st) => st.code === "ARG 17"));
  const arg = findStickers(album, stock, "arg", "all", 100);
  assert.ok(arg.rows.some((st) => st.code === "ARG 17"));
  assert.equal(arg.counts.all, arg.total);
  // Three copies are two duplicates, the number shown across the app.
  assert.equal(arg.counts.duplicates, 2);
  assert.equal(arg.counts.missing, arg.counts.all - 2);

  const doubles = findStickers(album, stock, "arg", "duplicates", 100);
  assert.deepEqual(
    doubles.rows.map((st) => st.code),
    ["ARG 18"],
  );
  // Greeklish and accents meet the printed name.
  assert.equal(
    findStickers(album, stock, "μέσι", "all", 5).rows[0]?.code,
    "ARG 17",
  );

  // An empty query browses the whole album in order, so filters work alone.
  const missing = findStickers(album, stock, "", "missing", 3);
  assert.equal(missing.total, album.codes.length - 2);
  assert.equal(missing.rows.length, 3);
  assert.equal(missing.hidden, missing.total - 3);
  assert.equal(missing.rows[0]?.code, album.codes[0]);

  assert.equal(stickerState(0), "missing");
  assert.equal(stickerState(1), "owned");
  assert.equal(stickerState(4), "duplicate");
});

test("simple modes never invent owned, missing or duplicate state", async () => {
  const { mergeToFull, needsCode, spareQuantities, stockFromDuplicates } =
    await import("../src/domain");
  const euro = album("euroleague-2026-27");
  // Duplicates-only: S250 x2 spares + SR250; unlisted stays unknown.
  const dupStock = stockFromDuplicates(
    euro,
    { "001": 1 },
    {
      "486": 2,
      "506": 1,
    },
  );
  assert.deepEqual(spareQuantities(dupStock), { "486": 2, "506": 1 });
  assert.equal(dupStock["001"], 1); // hidden owned row survives round trip
  assert.equal(
    needsCode({ stock: dupStock, mode: "duplicates" }, "002"),
    false,
  );
  assert.equal(
    needsCode({ stock: dupStock, mode: "duplicates" }, "486"),
    false,
  );
  // Missing-only: only listed codes are needed; nothing is owned/duplicate.
  const missing = ["250", "486", "506"];
  assert.equal(needsCode({ stock: {}, mode: "missing", missing }, "486"), true);
  assert.equal(
    needsCode({ stock: {}, mode: "missing", missing }, "002"),
    false,
  );
  assert.equal(
    needsCode({ stock: dupStock, mode: "missing", missing }, "486"),
    false,
  );
  // Share lists carry no completion % and no false sections.
  const dupShare = shareList(euro, dupStock, "el", undefined, "duplicates");
  assert.match(dupShare, /Μόνο διπλά/);
  assert.match(dupShare, /\(0 κωδικοί, 0 διπλά αντίτυπα\): κανένα/);
  assert.doesNotMatch(dupShare, /\bSR?\d/);
  assert.doesNotMatch(dupShare, /%|Μου λείπουν/);
  const missShare = shareList(euro, {}, "en", undefined, "missing", missing);
  assert.match(
    missShare,
    /^Help me find .*[^]*Only these are missing \(1\): 250$/,
  );
  assert.doesNotMatch(missShare, /%|Duplicates/);
  // Search counts respect the mode.
  const { findStickers } = await import("../src/stickerSearch");
  assert.equal(
    findStickers(euro, dupStock, "", "missing", 5, "duplicates").counts.missing,
    0,
  );
  assert.equal(
    findStickers(euro, {}, "", "missing", 5, "missing", missing).counts.missing,
    3,
  );
  assert.equal(
    findStickers(euro, {}, "", "duplicates", 5, "missing", missing).counts
      .duplicates,
    0,
  );
  // One-way reciprocal matches.
  const dupSide = { mode: "duplicates" as const };
  const missSide = { mode: "missing" as const, missing };
  assert.deepEqual(
    reciprocal(
      dupStock,
      {},
      undefined,
      undefined,
      dupSide,
      missSide,
    ).give.sort(),
    ["486", "506"],
  );
  assert.deepEqual(
    reciprocal(dupStock, {}, undefined, undefined, dupSide, missSide).receive,
    [],
  );
  assert.deepEqual(
    reciprocal(
      {},
      dupStock,
      undefined,
      undefined,
      missSide,
      dupSide,
    ).receive.sort(),
    ["486", "506"],
  );
  // Explicit merge assumptions only.
  const mergedDup = mergeToFull(euro, dupStock, [], "duplicates");
  assert.equal(mergedDup["486"], 3);
  assert.equal(mergedDup["002"], undefined);
  const mergedMiss = mergeToFull(euro, dupStock, missing, "missing");
  assert.equal(mergedMiss["002"], 1);
  assert.equal(mergedMiss["250"], undefined);
  assert.equal(mergedMiss["486"], 3); // prior spares kept
});

test("simple offers use both lists and respect listed needs", async () => {
  const euro = album("euroleague-2026-27");
  const card = parseCard(euro, {
    id: "11111111-1111-4111-8111-111111111111",
    alias: "bea",
    avatar: null,
    area: null,
    band: null,
    reputation: {
      rating: null,
      ratings: 0,
      completed: 0,
      cancelled: 0,
      newCollector: true,
      verified: false,
    },
    duplicates: [{ code: "486", available: 2 }],
    missing: ["250"],
    mode: "missing",
  });
  // No declared need on my side yet.
  const options = offer(euro, { "250": 2 }, card, "duplicates", []);
  assert.deepEqual(options.give, [{ code: "250", max: 1 }]);
  assert.deepEqual(options.receive, []);
  const both = offer(euro, { "250": 2 }, card, "duplicates", ["486"]);
  assert.deepEqual(both.give, options.give);
  assert.deepEqual(both.receive, [{ code: "486", max: 2 }]);
  assert.deepEqual(offer(euro, { "250": 2 }, card, "missing", ["486"]), both);
});

test("filling the album preserves simple duplicates and missing lists", async () => {
  const { fillAlbum, mergeToFull, spareQuantities, stockFromDuplicates } =
    await import("../src/domain");
  const euro = album("euroleague-2026-27");
  // Duplicates-only: 3 codes with quantities.
  const dupStock = stockFromDuplicates(
    euro,
    {},
    {
      "001": 1,
      "002": 2,
      "486": 1, // S250
    },
  );
  // Add a different sticker in the full album: duplicates unchanged.
  const addedOther = fillAlbum(euro, dupStock, [], "duplicates", ["003"]);
  assert.equal(addedOther["003"], 1);
  assert.deepEqual(spareQuantities(addedOther), {
    "001": 1,
    "002": 2,
    "486": 1,
  });
  // Add the same sticker: exactly one more spare, no double-counting.
  const addedSame = fillAlbum(euro, dupStock, [], "duplicates", ["002"]);
  assert.equal(addedSame["002"], 4);
  assert.equal(spareQuantities(addedSame)["002"], 3);
  assert.equal(spareQuantities(addedSame)["001"], 1);
  // Merge itself is idempotent.
  assert.deepEqual(mergeToFull(euro, addedOther, [], "full"), addedOther);
  // Missing-only with a preserved duplicate, then fill the album.
  const missStock = stockFromDuplicates(euro, {}, { "010": 2 });
  const missing = ["001", "002", "486"];
  const filled = fillAlbum(euro, missStock, missing, "missing", ["001"]);
  assert.equal(filled["001"], 1); // added: no longer missing
  assert.equal(filled["002"], undefined); // other missing preserved
  assert.equal(filled["486"], undefined); // S250 still missing
  assert.equal(spareQuantities(filled)["010"], 2); // duplicates preserved
  assert.equal(filled["003"], 1); // unlisted assumed owned on merge
  const filledExtra = fillAlbum(euro, missStock, missing, "missing", ["486"]);
  assert.equal(filledExtra["486"], 1);
  assert.equal(filledExtra["001"], undefined);
});

test("quick search preserves server order and excludes outgoing-only offers", () => {
  const match = {
    id: "a",
    alias: "Atlas",
    pairs: 8,
    giveTotal: 9,
    receiveTotal: 8,
    area: null,
    band: 0 as const,
    give: ["A", "B", "C"],
    receive: ["D", "E", "F"],
  };
  const list = [
    { ...match, receive: [] },
    match,
    { ...match, id: "b", give: [] },
    { ...match, id: "c" },
    { ...match, id: "d" },
  ];
  assert.deepEqual(
    quickMatches(list).map((m) => m.id),
    ["a", "b", "c"],
  );
  assert.equal(quickMatches(list)[0]?.pairs, 8);
});
test("bell panel fits narrow and rotated viewports and follows the desktop anchor", () => {
  for (const [w, h] of [
    [320, 640],
    [390, 844],
    [844, 320],
    [1280, 800],
  ] as const) {
    const panel = notificationLayout(w, h, { top: 72, right: 86 });
    assert.ok(panel.right >= 12 && panel.right + panel.width <= w - 12);
    assert.ok(panel.top >= 12 && panel.top + panel.maxHeight <= h - 12);
    assert.equal(panel.right, w < 400 ? 12 : 86);
  }
});

import { parseSnapshot, parseRevision } from "../src/inventoryParse";
import { parseFollows } from "../src/albumFollowsParse";
import { parseProfile } from "../src/profileParse";
import { parseMatches } from "../src/matchingParse";
test("RPC parsers reject malformed results and crossed owners", () => {
  assert.equal(parseRevision(2, 3), 3);
  for (const value of [2, 4, "3", null])
    assert.throws(() => parseRevision(2, value));
  assert.throws(() =>
    parseSnapshot("a", { owner: "a", revision: 0, library: {}, modes: false }),
  );
  const shelf = { owner: "a", revision: 1, ids: [] };
  assert.deepEqual(parseFollows("a", shelf).ids, []);
  assert.throws(() => parseFollows("b", shelf));
  assert.throws(() => parseFollows("a", { ...shelf, ids: [1] }));
  const profile = {
    alias: null,
    language: "el",
    area: null,
    avatar: null,
    termsAccepted: true,
    emailVerified: false,
  };
  assert.deepEqual(parseProfile(profile), profile);
  for (const bad of [
    { avatar: ["a01"] },
    { area: 123 },
    { emailVerified: "true" },
  ])
    assert.throws(() => parseProfile({ ...profile, ...bad }));
  const list = { hasArea: true, matches: [] };
  const edition = album("hoops-demo");
  assert.deepEqual(parseMatches(list, edition), list);
  assert.throws(() => parseMatches({ ...list, matches: [{}] }, edition));
  // A list previews three codes a side; the totals say how many there are.
  const id = "20000000-0000-4000-8000-000000000002";
  const [a1, a2, a3, a4, a5] = edition.codes;
  const row = {
    id,
    alias: "Titan",
    area: null,
    band: null,
    pairs: 4,
    giveTotal: 5,
    receiveTotal: 4,
    give: [a1, a2, a3],
    receive: [a1, a2, a3],
  };
  const read = (match: object, one?: string) =>
    parseMatches({ hasArea: true, matches: [match] }, edition, one);
  assert.deepEqual(read(row).matches, [row]);
  const opened = {
    ...row,
    give: [a1, a2, a3, a4, a5],
    receive: [a1, a2, a3, a4],
  };
  assert.deepEqual(read(opened, id).matches, [opened]);
  for (const bad of [undefined, 2, 0, -1, 1.5, "5", 10000])
    assert.throws(() => read({ ...row, giveTotal: bad }), String(bad));
  assert.throws(() => read({ ...opened, giveTotal: 4 }, id));
});

test("auth errors expose only recognized messages", () => {
  for (const [code, key] of Object.entries({
    invalid_credentials: "credentials",
    email_not_confirmed: "unconfirmed",
    otp_expired: "code",
    weak_password: "weakPassword",
    email_address_invalid: "email",
    over_request_rate_limit: "rateLimit",
    over_email_send_rate_limit: "rateLimit",
    user_already_exists: "failure",
    unknown: "failure",
  }))
    assert.equal(parseAuthError({ code }), key);
  assert.equal(parseAuthError({ status: 429 }), "rateLimit");
  assert.equal(parseAuthError({ status: 0 }), "offline");
  assert.equal(parseAuthError({ name: "AuthRetryableFetchError" }), "offline");
  for (const error of [
    null,
    undefined,
    42,
    "otp_expired",
    [],
    {},
    { code: [], status: "429", name: 0 },
    { name: "AuthRetryableFetchError", status: 503 },
    new Error("invalid_credentials"),
  ])
    assert.equal(parseAuthError(error), "failure");
});

test("tile taps queued during a save add up on the latest collection", () => {
  const album = findAlbum("fifa-world-cup-2026")!;
  const tap =
    (code: string, delta: 1 | -1) =>
    (c: Parameters<typeof adjustCollection>[1]) =>
      adjustCollection(album, c, [code], delta, "rest");
  const empty = { library: {}, modes: {}, missing: {} };
  // Full album: three quick +1 taps are three copies, not one.
  const full = [tap("FWC 5", 1), tap("FWC 5", 1), tap("FWC 5", 1)].reduce(
    (c, edit) => edit(c),
    empty as Parameters<typeof adjustCollection>[1],
  );
  assert.deepEqual(full.library[album.id], { "FWC 5": 3 });
  assert.equal(tap("FWC 5", -1)(full).library[album.id]?.["FWC 5"], 2);
  // A minus past zero is refused; the queue skips that edit.
  assert.throws(() => tap("FWC 6", -1)(full));
  // Duplicates list: taps add spares; the album copy stays after the last one.
  const dupes = {
    library: { [album.id]: { "FWC 3": 2 } },
    modes: { [album.id]: "duplicates" as const },
    missing: {},
  };
  const twice = tap("FWC 3", 1)(dupes);
  assert.equal(twice.modes[album.id], "duplicates");
  assert.equal(twice.library[album.id]?.["FWC 3"], 3);
  assert.equal(tap("FWC 3", -1)(twice).library[album.id]?.["FWC 3"], 2);
  assert.equal(
    tap("FWC 3", -1)(tap("FWC 3", -1)(twice)).library[album.id]?.["FWC 3"],
    1,
  );
  // Missing list: plus means found. The code leaves the list with one copy, a
  // second plus is a spare, and taking the only copy back lists it again.
  const missing = {
    library: {},
    modes: { [album.id]: "missing" as const },
    missing: { [album.id]: ["FWC 3", "FWC 4"] },
  };
  const found = tap("FWC 3", 1)(missing);
  assert.deepEqual(found.missing[album.id], ["FWC 4"]);
  assert.deepEqual(found.library[album.id], { "FWC 3": 1 });
  assert.equal(found.modes[album.id], "missing");
  const spare = tap("FWC 3", 1)(found);
  assert.deepEqual(spare.library[album.id], { "FWC 3": 2 });
  const back = tap("FWC 3", -1)(tap("FWC 3", -1)(spare));
  assert.deepEqual(back.library[album.id], {});
  assert.deepEqual(back.missing[album.id], ["FWC 3", "FWC 4"]);
  assert.throws(() => tap("FWC 3", -1)(back));
  // An unlisted code was never said to be missing: it is simply recorded.
  assert.deepEqual(tap("FWC 9", 1)(missing).library[album.id], { "FWC 9": 1 });
  assert.deepEqual(tap("FWC 9", 1)(missing).missing[album.id], [
    "FWC 3",
    "FWC 4",
  ]);
  // Filling the album takes a declared code off an older missing list.
  const declared = { ...full, missing: { [album.id]: ["FWC 3", "FWC 4"] } };
  assert.deepEqual(tap("FWC 3", 1)(declared).missing[album.id], ["FWC 4"]);
});

test("the first entry asks whether the rest is missing, and only then", () => {
  const album = findAlbum("fifa-world-cup-2026")!;
  const id = album.id;
  const empty = { library: {}, modes: {}, missing: {} };
  assert.equal(isFirstEntry(album, empty), true);
  assert.throws(() => adjustCollection(album, empty, ["MEX 1"], 1));
  const rest = adjustCollection(album, empty, ["MEX 1"], 1, "rest");
  assert.deepEqual(rest.library[id], { "MEX 1": 1 });
  assert.deepEqual(rest.modes, {});
  const only = adjustCollection(album, empty, ["MEX 1"], 1, "only");
  assert.deepEqual(only.library[id], { "MEX 1": 1 });
  assert.deepEqual(only.modes, { [id]: "duplicates" });
  // No second question, and the first copy is never a spare.
  const next = adjustCollection(album, only, ["MEX 2", "MEX 1"], 1);
  assert.deepEqual(next.library[id], { "MEX 1": 2, "MEX 2": 1 });
  assert.deepEqual(next.modes, only.modes);
  for (const begun of [
    rest,
    only,
    { ...empty, missing: { [id]: ["MEX 1"] } },
    { ...empty, modes: { [id]: "missing" as const } },
  ])
    assert.equal(isFirstEntry(album, begun), false);
});

test("having the rest fills the base album and leaves Extra as recorded", () => {
  const euro = findAlbum("euroleague-2026-27")!;
  const next = haveTheRest(euro, { "001": 1, "005": 3, "469": 1 }, [
    "001",
    "233",
  ]);
  assert.equal(next["001"], undefined);
  assert.equal(next["233"], undefined);
  assert.equal(next["002"], 1);
  assert.equal(next["005"], 3);
  const summary = summarizeAlbum(euro, next);
  assert.equal(summary.base.missing, 2);
  assert.equal(summary.extra.owned, 1);
});

test("one added sticker is never a spare, whatever was recorded before", () => {
  const album = findAlbum("fifa-world-cup-2026")!;
  const id = album.id;
  type State = Parameters<typeof adjustCollection>[1];
  const add = (state: State, ...codes: string[]) =>
    adjustCollection(album, state, codes, 1, "rest");
  const list = (state: State, spares: Record<string, number>): State => {
    const saved = saveDuplicates(
      album,
      state.library[id] ?? {},
      state.modes[id] ?? "full",
      spares,
    );
    return {
      ...state,
      library: { ...state.library, [id]: saved.stock },
      modes: saved.mode === "full" ? {} : { [id]: saved.mode },
    };
  };
  const empty: State = { library: {}, modes: {}, missing: {} };
  const stock = (state: State) => state.library[id];

  // List first, album second: the reported case.
  const listed = list(empty, { "MEX 1": 1 });
  assert.equal(listed.modes[id], "duplicates");
  const filled = add(listed, "MEX 2");
  assert.deepEqual(stock(filled), { "MEX 1": 2, "MEX 2": 1 });
  // The rest still does not count as missing.
  assert.deepEqual(filled.modes, { [id]: "duplicates" });
  assert.deepEqual(stock(add(filled, "MEX 2")), { "MEX 1": 2, "MEX 2": 2 });
  assert.deepEqual(stock(add(listed, "MEX 2", "MEX 2", "MEX 1")), {
    "MEX 1": 3,
    "MEX 2": 2,
  });

  // Album first, list second: the album stays full.
  const album1 = add(empty, "MEX 2");
  const both = list(album1, { "MEX 1": 2 });
  assert.deepEqual(both.modes, {});
  assert.deepEqual(stock(both), { "MEX 2": 1, "MEX 1": 3 });
  // A duplicate of an owned sticker is one spare; unlisting keeps the copy.
  const spare = list(both, { "MEX 1": 2, "MEX 2": 1 });
  assert.deepEqual(stock(spare), { "MEX 2": 2, "MEX 1": 3 });
  assert.deepEqual(stock(list(spare, {})), { "MEX 2": 1, "MEX 1": 1 });

  // Saved before this rule: a single copy hidden behind a duplicates list.
  const hidden: State = {
    library: { [id]: { "MEX 1": 2, "MEX 2": 1, "MEX 3": 1 } },
    modes: { [id]: "duplicates" },
    missing: { [id]: ["MEX 2", "MEX 4"] },
  };
  const shown = add(hidden, "MEX 2");
  assert.deepEqual(stock(shown), { "MEX 1": 2, "MEX 2": 1, "MEX 3": 1 });
  assert.deepEqual(shown.modes, hidden.modes);
  assert.deepEqual(shown.missing[id], ["MEX 4"]);
  // Other albums keep their mode.
  const other: State = {
    ...listed,
    modes: { ...listed.modes, "euroleague-2026-27": "missing" },
  };
  assert.deepEqual(add(other, "MEX 2").modes, {
    [id]: "duplicates",
    "euroleague-2026-27": "missing",
  });
});

test("reset links carry a plausible token and map Auth refusals", () => {
  assert.equal(resetToken("a".repeat(56)), "a".repeat(56));
  assert.equal(
    resetToken("pkce_" + "0f".repeat(28)),
    "pkce_" + "0f".repeat(28),
  );
  for (const bad of [undefined, "", "short", "a b".repeat(10), "x".repeat(200)])
    assert.equal(resetToken(bad), null, String(bad));
  assert.equal(
    resetFailure({ code: "reset_link_invalid", status: 403 }),
    "expired",
  );
  assert.equal(resetFailure({ code: "otp_expired", status: 403 }), "expired");
  assert.equal(
    resetFailure({ code: "same_password", status: 422 }),
    "samePassword",
  );
  assert.equal(
    resetFailure({ code: "weak_password", status: 422 }),
    "weakPassword",
  );
  assert.equal(resetFailure({ status: 429 }), "rateLimit");
  assert.equal(resetFailure({ status: 0 }), "offline");
  assert.equal(resetFailure({ status: 500 }), "failure");
});

test("usernames refuse spaces, other scripts and other symbols", () => {
  for (const name of [
    "Νίκος",
    "nikoς",
    "ἄλφα",
    "Dimitris A",
    "Nikоs",
    "PAO!13",
  ])
    assert.equal(hasRefusedCharacter(name), true, name);
  for (const name of ["", "nikos_7", "Ana-María", "DimitrisA", "D.A", "Zoë"])
    assert.equal(hasRefusedCharacter(name), false, name);
});

test("misspelt email providers get a suggestion, real ones do not", () => {
  for (const [typed, meant] of [
    ["a.b@gmial.com", "a.b@gmail.com"],
    ["A@Gmail.con", "A@gmail.com"],
    ["a@gmail.gr", "a@gmail.com"],
    ["a@gmail", "a@gmail.com"],
    ["a@hotmial.gr", "a@hotmail.gr"],
    ["a@yahho.co.uk", "a@yahoo.co.uk"],
    ["a@outlok.com.gr", "a@outlook.com.gr"],
  ] as const)
    assert.equal(suggestEmail(typed), meant);
  for (const real of [
    "a@gmail.com",
    "a@GMAIL.com",
    "a@ymail.com",
    "a@mail.com",
    "a@hotmail.gr",
    "a@yahoo.gr",
    "a@yahoo.co.uk",
    "a@outlook.com.gr",
    "a@otenet.gr",
    "gmial.com",
    "",
  ])
    assert.equal(suggestEmail(real), null, real);
});

test("texts keep one spelling and one wording for the same action", () => {
  // Each was found side by side with the form the app uses now.
  const retired =
    /[Κκ]αταχώρησ|ακόμη|MiB|Δοκιμή ξανά|Νέα προσπάθεια|Ξαναδοκίμασε|διπλότυπ|συντονιστής|μεγαλύτερο.*community|biggest/;
  for (const file of readdirSync("src").filter((f) => /copy\.ts$/i.test(f)))
    for (const line of readFileSync("src/" + file, "utf8").split("\n"))
      if (file !== "legalCopy.ts") assert.doesNotMatch(line, retired, file);
});
