const test = require("node:test");
const assert = require("node:assert");

// The content script against a page that an earlier copy has already touched.
test("a new copy removes what an old one left, once it has the settings", async () => {
  const attributes = new Map([["data-ytt-line", "below"], ["data-ytt-home", ""], ["dark", ""]]);
  const removed = new Set();
  const element = (name, textContent = "") => ({
    name, textContent, setAttribute() {}, remove: () => removed.add(name),
  });
  const styles = [
    element("unmarked old style", "html[data-ytt-thumbnails] a { display: none }"),
    element("YouTube's style", "html[dark] { color: white }"),
  ];
  const appended = [];
  const byId = { "ytt-copy-transcript": element("old button"), "ytt-toast": element("old toast") };
  // Stored by a copy that had a choice of places for the watched line.
  const earlier = { watchedLine: "above" };
  let deliver;
  let change;

  global.document = {
    documentElement: {
      get attributes() {
        return [...attributes.keys()].map((name) => ({ name }));
      },
      removeAttribute: (name) => attributes.delete(name),
      setAttribute: (name, value) => attributes.set(name, value),
      toggleAttribute: (name, on) => (on ? attributes.set(name, "") : attributes.delete(name)),
      append: (node) => appended.push(node),
    },
    querySelectorAll: (selector) => (selector === "style" ? styles : []),
    querySelector: () => null,
    getElementById: (id) => byId[id] || null,
    createElement: () => element("new style"),
    addEventListener() {},
    removeEventListener() {},
  };
  global.location = { pathname: "/" };
  global.setInterval = () => {};
  global.MutationObserver = class { disconnect() {} };
  global.browser = {
    storage: {
      local: { get: (defaults) => new Promise((done) => (deliver = () => done({ ...defaults, shorts: true, ...earlier }))) },
      onChanged: { addListener: (listen) => (change = listen) },
    },
    runtime: { onMessage: { addListener() {} } },
  };
  require("../youtube-tranquil/site.js");
  require("../youtube-tranquil/logic.js");
  require("../youtube-tranquil/content.js");

  // Until the settings are in, the old state stays, so nothing flashes.
  assert.strictEqual(removed.size + appended.length, 0);
  assert.ok(attributes.has("data-ytt-home"));

  deliver();
  await new Promise((done) => setImmediate(done));
  assert.deepStrictEqual([...removed].sort(), ["old button", "old toast", "unmarked old style"]);
  assert.deepStrictEqual([...attributes.keys()].sort(), ["dark", "data-ytt-audio", "data-ytt-chapters", "data-ytt-shorts"]);
  assert.strictEqual(appended.length, 1);

  // A switch works in an open tab at once.
  change({ chapters: { newValue: false } }, "local");
  assert.ok(!attributes.has("data-ytt-chapters"));
  change({ chapters: { newValue: true } }, "local");
  assert.ok(attributes.has("data-ytt-chapters"));
});
