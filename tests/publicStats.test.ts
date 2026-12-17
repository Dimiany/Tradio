import test from "node:test";
import assert from "node:assert/strict";
import { findAlbum } from "../src/catalogue";
import { parseAlbumSpares } from "../src/publicStats";

test("public spares preserve printed codes and reject unsafe or identifying rows", () => {
  const album = findAlbum("euroleague-2025-26")!;
  const row = { code: "001", collectors: 3, spares: 5 };
  assert.deepEqual(parseAlbumSpares(album, [row]), [row]);
  assert.deepEqual(parseAlbumSpares(album, []), []);
  for (const value of [
    null,
    {},
    [null],
    [row, row],
    Array(1001).fill(row),
    ...[
      { code: 1 },
      { code: "unknown" },
      { owner: "secret" },
      { collectors: 2 },
      { spares: 2 },
      { spares: Infinity },
      { collectors: "3" },
      { spares: 4.5 },
      { spares: Number.MAX_SAFE_INTEGER + 1 },
    ].map((change) => [{ ...row, ...change }]),
  ])
    assert.throws(() => parseAlbumSpares(album, value));
});
