import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_STATE, parseState, readingProgress } from "../src/lib/reader-state";

test("restores preferences and bookmarks and clamps untrusted browser values", () => {
  const state = parseState(JSON.stringify({ preferences: { theme: "dark", font: "sans", fontSize: 200, width: "wide" }, stories: { example: { bookmarked: true, progress: 5, lastRead: "2026-01-01T00:00:00Z" }, bad: null, "../bad": {} } }));
  assert.deepEqual(state.preferences, { theme: "dark", font: "sans", fontSize: 28, width: "wide" });
  assert.equal(state.stories.example.progress, 1);
  assert.equal(state.stories.example.bookmarked, true);
  assert.deepEqual(Object.keys(state.stories), ["example"]);
});

test("uses defaults for absent or invalid fields but surfaces corrupt saved data", () => {
  assert.deepEqual(parseState(null), DEFAULT_STATE);
  assert.deepEqual(parseState('{"preferences":{"theme":"invalid","fontSize":null}}').preferences, DEFAULT_STATE.preferences);
  assert.throws(() => parseState("{invalid"));
  assert.throws(() => parseState("null"), /Invalid/);
});

test("calculates clamped progress relative to story rather than full document", () => {
  assert.equal(readingProgress(0, 400, 2000, 800), 0);
  assert.equal(readingProgress(1000, 400, 2000, 800), .5);
  assert.equal(readingProgress(2000, 400, 2000, 800), 1);
  assert.equal(readingProgress(300, 400, 200, 800), 0);
  assert.equal(readingProgress(400, 400, 200, 800), 1);
});
