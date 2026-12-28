const { plan, inGroup, mergeOrder, homeOf, placeOf } = globalThis.tabLogic;
const MENU_ID = "toggle-tab";

// Kept in session storage: the background page is unloaded when idle, and tab
// ids mean nothing after a restart.
const key = (tabId) => `tab-${tabId}`;
const groupKey = (id) => `group-${id}`;

const warn = (error) => console.warn("Tab Out and Back:", error);

// Firefox will not move a pinned tab between windows: unpin it on the way.
const unpin = (tab) => tab.pinned && browser.tabs.update(tab.id, { pinned: false });
const pinAgain = (tab) => tab.pinned && browser.tabs.update(tab.id, { pinned: true }).catch(warn);

const moveInto = async (tabId, windowId, index) =>
  [].concat(await browser.tabs.move(tabId, { windowId, index })).length > 0;

// Makes the leading tab active and selects the others of its window with it, so that
// the next press is for all of them. A tab arrives in a window unselected.
async function select(windowId, leadId, ids) {
  if (ids.length < 2) return browser.tabs.update(leadId, { active: true });
  const tabs = await browser.tabs.query({ windowId });
  const indexOf = (id) => tabs.find((t) => t.id === id)?.index;
  // The first one becomes the active one.
  const indexes = [leadId, ...ids.filter((id) => id !== leadId)].map(indexOf);
  return browser.tabs.highlight({ windowId, tabs: indexes.filter((index) => index !== undefined) });
}

// The tab groups of all windows, by id. Without them tabs still move.
async function readGroups() {
  try {
    return Object.fromEntries((await browser.tabGroups.query({})).map((group) => [group.id, group]));
  } catch (error) {
    warn(error);
    return {};
  }
}

// look: the name, colour and state of the group. A collapsed one would hide the active
// tab. Gives the id, or null: a group that fails keeps no tab from moving.
async function makeGroup(ids, windowId, look, hasActive) {
  try {
    const there = (await browser.tabs.query({ windowId })).map((t) => t.id);
    const tabIds = ids.filter((id) => there.includes(id));
    if (!tabIds.length) return null;
    const id = await browser.tabs.group({ tabIds, createProperties: { windowId } });
    const { title, color, collapsed } = look;
    await browser.tabGroups.update(id, { title, color, collapsed: collapsed && !hasActive }).catch(warn);
    return id;
  } catch (error) {
    warn(error);
    return null;
  }
}

// The groups the moved tabs were in. One that lost all its tabs is made again in the new
// window. Gives the histories, by the id each group had.
async function groupsOut(lead, placed, own, windowId, { groups, histories }) {
  const result = {};
  const ids = [...new Set(placed.filter(inGroup).map((t) => t.groupId))].filter((id) => groups[id]);
  if (!ids.length) return result;
  const left = await readGroups();
  for (const id of ids) {
    const { title, color, collapsed } = groups[id];
    const old = histories.find((h) => h.home === id) || { key: id, tabs: [], out: null };
    const now = own.tabs.filter((t) => t.groupId === id).map((t) => t.id);
    const history = { ...old, tabs: mergeOrder(old.tabs, now), home: id, title, color, collapsed };
    if (!left[id]) {
      const members = placed.filter((t) => t.groupId === id).sort((a, b) => a.index - b.index);
      history.home = null;
      history.out = await makeGroup(members.map((t) => t.id), windowId, groups[id], members.includes(lead));
    }
    result[id] = history;
  }
  return result;
}

// One tab that fails, or is closed meanwhile, does not keep the others.
async function detach({ lead, tabs, own }, state) {
  let windowId;
  const placed = [];
  for (const tab of [lead, ...tabs.filter((t) => t !== lead)]) {
    try {
      await unpin(tab);
      if (windowId === undefined) {
        windowId = (await browser.windows.create({ tabId: tab.id, incognito: tab.incognito })).id;
      } else if (!(await moveInto(tab.id, windowId, placed.filter((t) => t.index < tab.index).length))) {
        continue;
      }
      placed.push(tab);
    } catch (error) {
      warn(error);
    }
  }
  // Each goes after those already pinned, so in order.
  for (const tab of tabs) await pinAgain(tab);
  if (!placed.length) return;
  const histories = await groupsOut(placed[0], placed, own, windowId, state);
  const records = placed.map((tab) => {
    const history = histories[tab.groupId];
    return [key(tab.id), {
      fromWindow: tab.windowId,
      index: tab.index,
      before: tabs.filter((t) => t.index < tab.index).map((t) => t.id),
      toWindow: windowId,
      // out: the group it went out in, if all of that group did.
      ...(history && { group: history.key, out: history.home === null ? history.out : null }),
    }];
  });
  const kept = Object.values(histories).map((history) => [groupKey(history.key), history]);
  await browser.storage.session.set(Object.fromEntries([...records, ...kept]));
  // Last, since Firefox unselects a tab that joins a group.
  if (placed.length > 1) await select(windowId, placed[0].id, placed.map((t) => t.id));
}

async function moveBack(move, lead, state) {
  const { tab, windowId, history } = move;
  // Into the window first, then to the exact place.
  if (!(await moveInto(tab.id, windowId, -1))) return false;
  if (tab.pinned) await browser.tabs.update(tab.id, { pinned: true });
  const home = history ? homeOf(history, windowId, state.windows, state.groups) : null;
  const others = (await browser.tabs.query({ windowId })).filter((t) => t.id !== tab.id);
  await moveInto(tab.id, windowId, placeOf(move, home, others));
  await joinGroup(move, home, lead, state).catch(warn);
  return true;
}

