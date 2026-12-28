const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const FOLDER = path.join(__dirname, "../tab-out-and-back");
const SCRIPTS = ["logic.js", "background.js"].map((name) => fs.readFileSync(path.join(FOLDER, name), "utf8"));

// Firefox as far as this extension knows it. A window is written as its tabs, "P* A" has P
// pinned, "A (B C)" has B and C in a group. As in Firefox, a tab arrives in a window
// unselected, a move to a place that is not for pinned or unpinned tabs is ignored, and a
// window without tabs closes. A tab that moves joins the group of the tab after it, and one
// that joins a group with tabs.group is unselected. A group without tabs is gone, but one
// whose window closes with its last tab is saved.
function firefox(...strips) {
  const windows = [];
  const tabs = new Map();
  const stored = {};
  const on = {};
  const failing = new Set();
  const before = {};
  let clock = 0;
  let nextId = 100;
  let front;

  const home = (id) => windows.find((w) => w.tabs.some((t) => t.id === id));
  const pins = (w) => w.tabs.filter((t) => t.pinned).length;
  const activate = (w, tab) => {
    w.active = tab;
    w.selected = new Set([tab]);
    tab.lastAccessed = ++clock;
  };
  const groups = new Map();
  const saved = [];
  const members = (id) => windows.flatMap((w) => w.tabs).filter((t) => t.group === id);
  const setGroup = (tab, id) => {
    const old = tab.group;
    tab.group = id;
    if (old !== -1 && !members(old).length) groups.delete(old);
  };
  const groupView = (id) => ({ id, ...groups.get(id), windowId: home(members(id)[0].id).id });
  const view = (w, tab) => ({
    groupId: tab.group,
    id: tab.id, windowId: w.id, index: w.tabs.indexOf(tab), pinned: tab.pinned, incognito: w.incognito,
    active: w.active === tab, highlighted: w.selected.has(tab), lastAccessed: tab.lastAccessed,
  });
  const make = (incognito) => {
    const w = { id: ++nextId, incognito, tabs: [], selected: new Set() };
    windows.push(w);
    return w;
  };
  const take = (tab) => {
    const w = home(tab.id);
    const at = w.tabs.indexOf(tab);
    if (tab.group !== -1 && w.tabs.length === 1) saved.push(tab.group);
    w.tabs.splice(at, 1);
    setGroup(tab, -1);
    w.selected.delete(tab);
    if (!w.tabs.length) windows.splice(windows.indexOf(w), 1);
    else if (w.active === tab) activate(w, w.tabs[Math.min(at, w.tabs.length - 1)]);
    if (front === w && !w.tabs.length) front = windows[0];
  };
  const get = (id) => {
    if (!home(id)) throw new Error(`Invalid tab ID: ${id}`);
    return tabs.get(id);
  };
  const call = (name, body) => async (...args) => {
    await null;
    before[name]?.(...args);
    return body(...args);
  };
  const listener = (name) => ({ addListener: (f) => (on[name] = f) });
  const close = (id) => {
    take(get(id));
    on.removed(id);
  };

  const browser = {
    windows: {
      create: call("create", ({ tabId, incognito }) => {
        const tab = get(tabId);
        if (failing.has(tabId)) throw new Error("no");
        assert.strictEqual(home(tabId).incognito, incognito);
        take(tab);
        const w = make(incognito);
        w.tabs.push(tab);
        activate(w, tab);
        if (fx.lateFocus) setImmediate(() => windows.includes(w) && (front = w));
        else front = w;
        return { id: w.id };
      }),
      getAll: call("getAll", () => windows.map((w) => ({
        id: w.id, incognito: w.incognito, tabs: w.tabs.map((t) => view(w, t)),
      }))),
      update: call("focus", (id) => void (front = windows.find((w) => w.id === id))),
    },
    tabs: {
      get: call("get", (id) => view(home(id), get(id))),
      query: call("query", ({ windowId, currentWindow, active, highlighted }) =>
        windows.filter((w) => (currentWindow ? w === front : w.id === windowId))
          .flatMap((w) => w.tabs.map((t) => view(w, t)))
          .filter((t) => (!active || t.active) && (!highlighted || t.highlighted))),
      move: call("move", (id, { windowId, index }) => {
        const tab = get(id);
        if (failing.has(id)) throw new Error("no");
        const from = home(id);
        const to = windows.find((w) => w.id === windowId);
        if (!to) throw new Error("Invalid window ID");
        if (from.incognito !== to.incognito) return [];
        const last = to.tabs.length - (from === to ? 1 : 0);
        const at = index < 0 ? last : Math.min(index, last);
        if (tab.pinned ? at > pins(to) : at < pins(to)) return [];
        const was = from === to ? to.tabs.indexOf(tab) : Infinity;
        if (was === at) return [view(to, tab)];
        const next = to.tabs[at];
        if (from === to) to.tabs.splice(was, 1);
        else take(tab);
        to.tabs.splice(at, 0, tab);
        setGroup(tab, next && !tab.pinned ? next.group : -1);
        return [view(to, tab)];
      }),
      update: call("update", (id, { pinned, active }) => {
        const tab = get(id);
        const w = home(id);
        if (pinned !== undefined && pinned !== tab.pinned) {
          w.tabs.splice(w.tabs.indexOf(tab), 1);
          w.tabs.splice(pins(w), 0, tab);
          tab.pinned = pinned;
          setGroup(tab, -1);
        }
        if (active) activate(w, tab);
        return view(w, tab);
      }),
      highlight: call("highlight", ({ windowId, tabs: indexes }) => {
        const w = windows.find((one) => one.id === windowId);
        const chosen = indexes.map((index) => w.tabs[index]);
        activate(w, chosen[0]);
        chosen.forEach((tab) => w.selected.add(tab));
      }),
      group: call("group", ({ tabIds, groupId, createProperties }) => {
        if (fx.noGroups) throw new Error("no groups");
        const all = tabIds.map(get);
        const w = home(tabIds[0]);
        assert.ok(all.every((t) => home(t.id) === w && !t.pinned));
        const id = groupId ?? ++nextId;
        if (groupId === undefined) {
          assert.strictEqual(createProperties.windowId, w.id);
          assert.strictEqual(all[0].group, -1);
          groups.set(id, { title: "", color: "blue", collapsed: false });
          setGroup(all[0], id);
        } else if (!groups.has(id)) {
          throw new Error(`No group with id: ${id}`);
        }
        for (const tab of all.filter((t) => t.group !== id)) {
          const first = w.tabs.indexOf(members(id)[0]);
          const left = groupId !== undefined && w.tabs.indexOf(tab) < first;
          w.tabs.splice(w.tabs.indexOf(tab), 1);
          const start = w.tabs.indexOf(members(id)[0]);
          w.tabs.splice(left ? start : start + members(id).length, 0, tab);
          setGroup(tab, id);
        }
        all.filter((t) => t !== w.active).forEach((t) => w.selected.delete(t));
        return id;
      }),
      ungroup: call("ungroup", (tabId) => {
        const tab = get(tabId);
        const w = home(tabId);
        const all = members(tab.group);
        if (!all.length) return;
        // The first one goes before the rest of the group, where it is, any other after it.
        if (tab !== all[0]) {
          w.tabs.splice(w.tabs.indexOf(tab), 1);
          w.tabs.splice(w.tabs.indexOf(all.filter((t) => t !== tab).at(-1)) + 1, 0, tab);
        }
        setGroup(tab, -1);
      }),
      onRemoved: listener("removed"),
    },
    tabGroups: {
      query: call("groups", () => [...groups.keys()].map(groupView)),
      update: call("updateGroup", (id, changes) => {
        if (!groups.has(id)) throw new Error(`No group with id: ${id}`);
        Object.assign(groups.get(id), changes);
      }),
    },
    storage: { session: {
      get: call("read", (keys) =>
        JSON.parse(JSON.stringify(keys === null ? stored
          : Object.fromEntries([].concat(keys).filter((k) => k in stored).map((k) => [k, stored[k]]))))),
      set: call("write", (values) => void Object.assign(stored, JSON.parse(JSON.stringify(values)))),
      remove: call("forget", (names) => [].concat(names).forEach((k) => delete stored[k])),
    } },
    commands: { onCommand: listener("command") },
    menus: { onClicked: listener("menu"), create() {} },
    runtime: { onStartup: { addListener() {} } },
  };

  const ids = {};
  const add = (word, w = front, group = -1) => {
    const tab = { id: ++nextId, name: word[0], pinned: word.endsWith("*"), lastAccessed: ++clock, group };
    ids[tab.name] = tab.id;
    tabs.set(tab.id, tab);
    w.tabs.push(tab);
  };
  const open = (strip, incognito = false) => {
    const w = make(incognito);
    let group = -1;
    for (const word of strip.split(" ")) {
      if (word.startsWith("(")) {
        group = ++nextId;
        groups.set(group, { title: `group of ${word[1]}`, color: "red", collapsed: false });
      }
      add(word.replace(/[()]/g, ""), w, group);
      if (word.endsWith(")")) group = -1;
    }
    activate(w, w.tabs[0]);
  };
  strips.forEach((strip) => open(strip));
  front = windows[0];

  const warnings = [];
  const context = vm.createContext({ browser, console: { warn: (...all) => warnings.push(all) } });
  for (const script of SCRIPTS) vm.runInContext(script, context);
  // Longer than any move here takes.
  const settle = async () => {
    for (let i = 0; i < 20; i++) await new Promise(setImmediate);
  };
  const fx = {
    ids, open, add, close, saved,
    // The groups by the names of their tabs, and what can be done to them by hand.
    get groups() {
      return Object.fromEntries([...groups].map(([id, { title, color, collapsed }]) =>
        [members(id).map((t) => t.name).join(""), `${title}, ${color}${collapsed ? ", collapsed" : ""}`]));
    },
    look: (name, changes) => Object.assign(groups.get(tabs.get(ids[name]).group), changes),
    dissolve: (name) => members(tabs.get(ids[name]).group).forEach((t) => setGroup(t, -1)),
    groupOf: (name) => tabs.get(ids[name]).group,
    leave: (name) => setGroup(tabs.get(ids[name]), -1),
    join(names) {
      const id = ++nextId;
      groups.set(id, { title: "by hand", color: "green", collapsed: false });
      names.split(" ").forEach((name) => setGroup(tabs.get(ids[name]), id));
    }, failing, before, warnings, stored, settle,
    // The first is the active one.
    select(names) {
      const chosen = names.split(" ").map((name) => tabs.get(ids[name]));
      front = home(chosen[0].id);
      activate(front, chosen[0]);
      chosen.forEach((tab) => front.selected.add(tab));
    },
    tap: () => on.command("toggle-tab"),
    async press() {
      on.command("toggle-tab");
      await settle();
    },
    async menu(name) {
      on.menu({ menuItemId: "toggle-tab" }, { id: ids[name] });
      await settle();
    },
    // Every window: its tabs, the front one first.
    get shown() {
      const text = (w) => w.tabs.map((t, i) => {
        const edge = (other) => t.group !== -1 && other?.group !== t.group;
        const name = t.name + (t.pinned ? "*" : "");
        return (edge(w.tabs[i - 1]) ? "(" : "") + name + (edge(w.tabs[i + 1]) ? ")" : "");
      }).join(" ");
      return [front, ...windows.filter((w) => w !== front)].map(text);
    },
    // In the front window, the active one first.
    get selected() {
      const others = front.tabs.filter((t) => front.selected.has(t) && t !== front.active);
      return [front.active, ...others].map((t) => t.name).join(" ");
    },
  };
  return fx;
}

