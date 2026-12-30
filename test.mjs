// Run: node --test
import test from "node:test";
import assert from "node:assert/strict";
import { SQUARES } from "./squares.js";
import { shuffle, isPermutation, completedLines, toStories, pool, LINES } from "./lib.js";

const ids = SQUARES.map((s) => s.id);

test("16 unique squares, one free", () => {
  assert.equal(new Set(ids).size, 16);
  assert.equal(SQUARES.filter((s) => s.free).length, 1);
});

test("shuffle keeps every square and is roughly uniform", () => {
  const n = 16000, counts = new Map(ids.map((id) => [id, 0]));
  for (let i = 0; i < n; i++) {
    const order = shuffle(ids);
    assert.ok(isPermutation(order, ids));
    counts.set(order[0], counts.get(order[0]) + 1);
  }
  for (const c of counts.values()) assert.ok(Math.abs(c - n / 16) < 200, `count ${c}`);
});

test("bad saved layouts are rejected", () => {
  for (const bad of [null, {}, [], ids.slice(1), [...ids.slice(1), ids[1]], [...ids.slice(1), "x"]])
    assert.equal(isPermutation(bad, ids), false);
});

test("bingo: 10 lines, found only when complete", () => {
  assert.equal(LINES.length, 10);
  for (const line of LINES) {
    const s = line.map((i) => ids[i]);
    assert.equal(completedLines(ids, new Set(s)).length, 1);
    assert.equal(completedLines(ids, new Set(s.slice(1))).length, 0);
  }
  assert.equal(completedLines(ids, new Set(ids)).length, 10);
});

test("stories are filtered, de-duplicated, sorted and safely linked", () => {
  const adobe = SQUARES.find((s) => s.id === "adobe");
  const hit = (objectID, title, created_at_i, url) => ({ objectID, title, created_at_i, url, points: 5 });
  const out = toStories([
    hit("1", "Adobe falls", 10, "https://www.example.com/a"), hit("2", "Adobe Falls!", 20, "javascript:alert(1)"),
    hit("3", "Show HN: Adobe clone", 30, "https://x.com"), hit("4", "Unrelated", 40, "https://x.com"),
    hit("5", "Adobe rises", 5, "https://"),
  ], adobe);
  assert.deepEqual(out.map((s) => [s.title, s.url]), [
    ["Adobe Falls!", "https://news.ycombinator.com/item?id=2"],
    ["Adobe rises", "https://news.ycombinator.com/item?id=5"],
  ]);
});

test("pool keeps order and respects its limit", async () => {
  let live = 0, peak = 0;
  const out = await pool([...Array(20).keys()].map((i) => async () => {
    peak = Math.max(peak, ++live);
    await new Promise((r) => setTimeout(r, 2));
    live--;
    return i;
  }), 3);
  assert.deepEqual(out, [...Array(20).keys()]);
  assert.equal(peak, 3);
});
