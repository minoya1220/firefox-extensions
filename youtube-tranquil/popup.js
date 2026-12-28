const { DEFAULTS, shortcutText } = globalThis.yttLogic;

const byId = (id) => document.getElementById(id);

// What a switch that is off makes pointless. The stored values are kept.
function enableDependents() {
  byId("buttonText").disabled = !byId("transcript").checked;
  byId("timestamps").disabled = !byId("transcript").checked;
}

browser.storage.local.get(DEFAULTS).then((settings) => {
  for (const input of document.querySelectorAll("input")) {
    input.checked = settings[input.id];
    input.addEventListener("change", () => {
      browser.storage.local.set({ [input.id]: input.checked });
      enableDependents();
    });
  }
  enableDependents();
  // Applies the values before the switches may slide.
  document.body.getBoundingClientRect();
  document.body.classList.add("ready");
});

Promise.all([browser.commands.getAll(), browser.runtime.getPlatformInfo()]).then(([commands, { os }]) => {
  const { shortcut } = commands.find(({ name }) => name === "copy-transcript");
  byId("shortcut").textContent = shortcutText(shortcut, os);
});

byId("shortcuts").addEventListener("click", () => {
  browser.commands.openShortcutSettings();
  window.close();
});