// Out, and back with the same key: everything is as it was.
async function roundTrip(strip, selection, out, left) {
  const fx = firefox(strip);
  fx.select(selection);
  await fx.press();
  assert.deepStrictEqual(fx.shown, [out, left]);
  assert.strictEqual(fx.selected, selection);
  await fx.press();
  assert.deepStrictEqual(fx.shown, [strip]);
  assert.strictEqual(fx.selected, selection);
  assert.deepStrictEqual(fx.stored, {});
  assert.deepStrictEqual(fx.warnings, []);
  assert.deepStrictEqual(fx.saved, []);
}

test("one tab goes out and back", () => roundTrip("A B C", "B", "B", "A C"));
test("one pinned tab goes out and back", () => roundTrip("P* Q* A", "P", "P*", "Q* A"));
test("adjacent tabs go out and back together", () => roundTrip("A B C D", "C B", "B C", "A D"));
test("tabs that are apart go out and back together", () => roundTrip("A B C D E F", "D B F", "B D F", "A C E"));
test("pinned and unpinned tabs go together and stay so", () =>
  roundTrip("P* Q* R* A B C", "B P R", "P* R* B", "Q* A C"));

test("a whole window joins the most recent other one, in order", async () => {
  const fx = firefox("A B P", "X Y", "S* Z");
  fx.select("B A P");
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["S* Z A B P", "X Y"]);
  assert.strictEqual(fx.selected, "B A P");

  const pinned = firefox("P* A", "S* Z");
  pinned.select("A P");
  await pinned.press();
  assert.deepStrictEqual(pinned.shown, ["S* P* Z A"]);
});

