// Pure logic: where tabs should go.
(() => {
  // The window, other than the tab's own, whose tabs were used most recently.
  // Private and normal windows never mix.
  function mostRecentOther(tab, windows) {
    const used = (w) => Math.max(0, ...w.tabs.map((t) => t.lastAccessed || 0));
    const others = windows.filter((w) => w.id !== tab.windowId && w.incognito === tab.incognito);
    return others.sort((a, b) => used(b) - used(a))[0] || null;
  }

  // A record counts only while the tab is still in the window we made for it.
  const isDetached = (tab, record) => Boolean(record) && record.toWindow === tab.windowId;

  // The window a detached tab came from, if it is still there.
  function originOf(tab, record, windows) {
    if (!isDetached(tab, record)) return undefined;
    return windows.find(
      (w) => w.id === record.fromWindow && w.id !== tab.windowId && w.incognito === tab.incognito,
    );
  }

  // record: where this tab was detached from and to, if it was.
  // windows: every normal window, with its tabs.
  // count: how many tabs of its window go with it, itself included.
  function decide(tab, record, windows, count = 1) {
    const own = windows.find((w) => w.id === tab.windowId);
    if (!own) return { action: "none" };
    if (isDetached(tab, record)) {
      const origin = originOf(tab, record, windows);
      if (origin) return { action: "return", windowId: origin.id, index: record.index };
    } else if (own.tabs.length > count) {
      return { action: "detach" };
    }
    const other = mostRecentOther(tab, windows);
    return other ? { action: "return", windowId: other.id, index: -1 } : { action: "none" };
  }

  // Tab groups. A tab without one has groupId -1. What is remembered of a group is its
  // history: { key, tabs, home, out, title, color, collapsed }.
  // tabs: every tab it had, in order. home: its id in the window it is from, null once
  // all its tabs were moved out. out: its id in the window made for them, or null.
  const inGroup = (tab) => tab.groupId !== undefined && tab.groupId !== -1;

  // The order of a group now, with those of its tabs that are elsewhere in between.
  function mergeOrder(old, now) {
    const all = [...now];
    old.forEach((id, i) => {
      if (all.includes(id)) return;
      const previous = old.slice(0, i).reverse().find((other) => all.includes(other));
      all.splice(previous === undefined ? 0 : all.indexOf(previous) + 1, 0, id);
    });
    return all;
  }

  // The group a returning tab belongs to: a history, or the id of a group that was made
  // since and has all its tabs among those returning.
  function belongsTo(tab, record, histories, tabs, own) {
    if (tab.pinned) return {};
    const recorded = record && histories.find((h) => h.key === record.group);
    if (inGroup(tab)) {
      const history = histories.find((h) => h.out === tab.groupId) || recorded;
      if (history) return { history };
      const whole = own.tabs.every((t) => t.groupId !== tab.groupId || tabs.includes(t));
      return whole ? { fresh: tab.groupId } : {};
    }
    // It was taken out of the group it was moved out with.
    if (!recorded || record.out !== null) return {};
    return { history: recorded };
  }

  // Where that group is in a window: its id, "new" if it is to be made again, or null if
  // it was removed on purpose. windows: as before anything moved. groups: by id.
  function homeOf(history, windowId, windows, groups) {
    if (groups[history.home]?.windowId === windowId) return history.home;
    if (history.home === null) return history.out === null || groups[history.out] ? "new" : null;
    // With tabs of it still there it was ungrouped. Otherwise they were closed or moved.
    const there = windows.find((w) => w.id === windowId)?.tabs || [];
    return there.some((t) => history.tabs.includes(t.id)) ? null : "new";
  }

  // The place of a returning tab, valid in the window. others: the tabs there.
  function placeOf({ tab, index, before, history }, home, others) {
    const start = others.findIndex((t) => inGroup(t) && t.groupId === home);
    if (start >= 0) {
      // In its group, before the first tab that came after it.
      const members = others.filter((t) => t.groupId === home);
      const order = history.tabs.indexOf(tab.id);
      const next = order < 0 ? -1 : members.findIndex((t) => history.tabs.indexOf(t.id) > order);
      return start + (next < 0 ? members.length : next);
    }
    const pinnedCount = others.filter((t) => t.pinned).length;
    const now = indexNow(index, before, others.map((t) => t.id));
    return clampIndex(now, tab.pinned, pinnedCount, others.length);
  }

  // What to do with several tabs. The leading one decides for all of them.
  // records: the record of each tab that has one, by tab id.
  function plan(ids, leadId, records, windows, histories = []) {
    const found = windows.flatMap((w) => w.tabs).filter((t) => ids.includes(t.id));
    // Should the leading tab be closed by now, the next one leads.
    const lead = found.find((t) => t.id === leadId) || found[0];
    if (!lead) return { action: "none" };
    const tabs = found.filter((t) => t.windowId === lead.windowId).sort((a, b) => a.index - b.index);
    const step = decide(lead, records[lead.id], windows, tabs.length);
    if (step.action === "none") return step;
    const own = windows.find((w) => w.id === lead.windowId);
    if (step.action === "detach") return { action: "detach", lead, tabs, own };

    // Without the leading tab's record all of them go to the end.
    const known = isDetached(lead, records[lead.id]);
    const moves = tabs.map((tab) => {
      const record = known && isDetached(tab, records[tab.id]) ? records[tab.id] : undefined;
      const origin = originOf(tab, record, windows);
      return {
        tab,
        ...(origin
          ? { windowId: origin.id, index: record.index, before: record.before }
          : { windowId: step.windowId, index: -1 }),
        ...belongsTo(tab, record, known ? histories : [], tabs, own),
      };
    });
    // From the left, so that each finds the tabs before it in place. The ends last.
    const order = (move) => (move.index < 0 ? Infinity : move.index);
    moves.sort((a, b) => (order(a) === order(b) ? 0 : order(a) - order(b)));
    return { action: "return", lead, moves, own };
  }

  // Indexes were read before anything moved. So those of the group that were before
  // this tab and are not in the window, still out or closed, leave it further left.
  // before: their ids. present: the ids of the tabs in the window.
  function indexNow(index, before = [], present = []) {
    return index < 0 ? index : index - before.filter((id) => !present.includes(id)).length;
  }

  // A position valid in the target window: pinned tabs stay among the pinned
  // ones, others after them. index -1 means the end. The counts are of the
  // target window without the moving tab.
  function clampIndex(index, pinned, pinnedCount, count) {
    const low = pinned ? 0 : pinnedCount;
    const high = pinned ? pinnedCount : count;
    return index < 0 ? high : Math.min(Math.max(index, low), high);
  }

  const api = { mostRecentOther, decide, plan, inGroup, mergeOrder, homeOf, placeOf, clampIndex };
  globalThis.tabLogic = api;
  if (typeof module !== "undefined") module.exports = api;
})();
