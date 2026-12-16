import test from "node:test";
import assert from "node:assert/strict";
import { albums, change, summarize, decode, reciprocal } from "../src/domain";
import { inventoryPatch, snapshot } from "../src/inventoryPatch";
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
  assert.deepEqual(snapshot("account", value), {
    library: before,
    revision: 2,
  });
  assert.throws(() => snapshot("other", value));
  assert.throws(() => snapshot("account", { ...value, revision: -1 }));
});
import { packPreview, suggestions } from "../src/preview";
import { pageLinks } from "../src/paging";
import {
  parseFriends,
  parseInbox,
  parseMessage,
  parsePartner,
  parseThread,
} from "../src/chatParse";

const [basket, special] = albums;
test("pack preview counts new gaps once, including mixed-case and prefixed codes", () => {
  const preview = packPreview(special, { "1": 1 }, "001; a1, A1 1");
  assert.deepEqual(preview, {
    input: ["001", "A1", "A1", "1"],
    fresh: 2,
    duplicates: 2,
    invalid: [],
  });
  assert.deepEqual(packPreview(basket, {}, "001 428 428").invalid, [
    "001",
    "428",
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
test("album page links keep the ends, a window around the current page and gaps", () => {
  assert.deepEqual(pageLinks(0, 0), [0]);
  assert.deepEqual(pageLinks(0, 3), [0, 1, 2, 3]);
  assert.deepEqual(pageLinks(0, 16), [0, 1, "gap", 16]);
  assert.deepEqual(pageLinks(8, 16), [0, "gap", 7, 8, 9, "gap", 16]);
  // A single skipped page is shown as a number, not a gap.
  assert.deepEqual(pageLinks(3, 16), [0, 1, 2, 3, 4, "gap", 16]);
  assert.deepEqual(pageLinks(16, 16), [0, "gap", 15, 16]);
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