test("a whole window with no other of its kind stays", async () => {
  const fx = firefox("A B");
  fx.open("X Y", true);
  fx.select("A B");
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["A B", "X Y"]);
  assert.strictEqual(fx.selected, "A B");
});

test("private tabs come back to their private window", async () => {
  const fx = firefox("A B");
  fx.open("X Y Z", true);
  fx.select("X Z");
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["X Z", "A B", "Y"]);
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["X Y Z", "A B"]);
});

test("each of a group can go back alone, in any order", async () => {
  for (const order of ["B D E", "B E D", "D B E", "D E B", "E B D", "E D B"]) {
    const fx = firefox("A B C D E F");
    fx.select("B D E");
    await fx.press();
    const [first, ...rest] = order.split(" ");
    fx.select(first);
    await fx.press();
    const now = "ABCDEF".split("").filter((name) => !rest.includes(name)).join(" ");
    assert.deepStrictEqual(fx.shown, [now, "B D E".split(" ").filter((n) => n !== first).join(" ")], order);
    fx.select(rest.join(" "));
    await fx.press();
    assert.deepStrictEqual(fx.shown, ["A B C D E F"], order);
  }
});

test("the leading tab decides for tabs of both kinds", async () => {
  // N is opened in the window of B and C.
  const fx = async (selection) => {
    const one = firefox("A B C D");
    one.select("B C");
    await one.press();
    one.add("N");
    one.select(selection);
    await one.press();
    return one;
  };
  assert.deepStrictEqual((await fx("C B N")).shown, ["A B C D N"]);
  const out = await fx("N C");
  assert.deepStrictEqual(out.shown, ["C N", "A D", "B"]);
  await out.press();
  assert.deepStrictEqual(out.shown, ["B C N", "A D"]);
  assert.strictEqual(out.selected, "N C");
});