// A tab lands in the group of the tab after it, be it its own or not.
async function joinGroup({ tab, windowId, history }, home, lead, { groups }) {
  const now = await browser.tabs.get(tab.id);
  if (groups[home]) {
    if (now.groupId !== home) await browser.tabs.group({ groupId: home, tabIds: [tab.id] });
    if (tab === lead.tab) await browser.tabGroups.update(home, { collapsed: false });
    return;
  }
  if (inGroup(now)) await browser.tabs.ungroup(tab.id);
  if (home !== "new") return;
  const look = groups[history.out] || history;
  const id = await makeGroup([tab.id], windowId, look, lead.history === history);
  if (id === null) return;
  // Those that follow, now or later, join it.
  history.home = id;
  groups[id] = { ...look, id, windowId };
  await browser.storage.session.set({ [groupKey(history.key)]: history });
}

async function bringBack({ lead, moves, own }, state) {
  const leading = moves.find((move) => move.tab === lead);
  const moved = [];
  for (const move of moves) {
    try {
      // Firefox may save a group whose window closes. The last tab leaves it first.
      if (inGroup(move.tab) && moved.length === own.tabs.length - 1) {
        await browser.tabs.ungroup(move.tab.id).catch(warn);
      }
      await unpin(move.tab);
      if (!(await moveBack(move, leading, state))) continue;
      moved.push(move);
      await browser.storage.session.remove(key(move.tab.id));
    } catch (error) {
      warn(error);
    } finally {
      await pinAgain(move.tab);
    }
  }
  const front = moved.find((move) => move.tab === lead) || moved[0];
  if (!front) return;
  const { windowId } = front;
  await groupFresh(moved, lead, state);
  await select(windowId, front.tab.id, moved.filter((m) => m.windowId === windowId).map((m) => m.tab.id));
  await browser.windows.update(windowId, { focused: true });
  await forgetGroups();
}

// Groups with no history. Their tabs may now be apart, each in its own old place, and
// then stay there.
async function groupFresh(moved, lead, { groups }) {
  for (const id of new Set(moved.map((move) => move.fresh).filter((id) => groups[id]))) {
    const members = moved.filter((move) => move.fresh === id);
    const { windowId } = members[0];
    const ids = members.map((move) => move.tab.id);
    const tabs = await browser.tabs.query({ windowId });
    const places = tabs.filter((t) => ids.includes(t.id)).map((t) => t.index);
    if (Math.max(...places) - Math.min(...places) !== places.length - 1) continue;
    await makeGroup(ids, windowId, groups[id], ids.includes(lead.id));
  }
}

// A history is of use as long as a tab of it is out.
async function forgetGroups() {
  const stored = Object.entries(await browser.storage.session.get(null));
  const used = stored.map(([, record]) => record.group).filter((id) => id !== undefined).map(groupKey);
  const kept = stored.map(([name]) => name).filter((name) => name.startsWith("group-"));
  await browser.storage.session.remove(kept.filter((name) => !used.includes(name)));
}

async function toggle({ leadId, ids }) {
  // Everything is read here, before anything moves.
  const windows = await browser.windows.getAll({ populate: true, windowTypes: ["normal"] });
  const groups = await readGroups();
  const stored = await browser.storage.session.get(null);
  const records = Object.fromEntries(ids.map((id) => [id, stored[key(id)]]));
  const histories = Object.keys(stored).filter((name) => name.startsWith("group-")).map((name) => stored[name]);
  const step = plan(ids, leadId, records, windows, histories);
  const state = { windows, groups, histories };
  if (step.action === "detach") await detach(step, state);
  if (step.action === "return") await bringBack(step, state);
}

// The selected tabs, if this is one of them. The active tab always is.
async function groupOf(tab) {
  const ids = (await browser.tabs.query({ windowId: tab.windowId, highlighted: true })).map((t) => t.id);
  return { leadId: tab.id, ids: ids.includes(tab.id) ? ids : [tab.id] };
}

// One group at a time, so that a repeated key press sees the previous result.
let queue = Promise.resolve();
let waiting = 0;
let latest = null;
function enqueue(findGroup) {
  waiting += 1;
  queue = queue
    .then(async () => {
      latest = await findGroup();
      if (latest) await toggle(latest);
    })
    .catch(warn)
    .finally(() => (waiting -= 1));
}

browser.commands.onCommand.addListener((command) => {
  if (command !== "toggle-tab") return;
  // While tabs are on their way, the active tab may be any. A press is for them.
  const again = waiting > 0;
  enqueue(async () => {
    if (again && latest) return latest;
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    return tab ? groupOf(tab) : null;
  });
});

browser.menus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_ID && tab) enqueue(async () => groupOf(await browser.tabs.get(tab.id)));
});

function createMenu() {
  // Reading lastError silences the complaint when the item already exists.
  browser.menus.create(
    { id: MENU_ID, title: "Move to New Window or Back", contexts: ["tab"] },
    () => void browser.runtime.lastError,
  );
}
// Now, and after a browser restart, which would not otherwise start this page.
createMenu();
browser.runtime.onStartup.addListener(createMenu);

browser.tabs.onRemoved.addListener((tabId) => browser.storage.session.remove(key(tabId)));
