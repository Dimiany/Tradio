import test from "node:test";
import assert from "node:assert/strict";
import { albums, change, summarize, decode, reciprocal } from "../src/domain";
import { packPreview, suggestions } from "../src/preview";

const [basket, special] = albums;
test("pack preview counts new gaps once, including mixed-case and prefixed codes", () => {
  const preview = packPreview(special, { "1": 1 }, "001; a1, A1 1");
  assert.deepEqual(preview, {
    input: ["001", "A1", "A1", "1"],
    fresh: 2,
    duplicates: 2,
    invalid: [],
  });
  assert.deepEqual(packPreview(basket, {}, "001 509 509").invalid, [
    "001",
    "509",
  ]);
});
test("demo matches use both directions and never change real inventory", () => {
  const stock = Object.freeze({ "1": 2, "5": 3, "9": 1 });
  const matches = suggestions(basket, stock);
  assert.ok(matches.length > 0);
  for (const [i, m] of matches.entries()) {
    assert.ok(m.pairs > 0 && m.pairs <= (matches[i - 1]?.pairs ?? Infinity));
    assert.ok(m.give.every((c) => c === "1" || c === "5"));
    assert.ok(m.receive.every((c) => !(c in stock)));
  }
  assert.deepEqual(suggestions(basket, { "1": 1 }), []);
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
test("one pair per distinct gap, both directions required", () => {
  assert.deepEqual(reciprocal({ "1": 5, "2": 3 }, { "3": 2 }), {
    give: ["1", "2"],
    receive: ["3"],
    pairs: 1,
  });
  assert.equal(reciprocal({ "1": 3 }, { "1": 1, "3": 4 }).pairs, 0);
});