test("only the leading tab's record counts for the direction", () => {
  const { plan } = require("../tab-out-and-back/logic.js");
  const tab = (id, windowId, index) => ({ id, windowId, index, pinned: false, incognito: false });
  const windows = [
    { id: 1, incognito: false, tabs: [tab(11, 1, 0), tab(14, 1, 1)] },
    { id: 2, incognito: false, tabs: [tab(12, 2, 0), tab(15, 2, 1), tab(13, 2, 2), tab(16, 2, 3)] },
  ];
  const records = {
    12: { fromWindow: 1, index: 1, before: [], toWindow: 2 },
    13: { fromWindow: 1, index: 2, before: [12], toWindow: 2 },
  };
  const back = plan([12, 13, 15], 13, records, windows);
  assert.strictEqual(back.action, "return");
  const places = (step) => step.moves.map((m) => [m.tab.id, m.windowId, m.index]);
  assert.deepStrictEqual(places(back), [[12, 1, 1], [13, 1, 2], [15, 1, -1]]);
  const away = plan([12, 13, 15], 15, records, windows);
  assert.strictEqual(away.action, "detach");
  assert.deepStrictEqual(away.tabs.map((t) => t.id), [12, 15, 13]);
  // The whole window, led by the new one: all to the end, in order.
  const all = plan([12, 13, 15, 16], 15, records, windows);
  assert.deepStrictEqual(places(all), [12, 15, 13, 16].map((id) => [id, 1, -1]));
});

