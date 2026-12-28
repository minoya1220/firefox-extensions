// Applies the switches to the page and copies transcripts.
(() => {
  const site = globalThis.yttSite;
  const { DEFAULTS, formatTranscript, parsePercent } = globalThis.yttLogic;
  const ATTRIBUTES = ["audio", "thumbnails", "chapters", "home", "related", "endscreen", "shorts", "comments"];
  const BUTTON_ID = "ytt-copy-transcript";
  // Around the button and its tooltip.
  const BOX_ID = "ytt-copy-box";
  const TOAST_ID = "ytt-toast";
  const STATUS_ID = "ytt-status";

  let settings = null;
  // What the button shows: "rest", "working" or "copied".
  let copyState = "rest";
  let copiedTimer = 0;
  const logged = new Set();

  function logOnce(feature, message) {
    if (logged.has(feature)) return;
    logged.add(feature);
    console.warn(`YouTube Tranquil: ${message}`);
  }

  const style = document.createElement("style");
  style.textContent = `${site.hidingCss()}
${site.buttonCss(BOX_ID, BUTTON_ID)}
#ytt-toast {
  position: fixed; left: 24px; bottom: 24px; z-index: 100000; padding: 10px 16px;
  border-radius: 8px; font: 14px Roboto, Arial, sans-serif; color: #fff; background: #222;
}
#ytt-status {
  position: fixed; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;
}`;
  style.setAttribute("data-ytt-style", "");

  // When the extension is reloaded or updated, Firefox runs the new script in
  // open tabs, where the old copy's styles, switches and elements remain. Its
  // old rules would apply together with ours.
  function removeLeftovers() {
    for (const { name } of [...document.documentElement.attributes]) {
      if (name.startsWith("data-ytt-")) document.documentElement.removeAttribute(name);
    }
    for (const old of document.querySelectorAll("style")) {
      // By content, since earlier versions did not mark theirs.
      if (old.textContent.includes("html[data-ytt-")) old.remove();
    }
    removeButton();
    document.getElementById(TOAST_ID)?.remove();
  }

  const rememberWatched = (event) => site.rememberWatched(event, parsePercent);

  // Listens only while thumbnails are hidden.
  function watchHover(on) {
    if (on) {
      document.addEventListener("pointerover", rememberWatched, true);
    } else {
      document.removeEventListener("pointerover", rememberWatched, true);
      site.forgetWatched();
    }
  }

  function apply() {
    watchHover(settings.thumbnails);
    for (const name of ATTRIBUTES) {
      document.documentElement.toggleAttribute(`data-ytt-${name}`, settings[name]);
    }
    placeButton();
  }

  function toast(message) {
    document.getElementById(TOAST_ID)?.remove();
    const box = document.createElement("div");
    box.id = TOAST_ID;
    box.setAttribute("role", "status");
    box.textContent = message;
    document.body.append(box);
    setTimeout(() => box.remove(), 2500);
  }

  // The neighbour our button is a copy of. Only it is watched, never ours, so
  // our own changes cannot set this off. A frame later, when YouTube's script is
  // through with all of its change.
  const observer = new MutationObserver(() => requestAnimationFrame(placeButton));
  let watched = null;

  function watch(neighbour) {
    if (neighbour === watched) return;
    observer.disconnect();
    watched = neighbour;
    if (neighbour) observer.observe(neighbour, { attributes: true, childList: true, subtree: true });
  }

  function removeButton() {
    watch(null);
    for (const id of [BUTTON_ID, BOX_ID, STATUS_ID]) document.getElementById(id)?.remove();
  }

  function createButton(neighbour) {
    const box = document.createElement("div");
    box.id = BOX_ID;
    const button = site.matchNeighbour(null, neighbour, settings.buttonText);
    button.id = BUTTON_ID;
    button.type = "button";
    button.addEventListener("click", () => copyTranscript(true));
    site.addPress(button);
    site.addFocus(button);
    // Kept on the box, so that the tooltip can return after "copied".
    const tipOn = (name, on) => () => {
      box.classList.toggle(name, on());
      updateTip(box, button);
    };
    button.addEventListener("pointerenter", tipOn("ytt-pointed", () => true));
    button.addEventListener("pointerleave", tipOn("ytt-pointed", () => false));
    // A frame later, when the page has scrolled to a button that was out of sight.
    const focused = tipOn("ytt-focused", () => button.matches(":focus-visible"));
    button.addEventListener("focus", () => requestAnimationFrame(focused));
    button.addEventListener("blur", tipOn("ytt-focused", () => false));
    box.append(button);
    return box;
  }

  function updateTip(box, button) {
    const { classList } = box;
    const wanted = classList.contains("ytt-pointed") || classList.contains("ytt-focused");
    site.showTip(box, button, copyState === "rest" && wanted);
  }

  // Also updates a button that is there already.
  function placeButton() {
    if (!settings?.transcript || !site.isWatchPage()) {
      removeButton();
      return;
    }
    const bar = site.actionBar();
    if (!bar) return;
    const neighbour = site.findNeighbour(BUTTON_ID);
    let box = document.getElementById(BOX_ID);
    if (box?.parentElement !== bar) {
      removeButton();
      // Without a neighbour at rest there is no look yet: a later call finds one.
      if (!neighbour || site.isFocused(neighbour)) return;
      box = createButton(neighbour);
      bar.append(box);
      // For screen readers, and empty until there is something to say.
      const status = document.createElement("div");
      status.id = STATUS_ID;
      status.setAttribute("role", "status");
      document.body.append(status);
    }
    watch(neighbour);
    const button = document.getElementById(BUTTON_ID);
    if (neighbour) site.matchNeighbour(button, neighbour, settings.buttonText);
    if (site.drawButton(box, button, copyState)) updateTip(box, button);
  }

  function setCopyState(state) {
    clearTimeout(copiedTimer);
    copyState = state;
    if (state === "copied") copiedTimer = setTimeout(setCopyState, 2000, "rest");
    placeButton();
  }

  function say(message) {
    const status = document.getElementById(STATUS_ID);
    if (status) status.textContent = message;
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function waitFor(read, timeout) {
    const end = Date.now() + timeout;
    for (;;) {
      const value = read();
      if (value || Date.now() > end) return value;
      await sleep(100);
    }
  }

  // Waits until the rows stop arriving.
  async function loadSegments() {
    let segments = await waitFor(() => {
      const found = site.readSegments();
      return found.length ? found : null;
    }, 8000);
    if (!segments) return [];
    for (let i = 0; i < 20; i += 1) {
      await sleep(400);
      const next = site.readSegments();
      const settled = next.length === segments.length;
      segments = next;
      if (settled) break;
    }
    return segments;
  }

  // The button shows a check mark in place of the message; the shortcut may be
  // used with the button out of sight, so it keeps the message.
  async function copyTranscript(fromButton) {
    if (!settings?.transcript || copyState === "working") return;
    if (!site.isWatchPage()) {
      toast("Open a video to copy its transcript");
      return;
    }
    say("");
    setCopyState("working");
    const url = location.href;
    try {
      // A panel the person already has open is read and left open.
      let segments = site.readSegments();
      let opened = false;
      if (!segments.length) {
        const show = await waitFor(site.showTranscriptButton, 3000);
        if (!show) {
          if (!site.description()) logOnce("transcript", "the video description was not found.");
          toast("No transcript for this video");
          return;
        }
        show.click();
        opened = true;
        segments = await loadSegments();
      }
      if (location.href !== url) return;
      const text = formatTranscript(segments, settings.timestamps);
      if (opened) site.closeTranscript();
      if (!text) {
        logOnce("transcript", "the transcript panel showed no readable lines.");
        toast("No transcript found");
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopyState("copied");
      if (fromButton) say("Transcript copied");
      else toast("Transcript copied");
    } catch (error) {
      logOnce("transcript", `copying the transcript failed: ${error}`);
    } finally {
      if (copyState === "working") setCopyState("rest");
    }
  }

  browser.storage.local.get(DEFAULTS).then((stored) => {
    settings = stored;
    // In one go, so that what an old copy hid does not show in between.
    removeLeftovers();
    document.documentElement.append(style);
    apply();
  });

  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !settings) return;
    for (const [key, { newValue }] of Object.entries(changes)) {
      settings[key] = newValue ?? DEFAULTS[key];
    }
    apply();
  });

  browser.runtime.onMessage.addListener((message) => {
    if (message === "copy-transcript") copyTranscript(false);
  });

  // YouTube reuses cards for other videos on the next page.
  document.addEventListener("yt-navigate-start", site.forgetWatched);

  // YouTube redraws the buttons under the video whenever it likes.
  setInterval(placeButton, 1000);

  // Chips arrive with the results, at any time.
  setInterval(() => {
    if (settings?.shorts) site.markShortsChips();
  }, 300);

  // A feature is reported only if its target is still missing on a second look.
  let suspects = [];
  setInterval(() => {
    if (!settings || document.hidden) return;
    const missing = site.missingFeatures(settings);
    for (const feature of missing) {
      if (suspects.includes(feature)) {
        logOnce(feature, `"${feature}" found nothing to hide; YouTube may have changed.`);
      }
    }
    suspects = missing;
  }, 10000);
})();
