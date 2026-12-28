const test = require("node:test");
const assert = require("node:assert");
const { decide, clampIndex, mostRecentOther } = require("../tab-out-and-back/logic.js");

const win = (id, times, incognito = false) => ({
  id, incognito, tabs: times.map((lastAccessed) => ({ lastAccessed })),
});
const tab = (windowId, incognito = false) => ({ id: 1, windowId, incognito });
const record = { fromWindow: 10, index: 2, toWindow: 20 };

test("detaches a tab that has company", () => {
  assert.deepStrictEqual(decide(tab(10), undefined, [win(10, [1, 2])]), { action: "detach" });
});

test("returns a detached tab to its window and position", () => {
  const windows = [win(10, [1]), win(20, [5]), win(30, [9])];
  assert.deepStrictEqual(decide(tab(20), record, windows), { action: "return", windowId: 10, index: 2 });
});

test("uses the most recent other window when the origin is gone", () => {
  const windows = [win(20, [9]), win(30, [3]), win(40, [1, 8])];
  assert.deepStrictEqual(decide(tab(20), record, windows), { action: "return", windowId: 40, index: -1 });
});

test("does nothing when there is no other window", () => {
  assert.deepStrictEqual(decide(tab(20), record, [win(20, [1])]), { action: "none" });
  assert.deepStrictEqual(decide(tab(20), undefined, [win(20, [1])]), { action: "none" });
});

test("ignores a record once the tab has been moved elsewhere", () => {
  const windows = [win(10, [1]), win(30, [2, 3])];
  assert.deepStrictEqual(decide(tab(30), record, windows), { action: "detach" });
});

test("a lone tab with no record joins the most recent window", () => {
  const windows = [win(10, [4]), win(20, [9])];
  assert.deepStrictEqual(decide(tab(20), undefined, windows), { action: "return", windowId: 10, index: -1 });
});

test("private and normal windows never mix", () => {
  const windows = [win(10, [9]), win(20, [1], true), win(30, [2], true)];
  assert.strictEqual(mostRecentOther(tab(20, true), windows).id, 30);
  assert.deepStrictEqual(decide(tab(20, true), record, windows), { action: "return", windowId: 30, index: -1 });
});

test("keeps positions in range and pinned tabs together", () => {
  assert.strictEqual(clampIndex(2, false, 0, 5), 2);
  assert.strictEqual(clampIndex(9, false, 0, 3), 3);
  assert.strictEqual(clampIndex(0, false, 2, 5), 2);
  assert.strictEqual(clampIndex(4, true, 2, 5), 2);
  assert.strictEqual(clampIndex(-1, false, 1, 4), 4);
  assert.strictEqual(clampIndex(-1, true, 1, 4), 1);
});

test("the default shortcut is Command+Shift+Space on the Mac", () => {
  const { commands } = require("../tab-out-and-back/manifest.json");
  assert.deepStrictEqual(commands["toggle-tab"].suggested_key, {
    default: "Ctrl+Shift+Space",
    mac: "Command+Shift+Space",
  });
});