test("a group whose window is gone joins the most recent one", async () => {
  const fx = firefox("A B C", "X Y");
  fx.select("A B");
  await fx.press();
  fx.close(fx.ids.C);
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["X Y A B"]);
  assert.strictEqual(fx.selected, "A B");
});

test("a tab that closes or fails on the way does not keep the others", async () => {
  // On the way out: the leading one, before there is a window, and another.
  for (const gone of ["C", "D"]) {
    const fx = firefox("P* A B C D E");
    fx.select("C P D E");
    fx.before.create = () => {
      delete fx.before.create;
      fx.close(fx.ids[gone]);
    };
    await fx.press();
    const out = ["P*", "C", "D", "E"].filter((name) => name !== gone).join(" ");
    assert.deepStrictEqual(fx.shown, [out, "A B"], gone);
    await fx.press();
    assert.deepStrictEqual(fx.shown, [`P* A B ${out.slice(3)}`], gone);
  }
  // On the way back.
  const fx = firefox("P* A B C D E");
  fx.select("D P B");
  await fx.press();
  fx.before.move = (id) => {
    if (id !== fx.ids.B) return;
    delete fx.before.move;
    fx.close(id);
  };
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["P* A C D E"]);
  assert.strictEqual(fx.selected, "D P");

  // One that Firefox does not let go stays, and is pinned again.
  const stuck = firefox("P* Q* A B");
  stuck.select("B P Q");
  stuck.failing.add(stuck.ids.P);
  await stuck.press();
  assert.deepStrictEqual(stuck.shown, ["Q* B", "P* A"]);
  assert.strictEqual(stuck.selected, "B Q");
});

test("the menu takes the selected tabs only from one of them", async () => {
  const inside = firefox("A B C D");
  inside.select("A C");
  await inside.menu("C");
  assert.deepStrictEqual(inside.shown, ["A C", "B D"]);
  assert.strictEqual(inside.selected, "C A");

  const outside = firefox("A B C D");
  outside.select("A C");
  await outside.menu("D");
  assert.deepStrictEqual(outside.shown, ["D", "A B C"]);
});

test("a press during a move is for the same tabs", async () => {
  for (const [presses, shown] of [[2, ["A B C D"]], [3, ["B D", "A C"]], [4, ["A B C D"]]]) {
    // At every moment of the first move.
    for (let moment = 0; moment < 200; moment += 3) {
      const fx = firefox("A B C D");
      fx.select("D B");
      fx.tap();
      for (let i = 0; i < moment; i++) await null;
      for (let i = 1; i < presses; i++) fx.tap();
      await fx.settle();
      assert.deepStrictEqual(fx.shown, shown, `${presses} presses, ${moment}`);
      assert.strictEqual(fx.selected, "D B");
    }
  }
});

test("a second press does not depend on the new window having the focus yet", async () => {
  const fx = firefox("A B C D");
  fx.lateFocus = true;
  fx.select("D B");
  fx.tap();
  fx.tap();
  await fx.settle();
  assert.deepStrictEqual(fx.shown, ["A B C D"]);
  assert.strictEqual(fx.selected, "D B");
});

// Groups

const RED = (first) => `group of ${first}, red`;

test("a whole group goes out and back as a group", async () => {
  await roundTrip("A (B C) D", "C B", "(B C)", "A D");
  await roundTrip("(B C) D", "B C", "(B C)", "D");
  await roundTrip("A (B C)", "B C", "(B C)", "A");
  await roundTrip("A (B) C", "B", "(B)", "A C");
  await roundTrip("(A) (B C) (D)", "C B", "(B C)", "(A) (D)");
});
test("each of several groups stays its own", () =>
  roundTrip("P* A (B C) (D E) F (G H)", "G P B C D E H", "P* (B C) (D E) (G H)", "A F"));
