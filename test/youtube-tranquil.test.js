const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const logic = require("../youtube-tranquil/logic.js");
const site = require("../youtube-tranquil/site.js");

const tracks = [
  { id: "fr.3", name: "French" },
  { id: "ja.4", name: "Japanese" },
];

test("chooses the marked track, whatever its language", () => {
  assert.strictEqual(logic.chooseOriginalTrack(tracks, ["ja.4"]), "ja.4");
});

test("falls back to a name that says original", () => {
  const named = [tracks[0], { id: "ja.4", name: "Japanese original" }];
  assert.strictEqual(logic.chooseOriginalTrack(named, []), "ja.4");
});

test("leaves the track alone when none, or several, are marked", () => {
  assert.strictEqual(logic.chooseOriginalTrack(tracks, []), null);
  assert.strictEqual(logic.chooseOriginalTrack(tracks, ["fr.3", "ja.4"]), null);
});

const state = (extra) => ({
  videoId: "a", tracks, originalIds: ["ja.4"], currentId: "fr.3", ...extra,
});

test("acts once per video, so a hand-picked track stays", () => {
  const keeper = logic.createAudioKeeper();
  assert.deepStrictEqual(keeper.step(state()), { switchTo: "ja.4" });
  assert.strictEqual(keeper.step(state({ currentId: "ja.4" })), null);
  assert.strictEqual(keeper.step(state()), null);
  assert.deepStrictEqual(keeper.step(state({ videoId: "b" })), { switchTo: "ja.4" });
});

test("waits for tracks that arrive late", () => {
  const keeper = logic.createAudioKeeper();
  assert.strictEqual(keeper.step(null), null);
  assert.strictEqual(keeper.step(state({ tracks: [], currentId: null })), null);
  assert.deepStrictEqual(keeper.step(state()), { switchTo: "ja.4" });
});

test("gives up after repeated refusals", () => {
  const keeper = logic.createAudioKeeper(2);
  keeper.step(state());
  keeper.step(state());
  assert.deepStrictEqual(keeper.step(state()), { failed: true });
  assert.strictEqual(keeper.step(state()), null);
});

test("applies again after being switched off and on", () => {
  const keeper = logic.createAudioKeeper();
  keeper.step(state({ currentId: "ja.4" }));
  keeper.reset();
  assert.deepStrictEqual(keeper.step(state()), { switchTo: "ja.4" });
});

test("reads the original mark from format tags", () => {
  const record = (value) =>
    Buffer.from(`\n\x0e\n\x05acont\x12${String.fromCharCode(value.length)}${value}`).toString("base64");
  assert.ok(site.isOriginalFormat({ xtags: record("original") }));
  assert.ok(site.isOriginalFormat({ url: "https://example.invalid/a?xtags=acont%3Doriginal%3Alang%3Dja" }));
  assert.ok(!site.isOriginalFormat({ xtags: record("dubbed-auto") }));
  assert.ok(!site.isOriginalFormat({}));
});

test("formats a transcript with and without timestamps", () => {
  const segments = [
    { time: " 0:00 ", text: "first\n  line" },
    { time: "0:04", text: "  " },
    { time: "1:02:03", text: "last" },
  ];
  assert.strictEqual(logic.formatTranscript(segments, false), "first line\nlast");
  assert.strictEqual(logic.formatTranscript(segments, true), "[0:00] first line\n[1:02:03] last");
  assert.strictEqual(logic.formatTranscript([], true), "");
});

test("only original audio, hidden search chapters and copy transcript are on by default", () => {
  const on = Object.keys(logic.DEFAULTS).filter((k) => logic.DEFAULTS[k] === true);
  assert.deepStrictEqual(on.sort(), ["audio", "chapters", "transcript"]);
  assert.strictEqual(logic.DEFAULTS.buttonText, false);
});

test("the popup has one control for each setting", () => {
  const html = fs.readFileSync(path.join(__dirname, "../youtube-tranquil/popup.html"), "utf8");
  const ids = [...html.matchAll(/<input[^>]* id="(\w+)"/g)].map((match) => match[1]);
  assert.strictEqual(ids[ids.indexOf("thumbnails") + 1], "chapters");
  assert.deepStrictEqual(ids.sort(), Object.keys(logic.DEFAULTS).sort());
});

