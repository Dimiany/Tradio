import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { database } from "./database";
import { migrations, fixtures } from "./migrations";
import { displayCode, reciprocal, shelf, type Stock } from "../src/domain";
import type { CollectorMatch } from "../src/matching";

// The opt-in matching that installed clients still call.
type MatchList = {
  maxBand: number | null;
  matches: Omit<CollectorMatch, "area">[];
};
import { areaCodes, countries, countryOf } from "../src/areas";

test("collectors can save a city or a country from migration 001300", async (t) => {
  const db = await database(t);
  const id = "50000000-0000-4000-8000-000000000005";
  await db.exec(`insert into auth.users values ('${id}','{"adult":true}')`);
  await db.exec(`set role authenticated;set request.jwt.claim.sub='${id}'`);
  const save = async (area: string) =>
    (
      await db.query<{ p: { area: string } }>(
        "select public.save_collector_profile('Nomad','en',$1::text,true) as p",
        [area],
      )
    ).rows[0]?.p.area;
  assert.equal(await save("thessaloniki"), "thessaloniki");
  assert.equal(await save("cy"), "cy");
  assert.equal(await save("limassol"), "limassol");
  assert.equal(await save("fr"), "fr");
  assert.equal(await save("fr_paris"), "fr_paris");
  await assert.rejects(save("atlantis"), /foreign key/);
  await db.exec("reset role");
  // Cities match themselves; a country alone has no distance band.
  const areas = await db.query<{ code: string; country: string }>(
    "select code,country from private.areas",
  );
  assert.deepEqual(areas.rows.map((r) => r.code).sort(), [...areaCodes].sort());
  for (const area of areas.rows)
    assert.equal(area.country, countryOf(area.code), area.code);
  const bands = await db.query<{ from_area: string }>(
    "select from_area from private.area_bands where from_area=to_area and band=0",
  );
  assert.deepEqual(
    bands.rows.map((r) => r.from_area).sort(),
    countries.flatMap((c) => c.cities).sort(),
  );
  assert.deepEqual(
    (
      await db.query(
        "select to_area,band from private.area_bands where from_area in ('limassol','cy') order by 1",
      )
    ).rows,
    [{ to_area: "limassol", band: 0 }],
  );
});

test("collector agent catalogue returns printed codes and only the active caller's shelf", async (t) => {
  const db = await database(t);
  const first = "10000000-0000-4000-8000-000000000001";
  const second = "20000000-0000-4000-8000-000000000002";
  const third = "30000000-0000-4000-8000-000000000003";
  await db.exec(`insert into auth.users values ('${first}','{}'), ('${second}','{}'), ('${third}','{}');
    update private.profiles set active=false where user_id='${third}';`);
  const catalogue = (owner: string, album: string | null = null) =>
    db.query<{
      data: {
        albums: { id: string }[];
        album: { codes: { code: string; printed: string | null }[] } | null;
      };
    }>("select public.collector_agent_catalogue($1,$2) as data", [
      owner,
      album,
    ]);
  const asUser = (id: string) =>
    db.exec(
      `reset role; set role authenticated; set request.jwt.claim.sub='${id}'`,
    );
  await db.exec("set role anon");
  await assert.rejects(catalogue(first), /permission denied/);
  await asUser(first);
  await db.query(
    "select public.album_follows($1, array['euroleague-2026-27'])",
    [first],
  );
  const context = (await catalogue(first, "euroleague-2026-27")).rows[0]?.data;
  assert.deepEqual(
    context?.albums.map(({ id }) => id),
    ["euroleague-2026-27"],
  );
  const codes = context?.album?.codes ?? [];
  const album = shelf.find(({ id }) => id === "euroleague-2026-27")!;
  assert.deepEqual(
    codes.map(({ code, printed }) => printed ?? code),
    album.codes.map((code) => displayCode(album, code)),
  );
  assert.equal(codes.filter(({ printed }) => printed === null).length, 468);
  assert.equal(codes.filter(({ printed }) => printed !== null).length, 40);
  assert.equal(codes.find(({ code }) => code === "469")?.printed, "S233");
  assert.equal(codes.find(({ code }) => code === "508")?.printed, "SR252");
  await assert.rejects(catalogue(first, "hoops-demo"), /Album unavailable/);
  await asUser(second);
  await assert.rejects(catalogue(first), /Active account required/);
  assert.deepEqual((await catalogue(second)).rows[0]?.data, {
    albums: [],
    album: null,
  });
  await asUser(third);
  await assert.rejects(catalogue(third), /Active account required/);
});

test("sign-up needs no age declaration from migration 001400", async (t) => {
  const db = await database(t);
  const plain = "60000000-0000-4000-8000-000000000006",
    empty = "70000000-0000-4000-8000-000000000007",
    legacy = "80000000-0000-4000-8000-000000000008";
  // Google sends no metadata; email sign-ups send language and terms; older
  // clients still send adult=true, which is ignored.
  await db.exec(`insert into auth.users values ('${plain}',null)`);
  await db.exec(
    `insert into auth.users values ('${empty}','{"language":"el","terms":1}')`,
  );
  await db.exec(`insert into auth.users values ('${legacy}','{"adult":true}')`);
  const rows = (
    await db.query<{
      user_id: string;
      language: string;
      adult: boolean;
      joined: boolean;
      terms: number | null;
    }>(
      `select user_id,language,adult_attested_at is not null adult,
        (private.reputation(user_id)->>'joinedAt') is not null joined,terms_version terms
       from private.profiles where user_id in ('${plain}','${empty}','${legacy}')
       order by user_id`,
    )
  ).rows;
  assert.deepEqual(rows, [
    { user_id: plain, language: "en", adult: false, joined: true, terms: null },
    { user_id: empty, language: "el", adult: false, joined: true, terms: 1 },
    {
      user_id: legacy,
      language: "en",
      adult: false,
      joined: true,
      terms: null,
    },
  ]);
});

