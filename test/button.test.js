const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = (name) => fs.readFileSync(path.join(__dirname, "../youtube-tranquil", name), "utf8");

// Just enough of a page for the button: a tree that can be copied and searched.
const hyphens = (name) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
let observers = [];
class Element {
  constructor(tag) {
    Object.assign(this, { tag, nodes: [], parentElement: null, map: new Map(), listeners: {}, animations: [] });
    Object.assign(this, { offsetWidth: 90, offsetHeight: 34 });
    const styles = () => new Map((this.getAttribute("style") || "").split(";").filter(Boolean).map((d) => d.split(":")));
    this.style = new Proxy({}, {
      get: (_, name) => (name === "cssText" ? this.getAttribute("style") || "" : styles().get(hyphens(name)) || ""),
      set: (_, name, value) => {
        const all = styles().set(hyphens(name), value);
        if (!value) all.delete(hyphens(name));
        this.setAttribute("style", name === "cssText" ? value : [...all].map((d) => d.join(":")).join(";"));
        return true;
      },
    });
    this.dataset = new Proxy({}, {
      get: (_, name) => this.getAttribute(`data-${hyphens(name)}`) ?? undefined,
      set: (_, name, value) => { this.setAttribute(`data-${hyphens(name)}`, value); return true; },
      deleteProperty: (_, name) => { this.removeAttribute(`data-${hyphens(name)}`); return true; },
    });
  }
  get id() { return this.getAttribute("id") || ""; }
  set id(id) { this.setAttribute("id", id); }
  get className() { return this.getAttribute("class") || ""; }
  set className(name) { this.setAttribute("class", name); }
  get classes() { return this.className.split(" ").filter(Boolean); }
  get classList() {
    const set = (name, on) => {
      this.className = [...this.classes.filter((c) => c !== name), ...(on ? [name] : [])].join(" ");
    };
    return {
      add: (name) => set(name, true), remove: (name) => set(name, false), toggle: set,
      contains: (name) => this.classes.includes(name), [Symbol.iterator]: () => this.classes[Symbol.iterator](),
    };
  }
  get children() { return this.nodes.filter((n) => n instanceof Element); }
  get textContent() { return this.nodes.map((n) => (n instanceof Element ? n.textContent : n)).join(""); }
  set textContent(text) { this.replaceChildren(...(text ? [text] : [])); }
  get attributes() { return [...this.map].map(([name, value]) => ({ name, value })); }
  setAttribute(name, value) { this.map.set(name, String(value)); this.changed(); }
  getAttribute(name) { return this.map.get(name) ?? null; }
  removeAttribute(name) { this.map.delete(name); this.changed(); }
  toggleAttribute(name, on) { if (on) this.setAttribute(name, ""); else this.removeAttribute(name); }
  changed() { for (const o of observers) if (o.target?.contains(this)) o.run(); }
  insert(at, nodes) {
    for (const node of nodes) if (node instanceof Element) { node.remove(); node.parentElement = this; }
    this.nodes.splice(at, 0, ...nodes);
    this.changed();
  }
  append(...nodes) { this.insert(this.nodes.length, nodes); }
  insertBefore(node, next) { this.insert(next ? this.nodes.indexOf(next) : this.nodes.length, [node]); }
  get nextElementSibling() { const all = this.parentElement.children; return all[all.indexOf(this) + 1] ?? null; }
  after(...nodes) { this.parentElement.insert(this.parentElement.nodes.indexOf(this) + 1, nodes); }
  replaceChildren(...nodes) {
    for (const child of this.children) child.parentElement = null;
    this.nodes = [];
    this.append(...nodes);
  }
  remove() {
    const parent = this.parentElement;
    if (!parent) return;
    parent.nodes = parent.nodes.filter((n) => n !== this);
    this.parentElement = null;
    parent.changed();
  }
  get isConnected() { return this.tag === "html" || Boolean(this.parentElement?.isConnected); }
  contains(node) { return node === this || Boolean(node?.parentElement && this.contains(node.parentElement)); }
  cloneNode() {
    const copy = new Element(this.tag);
    copy.map = new Map(this.map);
    copy.append(...this.nodes.map((n) => (n instanceof Element ? n.cloneNode() : n)));
    return copy;
  }
  get outerHTML() {
    const attributes = this.attributes.map(({ name, value }) => ` ${name}="${value}"`).join("");
    return `<${this.tag}${attributes}>${this.nodes.map((n) => n.outerHTML ?? n).join("")}</${this.tag}>`;
  }
  // Selectors made of names, #ids, .classes, [a] and [a*="b"], with spaces between; or the
  // one state in "now".
  matches(selector) {
    if (selector.includes(", ")) return selector.split(", ").some((s) => this.matches(s));
    if (selector[0] === ":") return this.now === selector;
    const parts = selector.split(" ");
    const own = parts.pop().match(/^[\w-]+|\*|[#.][\w-]+|\[[^\]]+\]/g).every((p) => {
      if (p === "*") return true;
      if (p[0] === "#") return this.id === p.slice(1);
      if (p[0] === ".") return this.classes.includes(p.slice(1));
      const [, name, part] = /^\[([\w-]+)(?:\*="(.*)")?\]$/.exec(p) || [];
      return name ? (this.getAttribute(name) ?? "\n").includes(part ?? "") && this.map.has(name) : this.tag === p;
    });
    return own && (!parts.length || Boolean(this.parentElement?.closest(parts.join(" "))));
  }
  closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest(selector) ?? null; }
  querySelectorAll(selector) {
    return this.children.flatMap((c) => [...(c.matches(selector) ? [c] : []), ...c.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  addEventListener(name, listener) { (this.listeners[name] ??= []).push(listener); }
  removeEventListener(name, listener) { this.listeners[name] = (this.listeners[name] || []).filter((l) => l !== listener); }
  fire(name, event = {}) { for (const listener of [...(this.listeners[name] || [])]) listener({ type: name, ...event }); }
  animate(frames, ms) { this.animations.push({ frames, ms }); }
  togglePopover(on) { this.open = on; }
  // A letter is 10 wide.
  getBoundingClientRect() { return { left: 100, width: 40 + 10 * this.textContent.length, top: 10, bottom: 50 }; }
}

function make(tag, attributes = {}, ...nodes) {
  const node = new Element(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...nodes);
  return node;
}

const NEXT = "ytSpecButtonShapeNext";
const TOUCH = "ytSpecTouchFeedbackShape";
const light = () => make("yt-light-shape", { class: "contribYtLightShapeHost" }, make("svg", { class: "contribYtLightShapeRim" }));

// A button as YouTube builds it.
function youtubeButton({ kind = "Tonal", place = "IconButton", more = "", text = "", lit = false, label = "Partager" } = {}) {
  return make(
    "button",
    {
      class: `${NEXT}Host ${NEXT}${kind} ${NEXT}SizeM ${NEXT}${place}${more}`, title: label, "aria-label": label,
      "aria-pressed": "false", "aria-disabled": "false", "data-tracking": "abc", id: "theirs",
    },
    ...(lit ? [light()] : []),
    make("div", { class: `${NEXT}Icon`, "aria-hidden": "true" },
      make("span", { class: "ytIconWrapperHost", style: "width:24px", "data-icon": "share" },
        make("svg", { viewBox: "0 0 48 48", width: "24" }, make("path", { d: "M1 1" })))),
    ...(text ? [make("div", { class: `${NEXT}ButtonTextContent` }, text)] : []),
    make("yt-touch-feedback-shape", { class: `${TOUCH}Host`, "aria-hidden": "true" },
      make("div", { class: `${TOUCH}Stroke` }), make("div", { class: `${TOUCH}Fill` })),
  );
}

const settle = () => new Promise((done) => setImmediate(done));

async function openVideo(stored = {}, theirs = [youtubeButton()]) {
  const root = new Element("html");
  const body = new Element("body");
  const actions = make("div", { id: "actions" });
  const bar = make("div", { id: "top-level-buttons-computed" }, ...theirs);
  const events = new Element("document");
  observers = [];
  root.append(body);
  body.append(make("ytd-watch-metadata", {}, actions));
  actions.append(bar);
  const timers = [];
  const calls = {};
  const page = {
    bar, actions, timers, events, share: theirs[0], written: [],
    segments: [{ time: "0:01", text: "hello" }],
    button: () => root.querySelector("#ytt-copy-transcript"),
    tip: () => root.querySelector(".ytt-tip"),
    toast: () => root.querySelector("#ytt-toast")?.textContent,
    css: () => root.children.find((e) => e.tag === "style").textContent,
    status: () => root.querySelector("#ytt-status")?.textContent,
    change: (changes) => calls.changed(changes, "local"),
    shortcut: () => calls.message("copy-transcript"),
  };
  const context = vm.createContext({
    console,
    document: {
      documentElement: root, body,
      createElement: (tag) => new Element(tag),
      createElementNS: (_, tag) => new Element(tag),
      getElementById: (id) => root.querySelector(`#${id}`),
      querySelectorAll: (selector) => (selector === "style" ? [] : root.querySelectorAll(selector)),
      querySelector: (selector) => root.querySelector(selector),
      addEventListener: (...rest) => events.addEventListener(...rest),
      removeEventListener: (...rest) => events.removeEventListener(...rest),
    },
    // Runs at once, so a loop would never end.
    MutationObserver: class {
      constructor(run) { observers.push(this); this.run = run; }
      observe(target) { this.target = target; }
      disconnect() { this.target = null; }
    },
    location: { pathname: "/watch", href: "/watch?v=a" },
    navigator: {
      clipboard: {
        writeText: (text) => new Promise((done, fail) => {
          Object.assign(page, { done, fail });
          page.written.push(text);
        }),
      },
    },
    scrollX: 0, scrollY: 300, innerHeight: 800,
    requestAnimationFrame: (run) => run(),
    setInterval: (run) => { page.tick ??= run; },
    setTimeout: (run, ms, ...args) => timers.push({ run: () => run(...args), ms }),
    clearTimeout: (id) => { if (id) timers[id - 1].run = () => {}; },
    browser: {
      storage: {
        local: { get: async (defaults) => ({ ...defaults, ...stored }) },
        onChanged: { addListener: (listener) => (calls.changed = listener) },
      },
      runtime: { onMessage: { addListener: (listener) => (calls.message = listener) } },
    },
  });
  for (const name of ["site.js", "logic.js"]) vm.runInContext(read(name), context);
  Object.assign(context.yttSite, { readSegments: () => page.segments });
  vm.runInContext(read("content.js"), context);
  await settle();
  return page;
}

const iconOf = (button) => button.querySelector(".ytIconWrapperHost svg");
const wordOf = (button) => button.querySelector(`.${NEXT}ButtonTextContent`)?.textContent ?? "";

// [state, spoken name, busy, visible word]
function shown(button) {
  return [
    iconOf(button).className, button.getAttribute("aria-label"), button.getAttribute("aria-busy"), wordOf(button),
  ];
}

const wait2s = (page) => page.timers.findLast((t) => t.ms === 2000).run();

test("the button shows only a symbol, and its three states", async () => {
  const page = await openVideo();
  const button = page.button();
  assert.deepStrictEqual(shown(button), ["ytt-rest", "Copy transcript", null, ""]);
  button.fire("click");
  assert.deepStrictEqual(shown(button), ["ytt-working", "Copying transcript", "true", ""]);
  const ring = iconOf(button).children[0];
  button.fire("click");
  page.tick();
  assert.strictEqual(page.written.length, 1, "further clicks do nothing");
  assert.strictEqual(iconOf(button).children[0], ring, "the ring is not drawn again");
  page.done();
  await settle();
  assert.deepStrictEqual(shown(button), ["ytt-copied", "Transcript copied", null, ""]);
  assert.strictEqual(page.status(), "Transcript copied");
  assert.strictEqual(page.toast(), undefined);
  wait2s(page);
  assert.deepStrictEqual(shown(button), ["ytt-rest", "Copy transcript", null, ""]);
  assert.strictEqual(page.button(), button, "it is one button throughout, so it keeps the focus");
});

test("the button is a copy of its neighbour with our symbol, and nothing else of theirs", async () => {
  const page = await openVideo({}, [youtubeButton({ lit: true })]);
  const button = page.button();
  assert.strictEqual(button.className, page.share.className);
  const shape = (node) => [node.tag, node.className, ...(node.tag === "svg" ? [] : node.children.map(shape))];
  const bare = (node) => JSON.stringify(shape(node)).replace("ytt-rest", "");
  assert.strictEqual(bare(button), bare(page.share), "every part of theirs, the light included");
  assert.strictEqual(iconOf(button).getAttribute("viewBox"), "0 0 24 24");
  assert.strictEqual(iconOf(button).querySelectorAll("path").length, 1);
  assert.ok(button.querySelector(".contribYtLightShapeRim"), "their light is not taken for the symbol");
  const names = button.attributes.map(({ name }) => name).sort();
  assert.deepStrictEqual(names, ["aria-label", "class", "data-ytt-state", "id"]);
  assert.strictEqual(button.id, "ytt-copy-transcript");
  assert.strictEqual(button.type, "button");
  assert.doesNotMatch(button.outerHTML, /Partager|title=|aria-pressed|aria-disabled|data-tracking|data-icon|theirs/);
  assert.match(button.outerHTML, /style="width:24px"/);
});

test("our own rules set no size, shape, colour, hover or focus ring of the button", async () => {
  const css = (await openVideo()).css();
  const rules = css.split("\n").filter((line) => /^\s*#ytt-copy-(transcript|box)/.test(line));
  for (const line of rules.filter((l) => !l.includes(".ytt-tip"))) {
    assert.match(line, /vertical-align: top|\.ytt-working|flex: none; margin-left: 8px/, line);
  }
  assert.doesNotMatch(css, /LightShape|ytt-light|ytt-hover|--yt-|:focus|outline/);
});

test("the neighbour is a tonal symbol button, and never half of a pair", async () => {
  const like = () => youtubeButton({ label: "like", more: ` ${NEXT}SegmentedStart` });
  const filled = () => youtubeButton({ label: "filled", kind: "Filled" });
  const wide = () => youtubeButton({ label: "wide", place: "IconLeading", text: "Partager" });
  const pick = async (...theirs) => (await openVideo({}, theirs)).button()?.className;
  assert.strictEqual(await pick(like(), filled(), wide(), youtubeButton()), youtubeButton().className);
  assert.strictEqual(await pick(like(), filled(), wide()), youtubeButton().className, "made from the wide one");
  assert.strictEqual(await pick(like(), filled()), filled().className);
  assert.strictEqual(await pick(like()), undefined);
  const page = await openVideo({}, [wide()]);
  assert.strictEqual(wordOf(page.button()), "");
});

test("without a neighbour there is no button, until one comes", async () => {
  const page = await openVideo({}, []);
  assert.strictEqual(page.button(), null);
  assert.strictEqual(page.bar.children.length, 0);
  page.bar.append(make("button", { class: `${NEXT}Host ${NEXT}Tonal ${NEXT}IconButton` }));
  page.tick();
  assert.strictEqual(page.button(), null, "it has no symbol yet");
  page.bar.append(youtubeButton());
  page.tick();
  assert.strictEqual(shown(page.button())[0], "ytt-rest");
});

test("it follows the neighbour at once, as the same button and in the same state", async () => {
  const page = await openVideo();
  const button = page.button();
  button.fire("click");
  const ring = iconOf(button).children[0];
  page.share.setAttribute("title", "Teilen");
  page.share.querySelector("yt-touch-feedback-shape").classList.add(`${TOUCH}Down`);
  assert.strictEqual(iconOf(button).children[0], ring, "a new title or a press is nothing to follow");
  assert.ok(!button.querySelector(`.${TOUCH}Down`));

  page.share.classList.add("ytNew");
  assert.ok(button.classList.contains("ytNew"));
  page.share.append(light());
  assert.ok(button.querySelector(".contribYtLightShapeHost"));
  page.share.querySelector(".contribYtLightShapeHost").remove();
  assert.strictEqual(button.querySelector(".contribYtLightShapeHost"), null);
  assert.strictEqual(page.button(), button);
  assert.strictEqual(button.id, "ytt-copy-transcript");
  assert.deepStrictEqual(shown(button), ["ytt-working", "Copying transcript", "true", ""]);

  // Replaced by YouTube: seen on the next look, and followed from then on.
  page.share.remove();
  page.tick();
  assert.ok(button.classList.contains("ytNew"), "it keeps its look while there is no neighbour");
  const next = youtubeButton();
  page.bar.append(next);
  page.tick();
  assert.ok(!button.classList.contains("ytNew"));
  next.classList.add("ytNewer");
  assert.ok(button.classList.contains("ytNewer"));
});

test("keyboard focus looks as on YouTube's buttons, and focus by mouse shows nothing", async () => {
  const page = await openVideo({}, [youtubeButton({ lit: true })]);
  const button = page.button();
  const resting = button.outerHTML;
  const focused = () => button.classList.contains(`${NEXT}Focused`);
  const lit = () => Boolean(button.querySelector("yt-light-shape"));
  button.fire("focus");
  assert.strictEqual(button.outerHTML, resting, "by mouse");
  button.fire("blur");
  assert.strictEqual(button.outerHTML, resting);

  button.now = ":focus-visible";
  button.fire("focus");
  assert.ok(focused() && !lit());
  button.fire("click");
  assert.ok(focused() && !lit(), "the states change neither");
  page.share.classList.add("ytNew");
  assert.ok(button.classList.contains("ytNew"));
  assert.ok(focused() && !lit(), "nor does following the neighbour");
  button.now = "";
  button.fire("blur");
  assert.ok(!focused());
  assert.deepStrictEqual(button.children.map((c) => c.tag), page.share.children.map((c) => c.tag), "the light is back in its place");

  // On visits without the light there is none to put back.
  page.share.querySelector("yt-light-shape").remove();
  button.now = ":focus-visible";
  button.fire("focus");
  assert.ok(focused());
  button.fire("blur");
  assert.ok(!focused() && !lit());
});

test("the neighbour's own state is never taken over", async () => {
  const page = await openVideo({}, [youtubeButton({ lit: true })]);
  const button = page.button();
  const resting = button.outerHTML;
  const { share } = page;
  const theirLight = share.querySelector("yt-light-shape");
  const same = (why) => {
    page.tick();
    assert.strictEqual(button.outerHTML, resting, why);
  };

  // Whichever of the two YouTube changes first.
  for (const classFirst of [true, false]) {
    share.now = ":focus-visible";
    if (classFirst) share.classList.add(`${NEXT}Focused`);
    theirLight.remove();
    same("focused");
    share.classList.add(`${NEXT}Focused`);
    same("focused");
    share.now = "";
    same("not yet cleared by YouTube");
    share.insertBefore(theirLight, share.children[0]);
    share.classList.remove(`${NEXT}Focused`);
    same("focus gone");
  }
  for (const now of [":hover", ":active"]) {
    share.now = now;
    share.classList.add("ytBusy");
    share.querySelector("yt-touch-feedback-shape").classList.add(`${TOUCH}Down`);
    same(now);
    share.now = "";
    share.classList.remove("ytBusy");
    same("still marked as pressed");
    share.querySelector("yt-touch-feedback-shape").classList.remove(`${TOUCH}Down`);
    same("let go");
  }

  // A change of style meanwhile is followed once it is at rest.
  share.now = ":hover";
  share.classList.add("ytNew");
  same("pointed at");
  share.now = "";
  page.tick();
  assert.ok(button.classList.contains("ytNew"));
});

test("a button is not made from a focused neighbour", async () => {
  const share = youtubeButton();
  share.classList.add(`${NEXT}Focused`);
  const page = await openVideo({}, [share]);
  assert.strictEqual(page.button(), null);
  share.classList.remove(`${NEXT}Focused`);
  share.insertBefore(light(), share.children[0]);
  page.tick();
  assert.ok(page.button().querySelector("yt-light-shape"));
});

test("pressing and letting go look as on YouTube's buttons", async () => {
  const page = await openVideo();
  const button = page.button();
  const feedback = button.querySelector("yt-touch-feedback-shape");
  const pressed = () => feedback.classList.contains(`${TOUCH}Down`);
  const runs = (part) => feedback.querySelector(`.${TOUCH}${part}`).animations;
  const listening = () => Object.values(page.events.listeners).flat().length;
  const before = listening();
  const press = (button2 = 0) => button.fire("pointerdown", { button: button2, pointerId: 1 });

  press(2);
  assert.ok(!pressed(), "only the primary button");
  press();
  assert.ok(pressed());
  page.events.fire("pointerup", { pointerId: 2, target: button });
  assert.ok(pressed(), "another finger");
  page.events.fire("pointerup", { pointerId: 1, target: iconOf(button) });
  assert.ok(!pressed());
  const plain = (value) => JSON.parse(JSON.stringify(value));
  assert.deepStrictEqual(plain(runs("Fill")), [
    { frames: [{ opacity: 0.1, easing: "cubic-bezier(0.05, 0, 0, 1)" }, { opacity: 0 }], ms: 400 },
  ]);
  assert.deepStrictEqual(plain(runs("Stroke")), [
    { frames: [{ opacity: 0.2, easing: "cubic-bezier(0.2, 0, 0.6, 1)" }, { opacity: 0 }], ms: 400 },
  ]);
  button.fire("click");
  assert.strictEqual(button.querySelector("yt-touch-feedback-shape"), feedback, "the click does not cut it short");

  for (const [name, target] of [["pointerup", page.bar], ["pointercancel", button]]) {
    press();
    page.events.fire(name, { pointerId: 1, target });
    assert.ok(!pressed());
    assert.strictEqual(runs("Fill").length, 1, "no fading after leaving");
  }
  assert.strictEqual(listening(), before);
});

test("with text, it is built like YouTube's own and keeps the width of the resting word", async () => {
  const page = await openVideo({ buttonText: true }, [youtubeButton({ lit: true })]);
  const button = page.button();
  assert.strictEqual(shown(button)[3], "Transcript");
  assert.ok(button.classList.contains(`${NEXT}IconLeading`));
  assert.ok(!button.classList.contains(`${NEXT}IconButton`));
  assert.deepStrictEqual(button.children.map((c) => c.className), [
    "contribYtLightShapeHost", `${NEXT}Icon`, `${NEXT}ButtonTextContent ${NEXT}ElevatedContent`, `${TOUCH}Host`,
  ]);
  assert.strictEqual(button.style.minWidth, "");
  button.fire("click");
  assert.strictEqual(shown(button)[3], "Copying");
  assert.strictEqual(button.style.minWidth, "140px");
  page.done();
  await settle();
  assert.strictEqual(shown(button)[3], "Copied");
  assert.strictEqual(button.style.minWidth, "140px");
  wait2s(page);
  assert.strictEqual(button.style.minWidth, "");
  assert.strictEqual(page.tip(), null);
});

test("changing Button text changes the button that is there, in any state", async () => {
  const page = await openVideo();
  const button = page.button();
  page.change({ buttonText: { newValue: true } });
  assert.strictEqual(page.button(), button);
  assert.strictEqual(shown(button)[3], "Transcript");
  assert.ok(button.classList.contains(`${NEXT}IconLeading`));
  assert.strictEqual(page.tip(), null);
  button.fire("click");
  page.change({ buttonText: { newValue: false } });
  assert.deepStrictEqual(shown(button), ["ytt-working", "Copying transcript", "true", ""]);
  assert.ok(button.classList.contains(`${NEXT}IconButton`));
  assert.strictEqual(button.style.minWidth, "");
  assert.ok(page.tip());
  // Removed from storage means the default.
  page.change({ buttonText: { newValue: true } });
  page.change({ buttonText: {} });
  assert.strictEqual(shown(button)[3], "");
});

test("the shortcut shows the states and keeps its message", async () => {
  const page = await openVideo();
  page.shortcut();
  assert.strictEqual(shown(page.button())[0], "ytt-working");
  page.done();
  await settle();
  assert.strictEqual(shown(page.button())[0], "ytt-copied");
  assert.strictEqual(page.toast(), "Transcript copied");
  assert.strictEqual(page.status(), "", "not said twice");
});

test("a failure says so and returns the button to rest", async () => {
  const page = await openVideo();
  page.segments = [{ time: "0:01", text: " " }];
  page.button().fire("click");
  await settle();
  assert.strictEqual(page.toast(), "No transcript found");
  assert.strictEqual(shown(page.button())[0], "ytt-rest");
});

test("a new copy within the two seconds is not cut short by the old one", async () => {
  const page = await openVideo();
  const button = page.button();
  button.fire("click");
  page.done();
  await settle();
  button.fire("click");
  wait2s(page);
  assert.strictEqual(shown(button)[0], "ytt-working");
});

test("a button redrawn by YouTube keeps the state", async () => {
  const page = await openVideo();
  const old = page.button();
  old.fire("click");
  page.bar.remove();
  page.actions.append(make("div", { id: "top-level-buttons-computed" }, youtubeButton()));
  page.tick();
  assert.notStrictEqual(page.button(), old);
  assert.strictEqual(shown(page.button())[0], "ytt-working");
});

test("the tooltip shows on hover and keyboard focus, only at rest", async () => {
  const page = await openVideo();
  const button = page.button();
  const tip = page.tip();
  const shown = () => tip.classes.includes("ytt-shown");
  const fade = () => page.timers.findLast((t) => t.ms === 80).run();
  assert.strictEqual(tip.getAttribute("aria-hidden"), "true");
  button.fire("pointerenter");
  assert.ok(tip.open && shown());
  // On the page, which is scrolled by 300.
  assert.deepStrictEqual([tip.style.left, tip.style.top], ["75px", "366px"]);
  button.fire("pointerleave");
  assert.ok(tip.open && !shown(), "it fades before it goes");
  button.fire("pointerenter");
  fade();
  assert.ok(tip.open && shown(), "back before it was gone");
  button.fire("pointerleave");
  fade();
  assert.ok(!tip.open);
  button.fire("focus");
  assert.ok(!shown(), "focus by mouse");
  button.now = ":focus-visible";
  button.fire("focus");
  assert.ok(shown());
  button.fire("click");
  assert.ok(!shown());
  page.done();
  await settle();
  assert.ok(!shown());
  wait2s(page);
  assert.ok(shown(), "back while the focus is still there");
  assert.strictEqual(page.tip(), tip);
});
