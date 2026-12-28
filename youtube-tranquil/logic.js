// Pure logic: no DOM, no browser APIs.
(() => {
  const DEFAULTS = Object.freeze({
    audio: true,
    transcript: true,
    // The word beside the symbol on the copy button.
    buttonText: false,
    timestamps: false,
    thumbnails: false,
    // Chapters and summaries under search results.
    chapters: true,
    home: false,
    related: false,
    endscreen: false,
    shorts: false,
    comments: false,
  });

  // The id of the one track marked original, or null. Never picks by language.
  function chooseOriginalTrack(tracks, originalIds) {
    const marked = tracks.filter((t) => originalIds.includes(t.id));
    if (marked.length) return marked.length === 1 ? marked[0].id : null;
    const named = tracks.filter((t) => /\boriginal\b/i.test(t.name || ""));
    return named.length === 1 ? named[0].id : null;
  }

  // Decides, on each look at the player, whether to switch tracks. Once the
  // original has been seen playing, the video is left alone, so that a track
  // picked by hand stays.
  function createAudioKeeper(maxAttempts = 3) {
    let videoId = null;
    let done = false;
    let attempts = 0;
    function reset() {
      videoId = null;
      done = false;
      attempts = 0;
    }
    // Returns { switchTo: id }, { failed: true } or null.
    function step(state) {
      if (!state || !state.videoId) return null;
      if (state.videoId !== videoId) {
        reset();
        videoId = state.videoId;
      }
      if (done || state.tracks.length < 2) return null;
      const target = chooseOriginalTrack(state.tracks, state.originalIds);
      if (target === null) return null;
      if (state.currentId === target) {
        done = true;
        return null;
      }
      if (attempts >= maxAttempts) {
        done = true;
        return { failed: true };
      }
      attempts += 1;
      return { switchTo: target };
    }
    return { step, reset };
  }

  // The number in an inline width such as "42.5%", from 0 to 100, or null.
  function parsePercent(width) {
    const match = /^\s*(\d+(?:\.\d+)?)%\s*$/.exec(width || "");
    const value = match ? Number(match[1]) : NaN;
    return value >= 0 && value <= 100 ? value : null;
  }

  // segments: [{ time: "1:05", text: "..." }]
  function formatTranscript(segments, timestamps) {
    return segments
      .map(({ time, text }) => {
        const line = String(text || "").replace(/\s+/g, " ").trim();
        if (!line) return "";
        const stamp = String(time || "").trim();
        return timestamps && stamp ? `[${stamp}] ${line}` : line;
      })
      .filter(Boolean)
      .join("\n");
  }

  const MAC_KEYS = [["MacCtrl", "⌃"], ["Alt", "⌥"], ["Shift", "⇧"], ["Command", "⌘"], ["Ctrl", "⌘"]];
  const OTHER_KEYS = [["Ctrl", "Ctrl"], ["Shift", "Shift"], ["Alt", "Alt"]];

  // A shortcut such as "Alt+Shift+T", written the way Firefox writes it on this
  // system. os is the name that runtime.getPlatformInfo() gives.
  function shortcutText(shortcut, os) {
    if (!shortcut) return "Not set";
    const parts = shortcut.split("+");
    const key = parts.pop();
    const mac = os === "mac";
    const names = (mac ? MAC_KEYS : OTHER_KEYS)
      .filter(([name]) => parts.includes(name))
      .map(([, shown]) => shown);
    return [...names, key].join(mac ? "" : "+");
  }

  const api = {
    DEFAULTS,
    chooseOriginalTrack,
    createAudioKeeper,
    formatTranscript,
    parsePercent,
    shortcutText,
  };
  globalThis.yttLogic = api;
  if (typeof module !== "undefined") module.exports = api;
})();
