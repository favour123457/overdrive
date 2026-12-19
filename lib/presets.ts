export type Preset = {
  id: string;
  name: string;
  task: string;
  test: string;
};

export const PRESETS: Preset[] = [
  {
    id: "csv",
    name: "CSV line parser",
    task: `Write and export a function parseCsvLine(line) that parses a single CSV line into an array of string fields.

Rules:
- Fields are separated by commas.
- A field may be wrapped in double quotes, which allows embedded commas and escaped quotes written as "" (two double quotes become one literal quote).
- Unquoted fields are returned as-is (no trimming).
- Empty fields become empty strings (e.g. "a,,c," -> ["a", "", "c", ""]).`,
    test: `import test from "node:test";
import assert from "node:assert/strict";
import { parseCsvLine } from "./solution.mjs";

test("plain fields", () => {
  assert.deepEqual(parseCsvLine("a,b,c"), ["a", "b", "c"]);
});

test("quoted field containing a comma", () => {
  assert.deepEqual(parseCsvLine('"Doe, John",42,engineer'), [
    "Doe, John",
    "42",
    "engineer",
  ]);
});

test("escaped quotes inside a quoted field", () => {
  assert.deepEqual(parseCsvLine('"He said ""hi""",ok'), ['He said "hi"', "ok"]);
});

test("empty fields are preserved", () => {
  assert.deepEqual(parseCsvLine("a,,c,"), ["a", "", "c", ""]);
});
`,
  },
  {
    id: "lru",
    name: "LRU cache",
    task: `Write and export a class LRUCache implementing a least-recently-used cache.

Requirements:
- constructor(capacity): capacity is a positive integer.
- get(key): returns the stored value, or undefined if missing. A successful get marks the key as most recently used.
- put(key, value): inserts or updates the key, marking it as most recently used. If inserting a new key would exceed capacity, evict the least recently used key first.
- size getter: returns the current number of stored entries.`,
    test: `import test from "node:test";
import assert from "node:assert/strict";
import { LRUCache } from "./solution.mjs";

test("stores and retrieves values", () => {
  const cache = new LRUCache(2);
  cache.put("a", 1);
  cache.put("b", 2);
  assert.equal(cache.get("a"), 1);
  assert.equal(cache.get("b"), 2);
  assert.equal(cache.get("missing"), undefined);
});

test("evicts least recently used entry", () => {
  const cache = new LRUCache(2);
  cache.put("a", 1);
  cache.put("b", 2);
  cache.get("a");
  cache.put("c", 3);
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("a"), 1);
  assert.equal(cache.get("c"), 3);
});

test("updating an existing key refreshes recency", () => {
  const cache = new LRUCache(2);
  cache.put("a", 1);
  cache.put("b", 2);
  cache.put("a", 10);
  cache.put("c", 3);
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("a"), 10);
  assert.equal(cache.size, 2);
});

test("evicts when over capacity", () => {
  const cache = new LRUCache(1);
  cache.put("x", 1);
  cache.put("y", 2);
  assert.equal(cache.get("x"), undefined);
  assert.equal(cache.get("y"), 2);
});
`,
  },
  {
    id: "dates",
    name: "Date-range overlap",
    task: `Write and export a function rangesOverlap(a, b) that checks whether two date ranges overlap.

Each range is an object { start, end } where start and end are ISO date strings in YYYY-MM-DD format. Ranges are inclusive: if one range ends on the same day the other starts, they overlap. Return true when the ranges share at least one day, false otherwise.`,
    test: `import test from "node:test";
import assert from "node:assert/strict";
import { rangesOverlap } from "./solution.mjs";

test("overlapping ranges", () => {
  assert.equal(
    rangesOverlap(
      { start: "2024-01-01", end: "2024-01-10" },
      { start: "2024-01-05", end: "2024-01-15" },
    ),
    true,
  );
});

test("touching on a single day counts as overlap", () => {
  assert.equal(
    rangesOverlap(
      { start: "2024-01-01", end: "2024-01-05" },
      { start: "2024-01-05", end: "2024-01-10" },
    ),
    true,
  );
});

test("disjoint ranges", () => {
  assert.equal(
    rangesOverlap(
      { start: "2024-01-01", end: "2024-01-05" },
      { start: "2024-01-06", end: "2024-01-10" },
    ),
    false,
  );
});

test("contained range", () => {
  assert.equal(
    rangesOverlap(
      { start: "2024-01-01", end: "2024-01-31" },
      { start: "2024-01-10", end: "2024-01-12" },
    ),
    true,
  );
});
`,
  },
];
