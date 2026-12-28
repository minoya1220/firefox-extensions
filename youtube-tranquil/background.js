browser.commands.onCommand.addListener(async (command) => {
  if (command !== "copy-transcript") return;
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  // Fails on pages without our content script, where there is nothing to do.
  if (tab) browser.tabs.sendMessage(tab.id, command).catch(() => {});
});