test("some tabs of a group go out without it, and back into it", async () => {
  await roundTrip("A (B C D) E", "C", "C", "A (B D) E");
  await roundTrip("A (B C D) E", "B D", "B D", "A (C) E");
  await roundTrip("A (B C D) E", "D B E", "B D E", "A (C)");
  await roundTrip("(B C) (D E)", "C D", "C D", "(B) (E)");
});
test("a tab that had no group gets none where it lands", async () => {
  await roundTrip("A (B C) D", "A", "A", "(B C) D");
  await roundTrip("A (B C) D", "D A", "A D", "(B C)");
  await roundTrip("A (B C) D (E F)", "D", "D", "A (B C) (E F)");
  await roundTrip("A (B C) D (E F)", "D C", "C D", "A (B) (E F)");
});

test("a group keeps its name, colour and state", async () => {
  const fx = firefox("A (B C) D");
  fx.look("B", { title: "Trip", color: "grey" });
  fx.select("B C");
  await fx.press();
  assert.deepStrictEqual(fx.groups, { BC: "Trip, grey" });
  // What is changed meanwhile counts.
  fx.look("B", { title: "Home", color: "pink" });
  await fx.press();
  assert.deepStrictEqual(fx.groups, { BC: "Home, pink" });

  // Collapsed, but not over the active tab.
  const folded = firefox("A (B C) D");
  folded.look("B", { collapsed: true });
  folded.select("D B C");
  await folded.press();
  assert.deepStrictEqual(folded.groups, { BC: `${RED("B")}, collapsed` });
  await folded.press();
  assert.deepStrictEqual(folded.shown, ["A (B C) D"]);
  assert.deepStrictEqual(folded.groups, { BC: `${RED("B")}, collapsed` });
  folded.select("B C");
  await folded.press();
  assert.deepStrictEqual(folded.groups, { BC: RED("B") });

  // Nor when it returns into one collapsed meanwhile.
  const one = firefox("A (B C) D");
  one.select("B");
  await one.press();
  one.look("C", { collapsed: true });
  await one.press();
  assert.deepStrictEqual(one.groups, { BC: RED("B") });
});

test("a group comes back tab by tab, in any order", async () => {
  for (const order of ["BCD", "BDC", "CBD", "CDB", "DBC", "DCB"]) {
    const fx = firefox("A (B C D) E");
    fx.look("B", { title: "Trip" });
    fx.select("B C D");
    await fx.press();
    let back = "";
    for (const name of order) {
      fx.select(name);
      await fx.press();
      back = [...back, name].sort().join("");
      assert.strictEqual(fx.shown[0], `A (${[...back].join(" ")}) E`, order);
      assert.strictEqual(fx.groups[back], "Trip, red");
    }
    assert.deepStrictEqual(fx.stored, {});
    assert.deepStrictEqual(fx.saved, []);
  }
});

test("tabs moved out one after the other find their group again, in any order", async () => {
  for (const order of ["BCD", "BDC", "CBD", "CDB", "DBC", "DCB"]) {
    const fx = firefox("A (B C D) E");
    for (const name of "BCD") {
      fx.select(name);
      await fx.press();
    }
    assert.strictEqual(fx.shown.length, 4);
    for (const name of order) {
      fx.select(name);
      await fx.press();
    }
    assert.deepStrictEqual(fx.shown, ["A (B C D) E"], order);
    assert.deepStrictEqual(fx.stored, {});
  }
});

