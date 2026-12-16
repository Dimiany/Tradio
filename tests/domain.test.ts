import test from "node:test";
import assert from "node:assert/strict";
import { albums, change, summarize, decode, reciprocal } from "../src/domain";

const [basket, special] = albums;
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
