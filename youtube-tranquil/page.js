// Runs in the page's own world, where the player's methods are reachable.
// content.js says whether the switch is on through an attribute on <html>.
(() => {
  const site = globalThis.yttSite;
  const keeper = globalThis.yttLogic.createAudioKeeper();
  let enabled = false;
  let failures = 0;
  let reported = false;

  function report(error) {
    if (reported) return;
    reported = true;
    console.warn("YouTube Tranquil: original audio is not working on this page.", error);
  }

  // Polling covers in-page navigation, playlists, Shorts and late tracks alike.
  function tick() {
    const on = document.documentElement.hasAttribute("data-ytt-audio");
    if (on && !enabled) keeper.reset();
    enabled = on;
    if (!on) return;
    try {
      const state = site.readAudio();
      const action = keeper.step(state);
      if (action?.switchTo) site.setAudio(state, action.switchTo);
      if (action?.failed) report("The player did not accept the track.");
      failures = 0;
    } catch (error) {
      // The player is briefly incomplete while loading; only persistence counts.
      failures += 1;
      if (failures >= 20) report(error);
    }
  }

  setInterval(tick, 500);
})();