test("writes the shortcut the way each system does", () => {
  const text = logic.shortcutText;
  assert.strictEqual(text("Alt+Shift+T", "mac"), "⌥⇧T");
  assert.strictEqual(text("Command+Shift+Alt+Y", "mac"), "⌥⇧⌘Y");
  assert.strictEqual(text("Ctrl+Shift+Space", "mac"), "⇧⌘Space");
  assert.strictEqual(text("MacCtrl+Alt+F5", "mac"), "⌃⌥F5");
  for (const os of ["win", "linux"]) {
    assert.strictEqual(text("Alt+Shift+T", os), "Shift+Alt+T");
    assert.strictEqual(text("Alt+Ctrl+T", os), "Ctrl+Alt+T");
    assert.strictEqual(text("F5", os), "F5");
  }
  for (const os of ["mac", "win", "linux"]) {
    assert.strictEqual(text("", os), "Not set");
    assert.strictEqual(text(undefined, os), "Not set");
  }
});

test("the manifests name every icon there is, and no other", () => {
  for (const folder of ["youtube-tranquil", "tab-out-and-back"]) {
    const names = JSON.stringify(require(`../${folder}/manifest.json`)).match(/[\w/-]+\.(svg|png)/g);
    const files = fs.readdirSync(path.join(__dirname, "..", folder), { recursive: true });
    const icons = files.filter((name) => /\.(svg|png)$/.test(name)).map((name) => name.replaceAll("\\", "/"));
    assert.deepStrictEqual([...new Set(names)].sort(), icons.sort());
  }
});

test("each picture has the size the manifest gives it", () => {
  for (const folder of ["youtube-tranquil", "tab-out-and-back"]) {
    const { icons, action } = require(`../${folder}/manifest.json`);
    for (const [size, name] of [...Object.entries(icons), ...Object.entries(action?.default_icon ?? {})]) {
      const file = fs.readFileSync(path.join(__dirname, "..", folder, name));
      // Where every PNG has its width and height.
      assert.deepStrictEqual([file.readUInt32BE(16), file.readUInt32BE(20)], [Number(size), Number(size)], name);
    }
  }
});