test("migration isolates identities, limits privileges and records area withdrawal", async (t) => {
  const db = await database(t);
  const run = (s: string) => db.exec(s);
  const rows = async (s: string) => (await db.query(s)).rows;
  const one = "10000000-0000-4000-8000-000000000001",
    two = "20000000-0000-4000-8000-000000000002",
    three = "30000000-0000-4000-8000-000000000003";
  for (const id of [one, two, three])
    await run(`insert into auth.users values ('${id}','{"adult":true}')`);
  const asUser = async (id: string) =>
    run(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`);
  await run("set role anon");
  await assert.rejects(
    run("select public.inventory_snapshot()"),
    /permission denied/,
  );
  await assert.rejects(
    run("select public.collector_profile()"),
    /permission denied/,
  );
  await assert.rejects(
    run("select * from private.profiles"),
    /permission denied/,
  );
  await asUser(one);
  const commit = (id: string, revision: number, changes: unknown[]) =>
    db.query("select public.commit_inventory($1,$2,$3::jsonb)", [
      id,
      revision,
      JSON.stringify(changes),
    ]);
  const item = { edition: "fixture-special", code: "001", quantity: 2 };
  await assert.rejects(commit(two, 0, [item]), /Wrong session/);
  await assert.rejects(
    commit(one, 0, [item, { ...item, code: "invalid" }]),
    /Invalid sticker/,
  );
  await assert.rejects(commit(one, 0, [item, item]), /Duplicate/);
  await assert.rejects(
    commit(one, 0, [{ ...item, quantity: -1 }]),
    /Invalid sticker/,
  );
  assert.deepEqual(await rows("select * from private.inventory"), []);
  await commit(one, 0, [item, { ...item, code: "1" }]);
  await assert.rejects(commit(one, 0, [item]), /Stale/);
  await assert.rejects(
    run("delete from private.inventory"),
    /permission denied/,
  );
  await assert.rejects(
    run("update public.inventory_versions set revision=8"),
    /permission denied/,
  );
  await commit(one, 1, [{ ...item, code: "1", quantity: 0 }]);
  await run("reset role;update private.inventory set reserved=1");
  await asUser(one);
  await assert.rejects(
    commit(one, 2, [{ ...item, quantity: 1 }]),
    /check constraint/,
  );
  await assert.rejects(commit(one, 2, [{ ...item, quantity: 0 }]), /reserved/);
  assert.deepEqual(await rows("select public.inventory_snapshot() as data"), [
    {
      data: {
        owner: one,
        revision: 2,
        library: { "fixture-special": { "001": 2 } },
        modes: {},
        missing: {},
      },
    },
  ]);
  await run("select public.save_collector_profile('Aster','el','athens',true)");
  await assert.rejects(
    run("select public.save_collector_profile('Other','en','piraeus',false)"),
    /consent/,
  );
  await assert.rejects(
    run("select public.save_collector_profile('Other','en','unknown',true)"),
    /foreign key/,
  );
  await assert.rejects(
    run("update private.profiles set active=true"),
    /permission denied/,
  );
  await assert.rejects(
    run(
      `insert into private.profile_locations(user_id,area) values ('${two}','athens')`,
    ),
    /row-level security/,
  );
  for (const id of [two, three]) {
    await asUser(id);
    assert.deepEqual(await rows("select * from private.inventory"), []);
    assert.deepEqual(await rows("select * from public.inventory_versions"), []);
    assert.deepEqual(await rows("select user_id from private.profiles"), [
      { user_id: id },
    ]);
    assert.deepEqual(await rows("select * from private.profile_locations"), []);
    await run(`delete from private.profile_locations where user_id='${one}'`);
    await assert.rejects(
      run("select public.save_collector_profile('aster','en',null,false)"),
      /unique/,
    );
  }
  await asUser(one);
  assert.deepEqual(await rows("select public.collector_profile() as profile"), [
    {
      profile: {
        alias: "Aster",
        language: "el",
        area: "athens",
        avatar: null,
        termsAccepted: false,
        emailVerified: false,
      },
    },
  ]);
  await run("select public.save_collector_profile('Aster','el',null,false)");
  assert.deepEqual(await rows("select * from private.profile_locations"), []);
  await run("reset role");
  assert.deepEqual(
    await rows(
      "select granted from private.location_events order by recorded_at, granted desc",
    ),
    [{ granted: true }, { granted: false }],
  );
  await run("update private.profiles set active=false");
  await asUser(one);
  await assert.rejects(commit(one, 2, [item]), /Inactive/);
  assert.deepEqual(await rows("select * from private.profiles"), []);
  await assert.rejects(
    run("select public.save_collector_profile('Aster','el',null,false)"),
    /Inactive/,
  );
});

test("matching keeps reciprocal offers private and agrees with the TypeScript reference", async (t) => {
  const db = await database(t);
  const run = (sql: string) => db.exec(sql);
  const query = <T = unknown>(sql: string, args: unknown[] = []) =>
    db.query<{ data: T }>(sql, args);
  const user = (index: number) =>
    "10000000-0000-4000-8000-" + String(index).padStart(12, "0");
  const [viewer, neighbor, outsider] = [user(1), user(2), user(3)];
  const asUser = (id: string) =>
    run(
      `reset role; set role authenticated; set request.jwt.claim.sub='${id}'`,
    );
  const find = async (
    id: string,
    edition = "fixture-special",
    match: string | null = null,
  ) =>
    (
      await query<MatchList>(
        "select public.collector_matches($1,$2,$3) as data",
        [id, edition, match],
      )
    ).rows[0]!.data;
  const configure = (id: string, band: number | null) =>
    query("select public.save_match_settings($1,'fixture-special',$2)", [
      id,
      band,
    ]);
  const profile = (alias: string, area: string | null) =>
    query(
      "select public.save_collector_profile($1,'en',$2::text,$2 is not null)",
      [alias, area],
    );
  await run("set role anon");
  await assert.rejects(find(viewer), /permission denied/);
  await run("reset role");
  for (const id of [viewer, neighbor, outsider])
    await query("insert into auth.users values ($1,'{\"adult\":true}')", [id]);
  await asUser(viewer);
  await assert.rejects(find(neighbor), /Wrong or inactive session/);
  await assert.rejects(configure(viewer, 0), /alias and a swap area/);
  await profile("Aster", "athens");
  assert.equal((await find(viewer)).maxBand, null);
  await configure(viewer, 0);
  const edit = (id: string, revision: number, stock: Stock) =>
    query("select public.commit_inventory($1,$2,$3::jsonb)", [
      id,
      revision,
      JSON.stringify(
        Object.entries(stock).map(([code, quantity]) => ({
          edition: "fixture-special",
          code,
          quantity,
        })),
      ),
    ]);
  await edit(viewer, 0, { "001": 2, A1: 9, A2: 2 });
  await asUser(neighbor);
  await profile("Bee", "piraeus");
  await edit(neighbor, 0, { "1": 2, B1: 2, B2: 2 });
  await configure(neighbor, 0);
  assert.deepEqual((await find(neighbor)).matches, []);
  await configure(neighbor, 2);
  assert.deepEqual((await find(neighbor)).matches, []);
  await asUser(viewer);
  await configure(viewer, 2);
  await run(`
    reset role;
    update private.inventory set reserved=1 where user_id='${viewer}' and code='A2';
    insert into private.incoming_claims values ('${viewer}','fixture-special','B2'),('${neighbor}','fixture-special','A1');
  `);
  await asUser(viewer);
  const [card] = (await find(viewer)).matches;
  assert.ok(card);
  assert.ok(card.id !== neighbor);
  assert.deepEqual(card, {
    id: card.id,
    alias: "Bee",
    band: 2,
    pairs: 1,
    give: ["001"],
    receive: ["1"],
  });
  assert.deepEqual(
    (await find(viewer, "fixture-special", card.id)).matches[0]?.receive,
    ["1", "B1"],
  );
  assert.deepEqual((await find(viewer, "fixture-hoops")).matches, []);
  await asUser(outsider);
  assert.deepEqual(
    (await find(outsider, "fixture-special", card.id)).matches,
    [],
  );
  await assert.rejects(
    run("select * from private.match_settings"),
    /permission denied/,
  );
  await assert.rejects(
    run("select * from private.incoming_claims"),
    /permission denied/,
  );
  await assert.rejects(
    run("select * from private.collector_blocks"),
    /permission denied/,
  );
  await assert.rejects(
    run("select private.reciprocal_matches(null,null,null)"),
    /permission denied/,
  );
  await asUser(neighbor);
  await profile("Bee", null);
  await asUser(viewer);
  assert.deepEqual(
    (await find(viewer, "fixture-special", card.id)).matches,
    [],
  );
  await asUser(neighbor);
  await profile("Bee", "piraeus");
  assert.equal((await find(neighbor)).maxBand, null);
  await configure(neighbor, 2);
  await run(
    `reset role; update private.match_settings set confirmed_at=now()-interval '31 days' where user_id='${neighbor}'`,
  );
  await asUser(viewer);
  assert.deepEqual((await find(viewer)).matches, []);
  await asUser(neighbor);
  await edit(neighbor, 1, { "1": 3 });
  const [reverse] = (await find(neighbor)).matches;
  assert.ok(reverse);
  const block = async (actor: string, match: string) =>
    (
      await query<boolean>(
        "select public.block_collector_match($1,'fixture-special',$2) as data",
        [actor, match],
      )
    ).rows[0]!.data;
  assert.equal(await block(neighbor, reverse.id), true);
  assert.deepEqual((await find(neighbor)).matches, []);
  await asUser(viewer);
  assert.deepEqual((await find(viewer)).matches, []);

  await run("reset role");
  const hoops = fixtures.find((a) => a.id === "fixture-hoops");
  if (!hoops) throw Error("missing album");
  const edition = hoops.id;
  let seed = 1261;
  const random = (bound: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * bound);
  };
  const stockRows: object[] = [];
  const claims: object[] = [];
  const candidates = Array.from({ length: 31 }, (_, i) => {
    const id = i === 0 ? viewer : user(i + 10);
    const alias = "Collector" + i;
    const band = i % 2 === 0 ? 0 : 2;
    const age = i % 3;
    const stock: Record<string, number> = {};
    const reserved: Record<string, number> = {};
    const incoming = new Set<string>();
    for (const code of hoops.stickers.map((s) => s.code)) {
      const quantity = random(5);
      if (quantity > 1) {
        stock[code] = quantity - 1;
        const hold = random(quantity - 1);
        reserved[code] = hold;
        stockRows.push({ id, code, quantity: quantity - 1, reserved: hold });
      } else if (quantity === 0 && random(3) === 0) {
        incoming.add(code);
        claims.push({ id, code });
      }
    }
    return { id, alias, band, age, stock, reserved, incoming };
  });
  for (const c of candidates) {
    await query(
      "insert into auth.users values ($1,'{\"adult\":true}') on conflict do nothing",
      [c.id],
    );
    await query("update private.profiles set alias=$2 where user_id=$1", [
      c.id,
      c.alias,
    ]);
    await query(
      "insert into private.profile_locations(user_id,area) values ($1,$2) on conflict do nothing",
      [c.id, c.band === 0 ? "athens" : "piraeus"],
    );
  }
  await query(
    `insert into private.inventory(user_id,edition,code,quantity,reserved)
    select id,$1,code,quantity,reserved from jsonb_to_recordset($2::jsonb) as x(id uuid,code text,quantity int,reserved int)`,
    [edition, JSON.stringify(stockRows)],
  );
  await query(
    `insert into private.incoming_claims select id,$1,code
    from jsonb_to_recordset($2::jsonb) as x(id uuid,code text)`,
    [edition, JSON.stringify(claims)],
  );
  for (const c of candidates) {
    await query(
      `insert into private.match_settings
      values ($1,$2,2,date_trunc('day',now())-$3::int*interval '1 day')`,
      [c.id, edition, c.age],
    );
  }
  const [a, ...others] = candidates;
  assert.ok(a);
  const ranked = others
    .map((b) => ({ ...b, ...reciprocal(a.stock, b.stock, a, b) }))
    .filter((b) => b.pairs > 0)
    .sort(
      (a, b) =>
        b.pairs - a.pairs ||
        a.band - b.band ||
        a.age - b.age ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 20)
    .map(({ alias, band, pairs, give, receive }) => ({
      alias,
      band,
      pairs,
      give: give.sort().slice(0, Math.min(3, pairs)),
      receive: receive.sort().slice(0, Math.min(3, pairs)),
    }));
  await asUser(viewer);
  const result = await find(viewer, edition);
  assert.equal(result.matches.length, 20);
  assert.deepEqual(
    result.matches.map(({ id: _id, ...match }) => match),
    ranked,
  );
  await run("reset role; delete from private.match_requests");
  await asUser(viewer);
  for (let i = 0; i < 30; i++) await find(viewer, "fixture-special");
  await assert.rejects(find(viewer), /Match request limit/);
  await run(
    `reset role; update private.match_requests set requested_at=array[now()-interval '61 seconds']`,
  );
  await asUser(viewer);
  assert.equal((await find(viewer)).maxBand, 2);
});

test("usernames reject profanity and reserved names in Greek, Greeklish and English", async (t) => {
  const db = await database(t);
  const id = "40000000-0000-4000-8000-000000000004";
  await db.exec(`insert into auth.users values ('${id}','{"adult":true}')`);
  await db.exec(`set role authenticated; set request.jwt.claim.sub='${id}'`);
  const save = (alias: string) =>
    db.query("select public.save_collector_profile($1,'el',null::text,false)", [
      alias,
    ]);
  for (const alias of [
    "Fuck_you",
    "sh1tty",
    "ΜΑΛΆΚΑΣ",
    "μ α λ α κ α ς",
    "Malakas13",
    "gamwto",
    "Admin",
    "Moderator_Nikos",
    "Διαγραμμένος συλλέκτης",
    "Ass",
    "!!",
  ])
    // Greek words and spaces stop at the character rule first.
    await assert.rejects(
      save(alias),
      /Alias not allowed|Alias has a refused character/,
      alias,
    );
  for (const alias of ["Nikos", "Zoë_7", "Classic-Cards.1", "Grapes"])
    await save(alias);
  assert.equal(
    (await db.query<{ alias: string }>("select alias from private.profiles"))
      .rows[0]?.alias,
    "Grapes",
  );
});

test("new usernames refuse spaces and other scripts; saved ones stay until changed", async (t) => {
  const db = await database(t);
  const id = "40000000-0000-4000-8000-000000000005";
  await db.exec(`insert into auth.users values ('${id}','{"adult":true}')`);
  // A name saved before the rule.
  await db.exec("alter table private.profiles disable trigger check_alias");
  await db.query(
    "update private.profiles set alias='Γιώργος' where user_id=$1",
    [id],
  );
  await db.exec("alter table private.profiles enable trigger check_alias");
  await db.exec(`set role authenticated; set request.jwt.claim.sub='${id}'`);
  const save = (alias: string, area: string | null = null) =>
    db.query("select public.save_collector_profile($1,'el',$2::text,$3)", [
      alias,
      area,
      !!area,
    ]);
  // Unchanged Greek name: other fields still save.
  await save("Γιώργος", "gr");
  for (const alias of [
    "Νίκος",
    "nikoς",
    "ΆΡΗΣ_7",
    "ἄλφα",
    "Nikos P",
    "Nikos\u00a0P",
    "Nikоs", // Cyrillic о
    "PAO!13",
  ])
    await assert.rejects(save(alias), /Alias has a refused character/, alias);
  await save("Giorgos.P");
  await assert.rejects(save("Γιώργος"), /refused character/);
});

test("the database catalogue equals the client catalogue after all migrations", async (t) => {
  const db = await database(t, migrations());
  const { catalogue: all } = await import("../src/domain");
  const catalogue = all.filter((a) => a.status !== "demo");
  const rows = (
    await db.query<{
      edition: string;
      code: string;
      name: string | null;
      section: string | null;
      kind: string;
      team: string | null;
    }>(
      "select edition,code,name,section,kind,team from private.sticker_codes where edition in (select id from private.albums where status<>'retired') order by edition,position",
    )
  ).rows;
  const albumsRows = (
    await db.query<{ id: string; title_en: string; status: string }>(
      "select id,title_en,status from private.albums where status<>'retired' order by id",
    )
  ).rows;
  assert.deepEqual(
    albumsRows,
    [...catalogue]
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .map((a) => ({ id: a.id, title_en: a.en, status: a.status })),
  );
  const expected = [...catalogue]
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .flatMap((a) =>
      a.stickers.map((s) => ({
        edition: a.id,
        code: s.code,
        name: s.name || null,
        section: s.section || null,
        kind: s.kind,
        team: s.team || null,
      })),
    );
  assert.equal(rows.length, expected.length);
  assert.deepEqual(rows, expected);
  // Removing a code that collectors hold stops the generated seed.
  await assert.rejects(
    db.exec(
      "insert into private.sticker_codes(edition,code) values ('euroleague-2025-26','Z9');" +
        readFileSync(
          "supabase/migrations/20261217000200_catalogue_seed.sql",
          "utf8",
        ),
    ),
    /no longer lists/,
  );
});

test("demo retirement fails closed, preserves keys and leaves live RPCs working", async (t) => {
  const sql = migrations();
  const retirement = readFileSync(
    "supabase/migrations/20261217520000_retire_demo_albums.sql",
    "utf8",
  );
  const index = sql.indexOf(retirement);
  assert.ok(index > 0);
  const db = await database(t, sql.slice(0, index));
  const owner = "30000000-0000-4000-8000-000000000001";
  const partner = "30000000-0000-4000-8000-000000000002";
  const login = async (id: string) =>
    db.exec(
      `reset role; set role authenticated; set request.jwt.claim.sub='${id}'`,
    );
  for (const [id, alias] of [
    [owner, "ExampleOne"],
    [partner, "ExampleTwo"],
  ] as const) {
    await db.exec(
      `reset role; insert into auth.users(id,raw_user_meta_data) values ('${id}','{"terms":1}')`,
    );
    await login(id);
    await db.query(
      "select public.save_collector_profile($1,'en','athens',true)",
      [alias],
    );
  }
  await db.exec("reset role");
  const match = (
    await db.query<{ match_id: string }>(
      "select match_id from private.profiles where user_id=$1",
      [partner],
    )
  ).rows[0]!.match_id;
  const check = readFileSync("supabase/checks/retire_demo_albums.sql", "utf8");
  const counts = async () =>
    (await db.query<Record<string, unknown>>(check)).rows;
  const statuses = async () =>
    (
      await db.query<{ status: string }>(
        "select status from private.albums where id in ('hoops-demo','special-demo')",
      )
    ).rows.map((r) => r.status);
  await db.query(
    "insert into private.inventory(user_id,edition,code,quantity) values($1,'hoops-demo','1',1)",
    [owner],
  );
  assert.equal(Number((await counts())[0]?.holders), 1);
  await assert.rejects(
    db.exec(retirement),
    /Demo retirement blocked: inventory 1/,
  );
  assert.deepEqual(await statuses(), ["demo", "demo"]);
  await db.exec("update private.inventory set quantity=2,reserved=1");
  await assert.rejects(db.exec(retirement), /holds 1/);
  assert.equal(Number((await counts())[0]?.reserved), 1);
  assert.equal(Number((await counts())[0]?.holders), 1);
  await db.exec(
    "delete from private.inventory;insert into private.match_settings(user_id,edition,max_band) select user_id,'special-demo',0 from private.profile_locations",
  );
  await assert.rejects(db.exec(retirement), /settings 2/);
  await db.exec("delete from private.match_settings");
  await db.query(
    "insert into private.incoming_claims(receiver,edition,code) values($1,'special-demo','001')",
    [owner],
  );
  await assert.rejects(db.exec(retirement), /claims 1/);
  assert.equal(Number((await counts())[1]?.awaiting), 1);
  await db.exec("delete from private.incoming_claims");
  await db.query(
    `with proposal as (
    insert into private.trades(proposer,recipient,edition,expires_at)
      values ($1,$2,'hoops-demo',now()) returning id
    ) insert into private.trade_items(trade_id,edition,code,giver)
      select id,'hoops-demo','1',$1 from proposal`,
    [owner, partner],
  );
  await assert.rejects(db.exec(retirement), /lines 1, trades 1/);
  assert.equal(Number((await counts())[0]?.traders), 2);
  await db.exec("delete from private.trades");
  for (const row of await counts())
    for (const [key, value] of Object.entries(row))
      if (key !== "edition") assert.equal(Number(value), 0);
  for (const migration of sql.slice(index)) await db.exec(migration);
  assert.deepEqual(await statuses(), ["retired", "retired"]);
  assert.equal(
    (
      await db.query(
        "select code from private.sticker_codes where edition in ('hoops-demo','special-demo')",
      )
    ).rows.length,
    435,
  );
  const commit = (
    id: string,
    revision: number,
    edition: string,
    code: string,
  ) =>
    db.query("select public.commit_inventory($1,$2,$3::jsonb)", [
      id,
      revision,
      JSON.stringify([{ edition, code, quantity: 2 }]),
    ]);
  const enroll = (edition: string) =>
    db.query("select public.save_match_settings($1,$2,0::smallint)", [
      owner,
      edition,
    ]);
  const propose = (edition: string, give: string, receive: string) =>
    db.query(
      "select public.propose_trade($1,gen_random_uuid(),$2,$3,$4::jsonb,$5::jsonb)",
      [
        owner,
        edition,
        match,
        JSON.stringify([{ code: give, units: 1 }]),
        JSON.stringify([{ code: receive, units: 1 }]),
      ],
    );
  await login(owner);
  for (const [edition, code, other] of [
    ["hoops-demo", "1", "2"],
    ["special-demo", "001", "1"],
  ] as const) {
    await assert.rejects(commit(owner, 0, edition, code), /Retired edition/);
    await assert.rejects(enroll(edition), /Unknown edition/);
    await assert.rejects(
      db.query("select public.collector_matches($1,$2)", [owner, edition]),
      /Unknown edition/,
    );
    await assert.rejects(
      db.query("select public.search_collectors($1,$2)", [owner, edition]),
      /Unknown edition/,
    );
    await assert.rejects(
      db.query("select public.collector_card($1,$2,$3)", [
        owner,
        match,
        edition,
      ]),
      /Unknown edition/,
    );
    await assert.rejects(propose(edition, code, other), /Unknown sticker/);
  }
  let revision = 0;
  for (const [edition, code, other] of [
    ["fifa-world-cup-2026", "MEX 1", "MEX 2"],
    ["euroleague-2025-26", "001", "002"],
  ] as const) {
    await login(partner);
    await commit(partner, revision, edition, other);
    await login(owner);
    await commit(owner, revision++, edition, code);
    await enroll(edition);
    await propose(edition, code, other);
  }
});
test("public spare counts list any active collector with an unreserved spare, as counts only", async (t) => {
  const db = await database(t);
  const ids = Array.from(
    { length: 6 },
    (_, i) => "10000000-0000-4000-8000-00000000000" + i,
  );
  for (const id of ids)
    await db.query("insert into auth.users(id) values($1)", [id]);
  const edition = "euroleague-2025-26";
  await db.exec(`
 insert into private.inventory(user_id,edition,code,quantity,reserved)
 select user_id,'${edition}','001',3,1 from private.profiles;
 update private.profiles set active=false where user_id in ('${ids[4]}','${ids[5]}');
 update private.profiles set deleted_at=now() where user_id='${ids[5]}';
 update private.inventory set reserved=2 where user_id in ('${ids[2]}','${ids[3]}');
 insert into private.collector_blocks(blocker,blocked) values ('${ids[0]}','${ids[1]}');
 set role anon;`);
  const read = async (album = edition) =>
    (await db.query("select * from public.album_spares($1)", [album])).rows;
  // Two active collectors have an unreserved spare; reserved, inactive and
  // deleted holders are left out, and only counts come back.
  assert.deepEqual(await read(), [{ code: "001", collectors: 2, spares: 2 }]);
  await db.exec(
    `reset role; update private.profiles set active=false where user_id='${ids[1]}'; set role anon`,
  );
  // One collector is enough.
  assert.deepEqual(await read(), [{ code: "001", collectors: 1, spares: 1 }]);
  await db.exec(
    `reset role; update private.profiles set active=true where user_id='${ids[1]}'; update private.inventory set quantity=6 where user_id='${ids[2]}'; set role anon`,
  );
  const expected = [{ code: "001", collectors: 3, spares: 5 }];
  assert.deepEqual(await read(), expected);
  assert.deepEqual(Object.keys((await read())[0]!), [
    "code",
    "collectors",
    "spares",
  ]);
  assert.deepEqual(await read("unknown"), []);
  await db.exec(
    `reset role;set role authenticated;set request.jwt.claim.sub='${ids[0]}'`,
  );
  assert.deepEqual(await read(), expected);
  await db.exec(
    `reset role;update private.albums set status='retired' where id='${edition}';set role anon`,
  );
  assert.deepEqual(await read(), []);
});

test("simple modes match one-way and never expose false state", async (t) => {
  const db = await database(t);
  const dup = "11000000-0000-4000-8000-000000000011";
  const miss = "22000000-0000-4000-8000-000000000022";
  const query = <T extends Record<string, unknown> = Record<string, unknown>>(
    s: string,
    params: unknown[] = [],
  ) => db.query<T>(s, params as never[]);
  const asUser = (id: string) =>
    db.exec(
      `reset role;set role authenticated;set request.jwt.claim.sub='${id}'`,
    );
  for (const id of [dup, miss])
    await query("insert into auth.users values ($1,'{\"adult\":true}')", [id]);
  const setup = async (
    id: string,
    alias: string,
    stock: Stock,
    mode: string,
    missing: string[],
  ) => {
    await asUser(id);
    await query("select public.save_collector_profile($1,'en','athens',true)", [
      alias,
    ]);
    await query("select public.accept_terms($1::uuid,1)", [id]);
    await query("select public.commit_inventory($1::uuid,0,$2::jsonb)", [
      id,
      JSON.stringify(
        Object.entries(stock).map(([code, quantity]) => ({
          edition: "fixture-special",
          code,
          quantity,
        })),
      ),
    ]);
    await query("select public.commit_collection($1::uuid,1,$2::jsonb)", [
      id,
      JSON.stringify([{ edition: "fixture-special", mode, missing }]),
    ]);
    await query(
      "select public.save_match_settings($1::uuid,'fixture-special',0::smallint)",
      [id],
    );
  };
  await setup(dup, "Dup", { "001": 3 }, "duplicates", []);
  // A spare stays visible after editing needs. It cannot match an unlisted gap.
  await setup(miss, "Miss", { B1: 5 }, "missing", ["001"]);
  await asUser(dup);
  const matches = (
    await query<{ data: MatchList }>(
      "select public.collector_matches($1::uuid,'fixture-special') as data",
      [dup],
    )
  ).rows[0]!.data.matches;
  assert.equal(matches.length, 1);
  assert.deepEqual(matches[0]?.give, ["001"]);
  assert.deepEqual(matches[0]?.receive, []);
  const card = (
    await query<{ data: Record<string, unknown> }>(
      "select public.collector_card($1::uuid,$2::uuid,'fixture-special') as data",
      [dup, matches[0]!.id],
    )
  ).rows[0]!.data;
  assert.equal(card.mode, "missing");
  assert.deepEqual(card.duplicates, [{ code: "B1", available: 4 }]);
  assert.deepEqual(card.missing, ["001"]);
  const search = (
    await query<{ data: { results: Record<string, unknown>[] } }>(
      "select public.search_collectors($1::uuid,'fixture-special',0) as data",
      [dup],
    )
  ).rows[0]!.data.results;
  assert.equal(search[0]?.canGive, 1);
  assert.equal(search[0]?.canReceive, 0);
  await asUser(miss);
  const snapshot = (
    await query<{ data: Record<string, unknown> }>(
      "select public.inventory_snapshot() as data",
    )
  ).rows[0]!.data;
  assert.deepEqual(snapshot.modes, { "fixture-special": "missing" });
  assert.deepEqual(snapshot.missing, { "fixture-special": ["001"] });
});

test("commit_collection writes mode, list and stock under one revision", async (t) => {
  const db = await database(t);
  const me = "33000000-0000-4000-8000-000000000033";
  const other = "44000000-0000-4000-8000-000000000044";
  const query = <T extends Record<string, unknown> = Record<string, unknown>>(
    s: string,
    params: unknown[] = [],
  ) => db.query<T>(s, params as never[]);
  const asUser = (id: string) =>
    db.exec(
      `reset role;set role authenticated;set request.jwt.claim.sub='${id}'`,
    );
  for (const id of [me, other])
    await query("insert into auth.users values ($1,'{\"adult\":true}')", [id]);
  await asUser(me);
  await query(
    "select public.save_collector_profile('Atomic','en','athens',true)",
  );
  const commit = (revision: number, states: unknown, changes: unknown = []) =>
    query<{ revision: string }>(
      "select public.commit_collection($1::uuid,$2::bigint,$3::jsonb,$4::jsonb) as revision",
      [me, revision, JSON.stringify(states), JSON.stringify(changes)],
    );
  const read = async () =>
    (
      await query<{ data: Record<string, unknown> }>(
        "select public.inventory_snapshot() as data",
      )
    ).rows[0]!.data;
  const listed = (data: Record<string, unknown>) =>
    [
      ...((data.missing as Record<string, string[]>)["fixture-special"] ?? []),
    ].sort();
  const missing = (codes: string[]) => [
    { edition: "fixture-special", mode: "missing", missing: codes },
  ];

  // A mode change alone bumps the revision, so the Realtime hint reaches other devices.
  assert.equal(
    Number((await commit(0, missing(["001"]))).rows[0]!.revision),
    1,
  );
  assert.equal((await read()).revision, 1);

  // Mode and stock commit together and return one new revision.
  const both = await commit(1, missing(["001", "A1"]), [
    { edition: "fixture-special", code: "B1", quantity: 2 },
  ]);
  assert.equal(Number(both.rows[0]!.revision), 2);
  const snapshot = await read();
  assert.equal(snapshot.revision, 2);
  assert.deepEqual(listed(snapshot), ["001", "A1"]);

  // A stale revision changes nothing.
  await assert.rejects(
    commit(1, [{ edition: "fixture-special", mode: "full", missing: [] }]),
    (e: { code?: string }) => e.code === "PT409",
  );
  // An invalid stock line rolls back the mode written before it.
  await assert.rejects(
    commit(
      2,
      [{ edition: "fixture-special", mode: "duplicates", missing: [] }],
      [{ edition: "fixture-special", code: "nope", quantity: 1 }],
    ),
  );
  await assert.rejects(
    commit(2, missing(["nope"])),
    (e: { code?: string }) => e.code === "22023",
  );
  await assert.rejects(
    commit(2, [{ edition: "fixture-special", mode: "secret", missing: [] }]),
    (e: { code?: string }) => e.code === "22023",
  );
  const after = await read();
  assert.equal(after.revision, 2);
  assert.deepEqual(after.modes, { "fixture-special": "missing" });
  assert.deepEqual(listed(after), ["001", "A1"]);

  // Another session cannot write this owner's collection.
  await query("reset role");
  await asUser(other);
  await assert.rejects(
    commit(2, missing([])),
    (e: { code?: string }) => e.code === "42501",
  );
  // The function runs as its own non-login role, not as a superuser.
  await query("reset role");
  const owner = (
    await query<{ owner: string; login: boolean }>(
      "select r.rolname as owner, r.rolcanlogin as login from pg_proc p join pg_roles r on r.oid=p.proowner where p.proname='commit_collection'",
    )
  ).rows[0]!;
  assert.deepEqual(owner, { owner: "collection_writer", login: false });
});

test("bulk collection writes preserve newer stock and both lists across modes", async (t) => {
  const db = await database(t);
  const owner = "33000000-0000-4000-8000-000000000033";
  const edition = "euroleague-2026-27";
  const bulk = Array.from({ length: 200 }, (_, i) =>
    String(i + 1).padStart(3, "0"),
  );
  await db.query("insert into auth.users(id) values ($1)", [owner]);
  await db.exec(`set role authenticated; set request.jwt.claim.sub='${owner}'`);
  const commit = async (
    revision: number,
    mode: string,
    missing: string[],
    changes: { code: string; quantity: number }[],
  ) => {
    const result = await db.query<{ revision: string }>(
      "select public.commit_collection($1,$2,$3::jsonb,$4::jsonb) as revision",
      [
        owner,
        revision,
        JSON.stringify([{ edition, mode, missing }]),
        JSON.stringify(changes.map((change) => ({ edition, ...change }))),
      ],
    );
    return Number(result.rows[0]!.revision);
  };
  const read = async () =>
    (
      await db.query<{ snapshot: unknown }>(
        "select public.inventory_snapshot($1) as snapshot",
        [owner],
      )
    ).rows[0]!.snapshot;
  assert.equal(await commit(0, "missing", ["245"], []), 1);
  assert.equal(
    await commit(1, "full", ["245"], [{ code: "201", quantity: 4 }]),
    2,
  );
  const latest = await read();
  const changes = bulk.map((code) => ({ code, quantity: 2 }));
  await assert.rejects(commit(1, "duplicates", ["245"], changes), {
    code: "PT409",
  });
  assert.deepEqual(await read(), latest);
  assert.equal(await commit(2, "duplicates", ["245"], changes), 3);
  assert.deepEqual(await read(), {
    owner,
    revision: 3,
    modes: { [edition]: "duplicates" },
    missing: { [edition]: ["245"] },
    library: {
      [edition]: {
        ...Object.fromEntries(bulk.map((code) => [code, 2])),
        "201": 4,
      },
    },
  });
});

test("album follows protect the owner and preserve explicit removals across clients", async (t) => {
  const db = await database(t);
  const id = "50000000-0000-4000-8000-000000000005",
    other = "50000000-0000-4000-8000-000000000006";
  const fifa = "fifa-world-cup-2026",
    euro = "euroleague-2026-27";
  await db.exec(
    `insert into auth.users(id) values ('${id}'),('${other}');set role anon`,
  );
  const sync = async (
    owner: string,
    seed: string[] | null = null,
    revision: number | null = null,
    add: string[] = [],
    remove: string[] = [],
  ) =>
    (
      await db.query<{ s: { ids: string[] | null; revision: number } }>(
        "select public.album_follows($1,$2,$3,$4,$5) s",
        [owner, seed, revision, add, remove],
      )
    ).rows[0]!.s;
  await assert.rejects(sync(id), { code: "42501" });
  await db.exec(
    `reset role;set role authenticated;set request.jwt.claim.sub='${id}'`,
  );
  await assert.rejects(sync(other, [fifa]), { code: "42501" });
  await assert.rejects(db.exec("select * from private.album_follows"), {
    code: "42501",
  });
  assert.equal((await sync(id)).ids, null);
  assert.deepEqual((await sync(id, [fifa])).ids, [fifa]);
  assert.deepEqual((await sync(id, [], 1, [euro])).ids, [euro, fifa]);
  await assert.rejects(sync(id, null, 1, [], [fifa]), { code: "PT409" });
  await assert.rejects(sync(id, null, 2, ["unknown"]), { code: "22023" });
  assert.deepEqual((await sync(id, [fifa])).ids, [euro, fifa]);
  assert.deepEqual((await sync(id, null, 2, [], [euro, fifa])).ids, []);
  assert.deepEqual((await sync(id, [fifa])).ids, []);
  await db.exec(`set request.jwt.claim.sub='${other}'`);
  await assert.rejects(sync(id), { code: "42501" });
  assert.equal((await sync(other)).ids, null);
  await db.exec(`reset role;delete from auth.users where id='${id}'`);
  assert.equal(
    (await db.query("select * from private.album_follows")).rows.length,
    0,
  );
});

test("owner RPCs preserve legacy results and reject switched sessions", async (t) => {
  const db = await database(t);
  const ids = [1, 2, 3].map((n) => "50000000-0000-4000-8000-00000000000" + n);
  for (const id of ids)
    await db.query("insert into auth.users(id) values ($1)", [id]);
  const calls = [
    "collector_profile($1)",
    "inventory_snapshot($1)",
    "save_collector_profile($1,'Nomad','en','cy',true)",
  ];
  await db.exec("set role anon");
  for (const call of calls)
    await assert.rejects(db.query("select public." + call, [ids[0]]), {
      code: "42501",
    });
  await db.exec("reset role; set role authenticated");
  for (const id of ids) {
    await db.exec(`set request.jwt.claim.sub='${id}'`);
    for (const other of [...ids.filter((x) => x !== id), null]) {
      for (const call of calls)
        await assert.rejects(db.query("select public." + call, [other]), {
          code: "42501",
        });
    }
  }
  const owner = ids[2];
  await db.query("select public.commit_collection($1,0,$2::jsonb,$3::jsonb)", [
    owner,
    JSON.stringify([
      { edition: "fixture-special", mode: "missing", missing: ["001"] },
    ]),
    JSON.stringify([{ edition: "fixture-hoops", code: "1", quantity: 2 }]),
  ]);
  const saved = await db.query("select public." + calls[2] + " as p", [owner]);
  assert.deepEqual(
    saved.rows,
    (await db.query("select public.collector_profile() as p")).rows,
  );
  for (const name of ["collector_profile", "inventory_snapshot"]) {
    assert.deepEqual(
      (await db.query(`select public.${name}($1) as p`, [owner])).rows,
      (await db.query(`select public.${name}() as p`)).rows,
    );
  }
  await db.query(
    "select public.save_collector_profile($1,'Nomad','el',null,false)",
    [owner],
  );
  await db.exec("reset role");
  assert.deepEqual(
    (
      await db.query(
        "select granted from private.location_events order by granted",
      )
    ).rows,
    [{ granted: false }, { granted: true }],
  );
});

test("rollout checks cover every applied migration and all application roles", async (t) => {
  const db = await database(t);
  await db.exec(
    "create schema supabase_migrations; create table supabase_migrations.schema_migrations(version text primary key)",
  );
  const versions = readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .map((f) => f.slice(0, 14));
  for (const version of versions)
    await db.query(
      "insert into supabase_migrations.schema_migrations values ($1)",
      [version],
    );
  // PGlite lacks pg_cron. Model its scheduling role separately from the reader.
  await db.exec(`
    create schema cron;
    create table cron.job(jobname text, username text, active boolean, schedule text, command text);
    insert into cron.job values ('sticker-watch',current_user,true,'*/5 * * * *','select private.match_watches()');
  `);
  for (const name of ["owner_access", "rollout_status", "sticker_watch"]) {
    const { rows } = await db.query<{ check_name: string; ok: boolean }>(
      readFileSync(`supabase/checks/${name}.sql`, "utf8"),
    );
    assert.deepEqual(
      rows.filter((row) => !row.ok),
      [],
    );
    if (name === "rollout_status")
      assert.deepEqual(
        rows
          .filter((r) => /^\d/.test(r.check_name))
          .map((r) => r.check_name.slice(0, 14))
          .sort(),
        versions.sort(),
      );
  }

  await db.exec("update cron.job set username='authenticated'");
  const wrongScheduler = await db.query<{ check_name: string; ok: boolean }>(
    readFileSync("supabase/checks/sticker_watch.sql", "utf8"),
  );
  assert.deepEqual(
    wrongScheduler.rows.filter((row) => !row.ok),
    [{ check_name: "watch scheduler", ok: false }],
  );

  await db.exec(
    "grant execute on function public.collector_profile(uuid) to anon; delete from supabase_migrations.schema_migrations where version='20261221000100'",
  );
  const failed = await db.query<{ check_name: string; ok: boolean }>(
    readFileSync("supabase/checks/rollout_status.sql", "utf8"),
  );
  assert.deepEqual(
    failed.rows
      .filter((row) => !row.ok)
      .map((row) => row.check_name)
      .sort(),
    ["20261221000100 owner_access", "no other anon grants"],
  );
});