test("a group removed on purpose stays removed", async () => {
  // In the new window.
  const out = firefox("A (B C) D");
  out.select("B C");
  await out.press();
  out.dissolve("B");
  await out.press();
  assert.deepStrictEqual(out.shown, ["A B C D"]);

  // One tab of it, in the new window.
  const one = firefox("A (B C D) E");
  one.select("B C D");
  await one.press();
  one.leave("D");
  await one.press();
  assert.deepStrictEqual(one.shown, ["A (B C) D E"]);

  // In the window it is from, with a tab still out.
  const origin = firefox("A (B C) D");
  origin.select("C");
  await origin.press();
  origin.dissolve("B");
  await origin.press();
  assert.deepStrictEqual(origin.shown, ["A B C D"]);

  // There, after a part came back.
  const part = firefox("A (B C D) E");
  part.select("B C D");
  await part.press();
  part.select("B");
  await part.press();
  part.dissolve("B");
  part.select("C D");
  await part.press();
  assert.deepStrictEqual(part.shown, ["A B C D E"]);
});

test("a group whose other tabs were closed is made again", async () => {
  const fx = firefox("A D (B C)");
  fx.look("B", { title: "Trip" });
  fx.select("C");
  await fx.press();
  fx.close(fx.ids.B);
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["A D (C)"]);
  assert.deepStrictEqual(fx.groups, { C: "Trip, red" });
});

test("a tab finds its place in a group that is elsewhere by now", async () => {
  const fx = firefox("A (B C D) E F");
  fx.select("C");
  await fx.press();
  fx.close(fx.ids.A);
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["(B C D) E F"]);
});

test("a tab opened in the group out there comes back with it", async () => {
  const fx = firefox("A (B C) D");
  fx.select("B C");
  await fx.press();
  fx.add("N", undefined, fx.groupOf("B"));
  fx.select("B C N");
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["A (B C N) D"]);
});

test("groups made by hand", async () => {
  // Side by side again, they stay a group.
  const near = firefox("A B C D");
  near.select("B C");
  await near.press();
  near.join("B C");
  await near.press();
  assert.deepStrictEqual(near.shown, ["A (B C) D"]);
  assert.deepStrictEqual(near.groups, { BC: "by hand, green" });
  // Apart, each goes to its own place.
  const apart = firefox("A B C D");
  apart.select("B D");
  await apart.press();
  apart.join("B D");
  await apart.press();
  assert.deepStrictEqual(apart.shown, ["A B C D"]);
});

test("a whole window joins another with its groups", async () => {
  const fx = firefox("P* (A B) C (D)", "X (Y Z)");
  fx.select("C P A B D");
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["P* X (Y Z) (A B) C (D)"]);
  assert.strictEqual(fx.selected, "C P A B D");
  assert.deepStrictEqual(fx.saved, []);

  // Also when the window they are from is gone.
  const gone = firefox("A (B C)", "X (Y Z)");
  gone.select("B C");
  await gone.press();
  gone.close(gone.ids.A);
  await gone.press();
  assert.deepStrictEqual(gone.shown, ["X (Y Z) (B C)"]);
});

test("a group that loses a tab on the way is still made", async () => {
  const fx = firefox("A (B C D) E");
  fx.select("B C D");
  fx.before.create = () => {
    delete fx.before.create;
    fx.close(fx.ids.C);
  };
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["(B D)", "A E"]);
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["A (B D) E"]);
});

test("tabs move even if grouping fails", async () => {
  const fx = firefox("A (B C) D");
  fx.noGroups = true;
  fx.select("C B");
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["B C", "A D"]);
  assert.strictEqual(fx.selected, "C B");
  await fx.press();
  assert.deepStrictEqual(fx.shown, ["A B C D"]);
  assert.strictEqual(fx.selected, "C B");
  assert.ok(fx.warnings.length);
});

test("quick presses keep groups", async () => {
  for (let moment = 0; moment < 300; moment += 3) {
    const fx = firefox("A (B C) (D E) F");
    fx.select("E B C");
    fx.tap();
    for (let i = 0; i < moment; i++) await null;
    fx.tap();
    await fx.settle();
    assert.deepStrictEqual(fx.shown, ["A (B C) (D E) F"], `${moment}`);
    assert.strictEqual(fx.selected, "E B C");
  }
});

test("tab groups are the only permission added", () => {
  const { permissions } = require("../tab-out-and-back/manifest.json");
  assert.deepStrictEqual(permissions, ["menus", "storage", "tabGroups"]);
});