test("hidden thumbnails take no space but keep the watched bar", () => {
  const rules = site.hidingCss().split("\n").filter((l) => l.startsWith("html[data-ytt-thumbnails] "));
  const rule = (selector) => rules.find((l) => l.startsWith(`html[data-ytt-thumbnails] ${selector} {`));
  for (const box of ["a.ytLockupViewModelContentImage", "yt-thumbnail-view-model", "ytd-thumbnail"]) {
    assert.match(rule(box), /height: auto !important; .*padding: 0 !important;/, box);
  }
  for (const bar of [
    "yt-thumbnail-overlay-progress-bar-view-model",
    "ytd-thumbnail-overlay-resume-playback-renderer",
  ]) {
    assert.match(rule(bar), /height: 3px !important;/, bar);
    assert.doesNotMatch(rule(bar), /display: none/, bar);
    // The fill is positioned absolutely and must anchor to the line.
    assert.match(rule(bar), /position: relative !important;/, bar);
  }
  const track = rule('yt-thumbnail-overlay-progress-bar-view-model [class*="WatchedProgressBar"]');
  assert.match(track, /height: 3px !important;/);
  // The watched share is the width of YouTube's own segments: never set it.
  for (const line of rules.filter((l) => /#progress|ProgressBar[^-]|progress-bar-view-model > \*/.test(l))) {
    assert.doesNotMatch(line, /[ {-]width:/);
  }
  for (const line of rules) {
    for (const declaration of line.match(/\{ (.*) \}/)[1].split(/;\s*/).filter(Boolean)) {
      assert.match(declaration, /^[a-z-]+: .+ !important$/, line);
    }
  }
});

test("the text beside a hidden thumbnail cannot shrink to nothing on the thumbnail's line", () => {
  const rules = site.hidingCss().split("\n");
  const rows = {
    ":has(> ytd-thumbnail)": "ytd-thumbnail",
    ":has(> #thumbnail-container > ytd-thumbnail)": "#thumbnail-container",
  };
  const wrapping = rules.filter((l) => l.includes("flex-wrap: wrap"));
  assert.strictEqual(wrapping.length, Object.keys(rows).length);
  for (const [row, box] of Object.entries(rows)) {
    const start = `html[data-ytt-thumbnails] ${row}`;
    assert.ok(rules.includes(`${start} { flex-wrap: wrap !important; }`), row);
    assert.ok(rules.includes(`${start} > :not(${box}) { min-width: 1px !important; }`), row);
  }
});

test("reads a share only from a percentage between 0 and 100", () => {
  assert.strictEqual(logic.parsePercent("42%"), 42);
  assert.strictEqual(logic.parsePercent(" 99.5% "), 99.5);
  assert.strictEqual(logic.parsePercent("0%"), 0);
  assert.strictEqual(logic.parsePercent("100%"), 100);
  for (const bad of ["101%", "-1%", "42px", "42", "calc(4%)", "", undefined]) {
    assert.strictEqual(logic.parsePercent(bad), null, String(bad));
  }
});

test("remembers the share on entering a card, and clears it without a bar", () => {
  const attributes = new Set();
  const properties = new Map();
  const link = {
    toggleAttribute: (name, on) => (on ? attributes.add(name) : attributes.delete(name)),
    style: {
      setProperty: (name, value) => properties.set(name, value),
      removeProperty: (name) => properties.delete(name),
    },
  };
  let segment = { style: { width: "30%" } };
  const inside = {};
  const card = {
    contains: (node) => node === inside,
    querySelector: (selector) => (selector.startsWith("a.") ? link : segment),
  };
  const enter = (relatedTarget) =>
    site.rememberWatched({ target: { closest: () => card }, relatedTarget }, logic.parsePercent);

  enter(null);
  assert.deepStrictEqual([...attributes], ["data-ytt-seen"]);
  assert.strictEqual(properties.get("--ytt-seen"), "30%");
  segment = null;
  enter(inside);
  assert.strictEqual(properties.get("--ytt-seen"), "30%", "a move inside the card changes nothing");
  enter(null);
  assert.strictEqual(attributes.size + properties.size, 0);
});

const bar = "yt-thumbnail-overlay-progress-bar-view-model";
// The rules that move the line below the channel.
function movedRules() {
  const css = site.hidingCss();
  const start = "@supports (anchor-scope: all) {\n";
  return css.slice(css.indexOf(start) + start.length, css.indexOf("\n}")).split("\n");
}
// All the declarations given to one selector there.
const declarations = (selector) =>
  movedRules().filter((l) => l.startsWith(`html[data-ytt-thumbnails] ${selector} {`)).join(" ");

test("the line moves whenever thumbnails are hidden, and only with anchor support", () => {
  assert.ok(movedRules().length > 10);
  for (const line of movedRules()) assert.ok(line.startsWith("html[data-ytt-thumbnails] "), line);
  assert.strictEqual(site.hidingCss().split("anchor(--").length, movedRules().join("\n").split("anchor(--").length);
  // Some of them win only by coming later.
  const before = site.hidingCss().split("@supports")[0].split("\n").filter(Boolean);
  const all = site.hidingCss().split("\n").filter((l) => l.startsWith("html[data-ytt-thumbnails] "));
  assert.strictEqual(before.length + movedRules().length, all.length);
  // Positioning the link would take the bar away from the text.
  assert.doesNotMatch(movedRules().join("\n"), /ContentImage[^{[]*\{[^}]*position:/);
});

test("the line is below the channel, and there is no choice of place", () => {
  const line = declarations(`.ytLockupViewModelHost ${bar}`);
  assert.match(line, /z-index: 2 !important; pointer-events: none /);
  assert.match(line, /top: calc\(anchor\(--ytt-channel bottom\) \+ 5px\) !important; left: anchor\(--ytt-title left\) !important; right: 0 /);
  assert.match(declarations(`.ytLockupViewModelVertical ${bar}`), /right: 20px/);
  assert.match(declarations(".ytLockupViewModelHost .ytLockupMetadataViewModelMetadata"), /anchor-name: --ytt-channel /);
  assert.ok(!("watchedLine" in logic.DEFAULTS));
  assert.doesNotMatch(site.hidingCss(), /data-ytt-line/);
});

// The layout of search results, without the line. Search chapters has its own switch.
const searchRules = () =>
  site.hidingCss().split("@supports")[0].split("\n").filter((l) => /^html\S* ytd-search /.test(l));
// The last value given to exactly this selector.
const valueOf = (rules, selector, property) =>
  rules.filter((l) => l.startsWith(`html[data-ytt-thumbnails] ${selector} {`))
    .flatMap((l) => [...l.matchAll(/([a-z-]+): (.*?) !important;/g)])
    .filter((m) => m[1] === property).at(-1)?.[2];
const list = "ytd-search ytd-item-section-renderer > #contents";
const result = "ytd-search ytd-video-renderer";
const historyRow = 'ytd-browse[page-subtype="history"] yt-lockup-view-model';
const listRow = `${list} > yt-lockup-view-model`;
const historyRules = () => site.hidingCss().split("\n").filter((l) => l.includes('page-subtype="history"'));

test("search results are laid out only while thumbnails are hidden, and lose nothing", () => {
  const rules = searchRules();
  assert.ok(rules.length > 20);
  for (const line of rules) {
    assert.ok(line.startsWith("html[data-ytt-thumbnails] ytd-search "), line);
    // The picture of an ad, which is a thumbnail too.
    if (/HostImageHoverOverlayContainer \{ display: none !important; \}$/.test(line)) continue;
    const cut = / #badges\.ytd-video-renderer:not\(\[hidden\]\) /.test(line) ? "" : "|clip|overflow";
    assert.doesNotMatch(line, new RegExp(`display: none|visibility|opacity|font-size: 0${cut}`), line);
  }
  const has = (selector, declaration) => {
    const found = rules.find((l) => l.startsWith(`html[data-ytt-thumbnails] ytd-search ${selector} {`));
    assert.ok(found?.includes(` ${declaration} !important;`), `${selector}: ${declaration}`);
  };
  const video = "ytd-video-renderer";
  // Whatever YouTube adds goes between the picture and the dots, as do the texts.
  for (const box of [".text-wrapper > *", "#meta > *"]) has(`${video} ${box}`, "grid-column: 2 / -2");
  has(`${video} #title-wrapper > *`, "grid-area: 1 / 2 / auto / -2");
  has(`${video} #menu`, "grid-area: 1 / -2 / auto / -1");
  has(`${video} #channel-info`, "grid-area: 2 / 2");
  has(`${video} #dismissible ytd-video-meta-block`, "grid-area: 2 / 3");
  has(`${video} #badges.ytd-video-renderer:not([hidden])`, "grid-area: 2 / 4");
  // Channel and badges may shrink, views and date never.
  has(`${video} #dismissible > .text-wrapper`,
    "grid-template-columns: 36px minmax(0, max-content) max-content minmax(0, max-content) minmax(0, 1fr) 16px");
  // One height for the row, with one channel or two.
  has(`${video} #channel-info`, "height: 18px");
  has(`${video} #dismissible ytd-video-meta-block`, "height: 18px");
  const lockup = "yt-lockup-view-model";
  for (const title of [`${video} #video-title`, "ytd-channel-renderer #channel-title", `${lockup} h3`, `${lockup} h3 *`]) {
    has(title, "font-size: 16px");
    has(title, "line-height: 22px");
    has(title, "font-weight: 500");
  }
  for (const picture of ["#avatar", "yt-img-shadow", "yt-img-shadow img"]) {
    has(`ytd-channel-renderer ${picture}`, "width: 36px");
  }
});

test("ads beside a picture in search lose the picture only, and keep their distance once", () => {
  const rules = searchRules().filter((l) => /NoButtonLayout|ytd-ad-slot-renderer/.test(l));
  const host = (name) => `html[data-ytt-thumbnails] ytd-search .ytw${name}NoButtonLayoutViewModelHost`;
  const [compact, wide] = [host("CompactLandscape"), host("TextImage")];
  assert.deepStrictEqual(rules.map((l) => l.slice(0, l.indexOf(" {"))), [
    `${compact}ImageHoverOverlayContainer`, compact, `${compact}Metadata`,
    `${wide}ImageHoverOverlayContainer`, wide, `${wide}MetadataContainer`,
    "html[data-ytt-thumbnails] ytd-search ytd-ad-slot-renderer:has(ytd-in-feed-ad-layout-renderer)" +
      ":not([hidden]):not(ytd-search-pyv-renderer *)",
  ]);
  assert.deepStrictEqual(rules.map((l) => /display: none/.test(l)), [true, false, false, true, false, false, false]);
  for (const text of [rules[2], rules[5]]) {
    assert.match(text, /width: 100% !important; .*margin-left: 0 !important; padding-left: 0 /);
  }
  assert.match(rules[6], /\{ display: block !important; margin: 0 0 35px !important; \}/);
});

test("in search and History what is seen is evenly apart, whichever parts there are", () => {
  const rules = [...new Set([...searchRules(), ...historyRules(), ...movedRules()])];
  const px = (selector, property, side = 0) =>
    parseInt(valueOf(rules, selector, property).split(" ")[side], 10);
  const [TOP, RIGHT, BOTTOM, LEFT] = [0, 1, 2, 3];
  // What a text box has above a title's capitals and below the tails of its letters.
  const [above, below] = [5, 1];
  const filled = ":has(> :not([hidden], :empty))";
  const text = `${result} :is(.metadata-snippet-container, .metadata-snippet-container-one-line)${filled}`;
  const next = px(`${list} > *`, "margin", BOTTOM);

  // Each text gives up the room below its tails, so what comes after it need not know.
  const row = ["#channel-info", "#dismissible ytd-video-meta-block", "#badges.ytd-video-renderer:not([hidden])"];
  for (const box of row) {
    assert.strictEqual(px(`${result} ${box}`, "margin", TOP), 5);
    assert.strictEqual(px(`${result} ${box}`, "margin", BOTTOM), -below);
  }
  assert.strictEqual(px(text, "margin", BOTTOM), -below);
  assert.strictEqual(px(text, "margin", TOP) - below, 5);
  assert.strictEqual(px(`${result} #expandable-metadata${filled}`, "margin-top"), 12);
  assert.strictEqual(next + above, 40);
  for (const has of [bar, "ytd-thumbnail-overlay-resume-playback-renderer"]) {
    const line = `${result} #dismissible:has(${has}) > .text-wrapper::after`;
    assert.deepStrictEqual([px(line, "margin-top"), px(line, "height")], [12, 3]);
    // Nothing for the line on other pages gets into search.
    assert.match(movedRules().find((l) => l.includes(`:has(${has})`) && l.includes("margin-bottom: 12px")), /:not\(ytd-search \*\)/);
  }
  const channel = "ytd-search ytd-channel-renderer";
  for (const part of ["#metadata", "#description"]) assert.strictEqual(px(`${channel} ${part}`, "margin", TOP), 5);
  assert.strictEqual(px(`${list} > ytd-channel-renderer`, "margin-bottom") + below + above, 40);
  // A section's results are as far apart as the others, its heading nearer.
  const section = `${list} > ytd-shelf-renderer:has(ytd-vertical-list-renderer)`;
  assert.strictEqual(px(`${section} ytd-vertical-list-renderer > #items > * + *`, "margin-top"), next);
  assert.ok(px(`${section} > #dismissible > #contents`, "margin-top") < next);

  // Playlists in search, and the roomier rows of History.
  assert.strictEqual(px(`${historyRow} + yt-lockup-view-model`, "margin-top"), 59);
  const ROWS = [
    { lockup: listRow, toLine: 11, size: 36, top: 4, gap: 8 },
    { lockup: historyRow, toLine: 23, size: 40, top: 6, gap: 12 },
  ];
  for (const { lockup, toLine, size, top, gap } of ROWS) {
    const box = ".ytLockupMetadataViewModelTextContainer";
    assert.strictEqual(px(`${lockup} ${box}`, "margin-bottom"), -below);
    const line = valueOf(rules, `${lockup} ${bar}`, "top");
    assert.strictEqual(line, `calc(anchor(--ytt-channel bottom) + ${toLine}px)`);
    // The text box ends where the line does.
    assert.strictEqual(px(`${lockup}:has(${bar}) ${box}`, "padding-bottom") - below, toLine + 3);
    // The line that stands in for YouTube's on hover is in the same place.
    const same = rules.filter((l) => l.startsWith(`html[data-ytt-thumbnails] ${lockup} `) && l.includes(line));
    assert.strictEqual(same.length, 2);
    assert.ok(same.every((l) => l.includes(" right: 24px !important;")));

    // The picture, and the column of the dots.
    const picture = `${lockup} .ytLockupMetadataViewModelAvatar`;
    assert.deepStrictEqual([px(picture, "width"), px(picture, "height")], [size, size]);
    assert.deepStrictEqual([px(picture, "margin", TOP), px(picture, "margin", RIGHT)], [top, gap]);
    const without = `${lockup}:not(:has(.ytLockupMetadataViewModelAvatar)) ${box}`;
    assert.strictEqual(px(without, "padding-left"), size + gap);
    assert.strictEqual(px(`${lockup} ${box}`, "padding", RIGHT), 24);
    assert.strictEqual(px(`${lockup} ${box}`, "padding", LEFT), 0);
  }
  // The same in a search result: 36 and 8, and 16 and 8 for the dots.
  assert.strictEqual(px(`${result} #dismissible > .text-wrapper`, "column-gap"), 8);
  for (const picture of ["#channel-thumbnail", "#avatar"]) {
    const box = `${result} #channel-info ${picture}`;
    assert.deepStrictEqual(["top", "left", "width", "height"].map((p) => px(box, p)), [4, 0, 36, 36]);
  }
  assert.strictEqual(px(`${channel} #avatar-section`, "margin", RIGHT), 8);
  assert.strictEqual(px(`${list} > ytd-channel-renderer`, "padding-right"), 24);
});

test("ads in search have the scale and the title of the other results", () => {
  const rules = searchRules();
  const text = ".ytwFeedAdMetadataViewModelHost";
  const title = `ytd-search ${text}TextsStyleCompactHeadline`;
  for (const property of ["font-size", "line-height", "font-weight"]) {
    assert.strictEqual(valueOf(rules, title, property), valueOf(rules, `${result} #video-title`, property));
  }
  // With 2 px of YouTube's own, 5 px between the boxes.
  assert.strictEqual(valueOf(rules, title, "margin-bottom"), "3px");
  const sponsored = `ytd-search ${text}MetadataAdBadgeDetailsLineContainerStyleCompactSearch`;
  assert.strictEqual(valueOf(rules, sponsored, "padding-top"), "5px");
  const picture = `${sponsored}:has(.ytSpecAvatarShapeAvatarSizeExtraSmall)`;
  assert.strictEqual(valueOf(rules, picture, "padding-top"), "11px");
  // In a slot of its own as well as in the wrapper.
  assert.strictEqual(valueOf(rules, "ytd-search #rendering-content > *", "margin-top"), "0");
  // No element has the bare name.
  assert.doesNotMatch(site.hidingCss(), /\.ytwFeedAdMetadataViewModelHost(?![A-Z])/);
  // Not in a line of text, and not shown where YouTube hides it.
  const wrapper = rules.filter((l) => /ytd-search-pyv-renderer[^ ]* \{/.test(l));
  assert.deepStrictEqual(wrapper, [
    "html[data-ytt-thumbnails] ytd-search ytd-search-pyv-renderer:not([hidden]) { display: block !important; }",
  ]);
  const dots = (selector) => valueOf([...rules, ...historyRules()], selector, "transform");
  assert.strictEqual(dots(`ytd-search ${text}MenuButton`), "translate(8px, -3px)");
  assert.strictEqual(dots(`${historyRow} .ytLockupMetadataViewModelMenuButton`), "translate(8px, -4px)");
});

test("History has a larger picture and channel row, and search does not", () => {
  const rules = historyRules();
  const value = (part, property) => valueOf(rules, `${historyRow} ${part}`, property);
  for (const part of [".ytContentMetadataViewModelMetadataRow", ".ytContentMetadataViewModelMetadataRow span"]) {
    assert.deepStrictEqual([value(part, "font-size"), value(part, "line-height")], ["14px", "20px"]);
  }
  // 2 px of YouTube's own, 3 and 4 px: 9 px under the title.
  assert.strictEqual(value(".ytContentMetadataViewModelMetadataRow", "padding"), "3px 0 0");
  assert.strictEqual(value(".ytLockupMetadataViewModelMetadata", "margin-top"), "4px");
  // Every box around the picture has its size, or it would be cut.
  const boxes = rules.filter((l) => l.includes(" .ytLockupMetadataViewModelAvatar :is("));
  assert.strictEqual(boxes.length, 1);
  assert.match(boxes[0], /, img\):not\(yt-avatar-stack-view-model \*\) \{ width: 40px !important; height: 40px !important; \}$/);
  // Rows on any other page have none of it.
  for (const line of site.hidingCss().split("\n").filter((l) => /40px|14px|\b(59|52|27)px|\+ 23px/.test(l))) {
    if (line.includes("ytd-video-renderer #menu {")) continue;
    assert.ok(line.includes('page-subtype="history"'), line);
  }
});

test("search has one column of at most 800 px for results and filters", () => {
  const rules = searchRules();
  for (const box of ["ytd-two-column-search-results-renderer", "ytd-search-header-renderer"]) {
    assert.strictEqual(valueOf(rules, `ytd-search ${box}`, "max-width"), "800px");
    assert.strictEqual(valueOf(rules, `ytd-search ${box}`, "margin-left"), "auto");
    assert.strictEqual(valueOf(rules, `ytd-search ${box}`, "margin-right"), "auto");
  }
  assert.strictEqual(valueOf(rules, list, "max-width"), "calc(100% - 20px)");
});

test("the layout is only for search and History", () => {
  // These are named for the layout alone, so any rule with them must name a page.
  for (const line of site.hidingCss().split("\n").filter((l) => /translate\(|calc\(anchor.*(11|23)px|right: 24px/.test(l))) {
    assert.match(line, /^html\[data-ytt-thumbnails\] (ytd-search |ytd-browse\[page-subtype="history"\] )/);
  }
  for (const line of historyRules()) assert.doesNotMatch(line, /display: none|visibility/);
});

test("an empty box for a description or chapters leaves no room in search", () => {
  const rules = searchRules();
  for (const box of [":is(.metadata-snippet-container, .metadata-snippet-container-one-line)", "#expandable-metadata"]) {
    assert.match(valueOf(rules, `${result} ${box}`, "margin"), /^0$/);
  }
  for (const line of rules.filter((l) => /snippet|expandable/.test(l) && !/ margin: 0 !/.test(l))) {
    assert.match(line, /:has\(> :not\(\[hidden\], :empty\)\) \{/, line);
  }
});

test("the line below the channel hangs from the whole row, and two channels are as high as one", () => {
  const result = "ytd-video-renderer #dismissible";
  assert.match(declarations(`${result} #channel-info`), /anchor-name: --ytt-channel /);
  assert.strictEqual(movedRules().filter((l) => /ytd-channel-name/.test(l)).length, 0);
  // That is on pages other than search, which this markup is made for as well.
  assert.match(declarations(`${result} ${bar}`), /anchor\(--ytt-channel bottom\) \+ 5px/);
  // The pair of pictures is as high as a single one, in plain sizes.
  const pair = searchRules().filter((l) => / ytd-video-renderer .*#avatar/.test(l));
  assert.strictEqual(pair.length, 6);
  assert.match(pair[0], /#channel-info #avatar \{ .*height: 36px !important;/);
  assert.doesNotMatch(pair[0], /display/, "it may be hidden");
  // One at the top left, one at the bottom right.
  assert.match(pair[3], / > div \{ position: absolute !important; top: 0 !important; left: 0 /);
  assert.match(pair[4], / > div \+ div \{ top: 12px !important; left: 12px /);
  for (const part of ["Host", "BackgroundBorder", "AvatarSizeMedium", "Image"]) {
    assert.match(pair[1], new RegExp(`\\.ytSpecAvatarShape${part}[,)].* \\{ width: 24px !important; height: 24px !important; \\}`));
  }
  assert.doesNotMatch(site.hidingCss(), /zoom/);
});

test("search chapters are hidden by their own switch, and nothing else is", () => {
  const rules = site.hidingCss().split("\n").filter((l) => l.includes("data-ytt-chapters"));
  assert.deepStrictEqual(rules, [
    "html[data-ytt-chapters] ytd-search ytd-video-renderer #expandable-metadata { display: none !important; }",
  ]);
});

test("in search the watched line is under the description and above the chapters", () => {
  const result = "ytd-search ytd-video-renderer #dismissible";
  for (const line of [bar, "ytd-thumbnail-overlay-resume-playback-renderer"]) {
    // An empty row, last in the grid but for the chapters, is where the line goes.
    const lined = `${result}:has(${line})`;
    const row = declarations(`${lined} > .text-wrapper::after`);
    assert.match(row, /content: "" !important; .*height: 3px !important; .*anchor-name: --ytt-line !important;/);
    assert.doesNotMatch(row, /order/);
    for (const later of ["#expandable-metadata", "#expandable-metadata ~ *"]) {
      assert.match(declarations(`${lined} ${later}`), /\{ order: 1 !important; \}/);
    }
    for (const side of ["top", "left", "right"]) {
      assert.ok(declarations(`${result} ${line}`).includes(` ${side}: anchor(--ytt-line ${side}) !important;`), side);
    }
  }
  assert.match(declarations("ytd-video-renderer #dismissible"), /anchor-scope: [^;]*--ytt-line/);
  assert.doesNotMatch(searchRules().join("\n"), / order:/);
});

test("hiding thumbnails hides no title, text or channel picture, on History or anywhere", () => {
  const hiding = site.hidingCss().split("\n")
    .filter((l) => l.startsWith("html[data-ytt-thumbnails]") && /display: none|visibility: hidden/.test(l));
  assert.ok(hiding.length > 10);
  for (const line of hiding) {
    // The last part of the selector is what goes.
    const target = line.slice(0, line.indexOf(" {")).split(" ").at(-1);
    assert.doesNotMatch(target, /metadata|avatar|channel|description|snippet|title|h3$/i, line);
  }
});

test("room below the channel is inside the text block and only for items with a line", () => {
  const room = movedRules().filter((l) => /(padding|margin)-bottom/.test(l) && !/ ytd-search |history/.test(l));
  assert.ok(room.length > 0);
  for (const line of room) {
    assert.match(line, /:has\(.*(TextContainer \{ padding-bottom: 13px|#channel-info \{ margin-bottom: 12px)/, line);
  }
});

test("the tooltip is below the button while it fits, and else above", () => {
  const button = { top: 100.4, bottom: 140.4 };
  assert.strictEqual(site.tipTop(button, 34, 140.4 + 51), 156);
  assert.strictEqual(site.tipTop(button, 34, 140.4 + 49), 50);
});

test("every hiding switch has rules gated on its own attribute", () => {
  const css = site.hidingCss();
  for (const name of ["thumbnails", "chapters", "home", "related", "endscreen", "shorts", "comments"]) {
    assert.ok(css.includes(`html[data-ytt-${name}] `), name);
  }
  for (const line of css.split("\n")) assert.match(line, /^(html\[data-ytt-|@supports |\}$)/);
});
