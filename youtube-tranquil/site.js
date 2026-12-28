// Everything that depends on how YouTube builds its page: every selector and
// every player call. When YouTube changes, this is the file to fix.
(() => {
  // ---- Hiding ---------------------------------------------------------------

  // Hiding thumbnails collapses the whole box, leaving only the watched bar as
  // a thin line. That is above the item's text, until BELOW_CHANNEL moves it:
  // playlists, and a Firefox without anchor positioning, keep it above. YouTube's
  // own bar stays where it is, so if its name changes only the bar is lost.

  // The bar, in the current markup and the older one.
  const BAR = "yt-thumbnail-overlay-progress-bar-view-model";
  const OLD_BAR = "ytd-thumbnail-overlay-resume-playback-renderer";
  // The current markup's overlay holding the bar beside the length label.
  const BOTTOM = "yt-thumbnail-bottom-overlay-view-model";

  const GONE = "display: none";
  const NO_BOX =
    "display: block; position: static; box-sizing: border-box; width: 100%; max-width: none; " +
    "min-width: 0; height: auto; min-height: 0; margin: 0; padding: 0; aspect-ratio: auto; " +
    "background: none; flex: none; " +
    // YouTube's rounded, clipping box would otherwise cut the line's ends.
    "border-radius: 0; overflow: visible";
  // Relative: YouTube positions the bar's fill absolutely, so without this it
  // anchors to the whole item and is drawn at the bottom.
  const LINE =
    "display: block; position: relative; width: auto; height: 3px; margin: 0 0 4px; padding: 0";
  // In grid cards, above the title, the line spans the item's full width, so it
  // starts at the channel picture's left edge. 10 px from the hover card's top is
  // the middle between its edge and the top of the title's capitals.
  const CARD = ".ytLockupViewModelVertical";
  // The margins still add up to the line's 7 px, so the text does not move.
  const CENTRED = "margin: -2px 0 6px";

  // Some pages remove the bar on hover. We remember its share on the link and
  // draw the same line there for as long as it is gone.
  const LOCKUP = "yt-lockup-view-model";
  const LOCKUP_LINK = "a.ytLockupViewModelContentImage";
  const WATCHED_SEGMENT = `${BAR} [class*="WatchedProgressBarSegment"]`;
  const SEEN = "data-ytt-seen";
  const SEEN_SHARE = "--ytt-seen";
  const STAND_IN = `${LOCKUP_LINK}[${SEEN}]:not(:has(${BAR}))::before`;
  // Beside-the-text rows wrap, which puts the collapsed box on its own line.
  const ABOVE = "order: -1; flex-basis: 100%";

  // [selector, declarations]
  const THUMBNAILS = [
    // Current markup: grids, related videos, and some search results.
    ["a.ytLockupViewModelContentImage", NO_BOX],
    ["yt-thumbnail-view-model", NO_BOX],
    ["yt-thumbnail-view-model::before", GONE],
    [`yt-thumbnail-view-model > :not(${BOTTOM}):not(${BAR})`, GONE],
    // Playlists and mixes draw a stack around the box and have no watched bar.
    ["yt-collection-thumbnail-view-model", GONE],
    [".ytLockupViewModelHorizontal", "flex-direction: column"],
    [
      ".ytLockupViewModelHorizontal > .ytLockupViewModelMetadata",
      "flex: none; width: 100%; max-width: none; margin: 0; padding-left: 0",
    ],

    // Older markup: search results, playlists, the playlist beside a video.
    ["ytd-thumbnail", NO_BOX],
    ["ytd-thumbnail::before", GONE],
    ["ytd-thumbnail a#thumbnail", NO_BOX],
    ["ytd-thumbnail a#thumbnail > :not(#overlays)", GONE],
    ["ytd-thumbnail #overlays", NO_BOX],
    [`ytd-thumbnail #overlays > :not(${OLD_BAR}):not(${BOTTOM}):not(${BAR})`, GONE],
    ["ytd-playlist-thumbnail", GONE],
    [":has(> ytd-thumbnail)", "flex-wrap: wrap"],
    [":has(> ytd-thumbnail) > ytd-thumbnail", ABOVE],
    [":has(> #thumbnail-container > ytd-thumbnail)", "flex-wrap: wrap"],
    ["#thumbnail-container:has(> ytd-thumbnail)", `${NO_BOX}; ${ABOVE}`],
    // YouTube lets the text shrink to nothing. That would still fit beside the
    // full-width box, so it would stay there, unseen, instead of wrapping.
    [":has(> ytd-thumbnail) > :not(ytd-thumbnail)", "min-width: 1px"],
    [":has(> #thumbnail-container > ytd-thumbnail) > :not(#thumbnail-container)", "min-width: 1px"],

    // The watched bar. Its segments keep their widths: that is the share seen.
    [BOTTOM, NO_BOX],
    [`${BOTTOM} > :not(${BAR})`, GONE],
    // Rounded and clipped as one, so both ends of track and fill match.
    [BAR, `${LINE}; border-radius: 2px; overflow: hidden`],
    [`${BAR} > *`, "top: 0; bottom: auto; overflow: hidden"],
    // The grey track and the red part, made the same height.
    [
      `${BAR} [class*="WatchedProgressBar"]`,
      "height: 3px; min-height: 0; margin: 0; padding: 0; border-radius: 0",
    ],
    [`${CARD} ${BAR}`, CENTRED],
    [
      STAND_IN,
      `content: ""; ${LINE}; border-radius: 2px; background: linear-gradient(to right, ` +
        // YouTube's colours: pink over the last fifth watched, then a solid track.
        `#f03 calc(var(${SEEN_SHARE}) * 0.8), #ff2791 var(${SEEN_SHARE}), ` +
        `rgb(113, 113, 113) var(${SEEN_SHARE}))`,
    ],
    [`${CARD} ${STAND_IN}`, CENTRED],
    [OLD_BAR, `${LINE}; background: rgba(128, 128, 128, 0.5)`],
    [`${CARD} ${OLD_BAR}`, CENTRED],
    [`${OLD_BAR} #progress`, "display: block; height: 3px"],

    // The channel picture (or stack of them), level with the middle of the text.
    [`${CARD} .ytLockupMetadataViewModelAvatar`, "align-self: center; margin-top: 0; margin-bottom: 0"],

    // Shorts tiles. The title is a separate link and stays.
    ['ytm-shorts-lockup-view-model [class*="ThumbnailContainer"]:not(:has(h3))', NO_BOX],
    ['ytm-shorts-lockup-view-model [class*="ThumbnailParentContainer"]:not(:has(h3))', NO_BOX],
    ["ytm-shorts-lockup-view-model a:has(img):not(:has(h3)) img", GONE],

    // Positioned over the tile's link, so it would land on the title.
    ["ytm-shorts-lockup-view-model .shortsLockupViewModelHostBadge", GONE],

    // Grid rows closer together, now that each is only text.
    ["ytd-rich-item-renderer", "margin-bottom: 24px"],

    // Other pictures of videos.
    ["ytd-hero-playlist-thumbnail-renderer", GONE],
    ["yt-content-preview-image-view-model", GONE],
    ["ytd-notification-renderer .thumbnail-container", GONE],
    ["ytd-expandable-metadata-renderer #thumbnail", GONE],
    ["ytd-macro-markers-list-item-renderer #thumbnail", GONE],
    // Hover previews, which would otherwise open a box again.
    ["ytd-moving-thumbnail-renderer", GONE],
    ["ytd-video-preview", GONE],
    // Drawn over the player, where there is no layout to close up.
    [".ytp-videowall-still-image", "visibility: hidden"],
    [".ytp-modern-videowall-still-image", "visibility: hidden"],
    [".ytp-ce-covering-image", "visibility: hidden"],
    [".ytp-autonav-endscreen-upnext-thumbnail", "visibility: hidden"],
  ];

  // Search and History are laid out alike, History with more room: the channel picture on the left, the texts
  // beside it, and the menu dots in a column of their own on the right. Nothing but
  // the thumbnail is removed. In search the order is title, one row with the channel,
  // views, date and badges, description, watched line, chapters.
  //
  // The distances are between what is seen, tails of letters included: 12 px between
  // a text and an edge (line, chapters) or two edges, 11 px between texts, 40 px
  // between results. The boxes are written closer, by the room inside them.
  const EDGE = 12;
  const RESULTS = 40;
  // Above the capitals of a title, in its box, and below the tails of 12/18 px text.
  const TITLE_TOP = 5;
  const TAIL = 1;
  // From the box of one text to the box of the next.
  const TEXTS = 5;
  const PICTURE = 36;
  const GAP = 8;
  // From the top of the title's box, so that the picture starts with the capitals and
  // ends on the baseline of the channel under a title of one line.
  const PICTURE_TOP = 4;
  // The column of the dots: 20 px clear, then the dots, 4 px wide, at the very edge.
  const DOTS = 24;
  // The results, the chips and Filters. The dots end where the icon of Filters does,
  // which is 20 px before the edge.
  const COLUMN = 800;
  const FILTERS_END = 20;

  // History has less text in a row, so its picture and channel row are larger, and
  // everything is further apart. Between boxes, except from the line on.
  const HISTORY_PICTURE = 40;
  const HISTORY_GAP = 12;
  const HISTORY_FONT = "font-size: 14px; line-height: 20px";
  // From the title to the channel row, from there to the line, and from the line, or
  // a last text, to the next title.
  const HISTORY_TEXTS = 9;
  const HISTORY_LINE = 23;
  const HISTORY_NEXT = 59;
  // In the middle of a title of one line, 22 px, and the channel row, 20 px. Under a
  // longer title it stays there.
  const HISTORY_PICTURE_TOP = Math.round((22 + HISTORY_TEXTS + 20 - HISTORY_PICTURE) / 2);

  const SEARCH_LIST = "ytd-search ytd-item-section-renderer > #contents";
  const VIDEO = "ytd-search ytd-video-renderer";
  const CHANNEL = "ytd-search ytd-channel-renderer";
  // Ads with a wide picture beside their text: the layout, and its text box.
  const ADS = [
    [".ytwCompactLandscapeNoButtonLayoutViewModelHost", "Metadata"],
    [".ytwTextImageNoButtonLayoutViewModelHost", "MetadataContainer"],
  ];
  // What the names of the parts of an ad's text start with, in every layout.
  const AD_TEXT = ".ytwFeedAdMetadataViewModelHost";
  const AD_SPONSORED = `${AD_TEXT}MetadataAdBadgeDetailsLineContainerStyleCompactSearch`;
  // A section such as "Latest from", with its results in a list of its own.
  const SECTION = `${SEARCH_LIST} > ytd-shelf-renderer:has(ytd-vertical-list-renderer)`;
  const SECTION_LIST = `${SECTION} ytd-vertical-list-renderer > #items`;
  // The description, and a second one with words from the video.
  const SNIPPET = ":is(.metadata-snippet-container, .metadata-snippet-container-one-line)";
  // YouTube leaves some boxes in place with nothing in them.
  const FILLED = ":has(> :not([hidden], :empty))";
  // The inner one of two boxes with this name, around the two pictures.
  const PAIR = ".ytAvatarStackViewModelAvatars .ytAvatarStackViewModelAvatars";
  const TITLE_FONT = "font-size: 16px; line-height: 22px; font-weight: 500";

  const SEARCH = [
    ...["ytd-two-column-search-results-renderer", "ytd-search-header-renderer"].map((box) => [
      `ytd-search ${box}`,
      `width: 100%; min-width: 0; max-width: ${COLUMN}px; margin-left: auto; margin-right: auto`,
    ]),
    [
      "ytd-search ytd-two-column-search-results-renderer #primary",
      `width: 100%; min-width: 0; max-width: ${COLUMN}px`,
    ],
    [SEARCH_LIST, `max-width: calc(100% - ${FILTERS_END}px)`],
    [`${SEARCH_LIST} > *`, `margin: 0 0 ${RESULTS - TITLE_TOP}px; padding: 0`],

    // A section: its heading is nearer to its results than to the one before.
    [`${SECTION} > #dismissible > *`, "margin-top: 0; margin-bottom: 0; padding-top: 0; padding-bottom: 0"],
    [`${SECTION} > #dismissible > #contents`, `margin-top: ${EDGE}px`],
    [`${SECTION_LIST} > *`, "margin: 0; padding: 0"],
    [`${SECTION_LIST} > * + *`, `margin-top: ${RESULTS - TITLE_TOP}px`],
    // Its "show more".
    [`${SECTION_LIST} ~ :not([hidden], :empty)`, `margin-top: ${EDGE}px; margin-bottom: 0`],

    // A video. The columns: picture; channel; views and date; badges; what is left;
    // dots. Only views and date always get their whole width, so a long name is cut
    // short and not they. The parts that go across several columns widen only the one
    // for what is left.
    [
      `${VIDEO} #dismissible > .text-wrapper`,
      `position: relative; display: grid; grid-template-columns: ${PICTURE}px minmax(0, max-content) ` +
        `max-content minmax(0, max-content) minmax(0, 1fr) ${DOTS - GAP}px; ` +
        `align-items: start; column-gap: ${GAP}px; height: auto`,
    ],
    // The children of these take part in the same grid.
    [`${VIDEO} #meta`, "display: contents"],
    [`${VIDEO} #title-wrapper`, "display: contents"],
    [`${VIDEO} .text-wrapper > *`, "grid-column: 2 / -2"],
    [`${VIDEO} #meta > *`, "grid-column: 2 / -2"],
    [`${VIDEO} #title-wrapper > *`, "grid-area: 1 / 2 / auto / -2"],
    [`${VIDEO} #video-title`, TITLE_FONT],
    // The button around the dots is 40 px wide, so it reaches out of the column. The
    // margin keeps it from making the title's row higher.
    [
      `${VIDEO} #menu`,
      "grid-area: 1 / -2 / auto / -1; justify-self: end; width: max-content; margin-bottom: -40px; " +
        "transform: translate(18px, 2px)",
    ],
    [
      `${VIDEO} #channel-info`,
      "grid-area: 2 / 2; display: flex; align-items: center; min-width: 0; height: 18px; " +
        `margin: ${TEXTS}px 0 ${-TAIL}px; padding: 0; line-height: 18px`,
    ],
    [`${VIDEO} #channel-info > *`, "min-width: 0"],
    // The picture, or the box for the pair of a video by two channels. No display
    // here: it could show the empty box of a video by one.
    ...["#channel-thumbnail", "#avatar"].map((picture) => [
      `${VIDEO} #channel-info ${picture}`,
      `position: absolute; top: ${PICTURE_TOP}px; left: 0; width: ${PICTURE}px; height: ${PICTURE}px; ` +
        "margin: 0; padding: 0",
    ]),
    [`${VIDEO} #channel-thumbnail :is(yt-img-shadow, img)`, `width: ${PICTURE}px; height: ${PICTURE}px`],
    // The pair: 24 px each, at the top left and the bottom right. Every box around a
    // picture sets its size.
    [
      `${VIDEO} #avatar :is(.ytSpecAvatarShapeHost, .ytSpecAvatarShapeBackgroundBorder, ` +
        ".ytSpecAvatarShapeAvatarSizeMedium, .ytSpecAvatarShapeImage)",
      "width: 24px; height: 24px",
    ],
    [
      `${VIDEO} #avatar ${PAIR}`,
      `display: block; position: relative; width: ${PICTURE}px; height: ${PICTURE}px`,
    ],
    [`${VIDEO} #avatar ${PAIR} > div`, "position: absolute; top: 0; left: 0; margin: 0"],
    [`${VIDEO} #avatar ${PAIR} > div + div`, `top: ${PICTURE - 24}px; left: ${PICTURE - 24}px`],
    // As lines of text these would leave room above a picture.
    [`${VIDEO} #avatar :is(yt-avatar-stack-view-model, avatar-view-model, yt-avatar-shape)`, "display: flex"],
    [`${VIDEO} #channel-info #attributed-channel-name`, "margin: 0; padding: 0"],
    [
      `${VIDEO} #dismissible ytd-video-meta-block`,
      "grid-area: 2 / 3; display: flex; flex-direction: row; align-items: center; height: 18px; " +
        `margin: ${TEXTS}px 0 ${-TAIL}px; line-height: 18px`,
    ],
    [`${VIDEO} #metadata-line`, "line-height: 18px"],
    // CC, New, 4K, Live. In a very narrow window these are cut before views and date.
    [
      `${VIDEO} #badges.ytd-video-renderer:not([hidden])`,
      "grid-area: 2 / 4; display: flex; align-items: center; min-width: 0; height: 18px; " +
        `margin: ${TEXTS}px 0 ${-TAIL}px; overflow-x: clip`,
    ],
    [`${VIDEO} #badges.ytd-video-renderer *`, "margin-top: 0; margin-bottom: 0"],
    // Each text gives up the room under its tails, and the next text takes it back. So
    // whatever else comes next, here or as the next result, starts from what is seen.
    [`${VIDEO} ${SNIPPET}`, "margin: 0; padding: 0"],
    [`${VIDEO} ${SNIPPET}${FILLED}`, `margin: ${TEXTS + TAIL}px 0 ${-TAIL}px`],
    [`${VIDEO} #expandable-metadata`, "margin: 0"],
    [`${VIDEO} #expandable-metadata${FILLED}`, `margin-top: ${EDGE}px`],

    // A channel: its picture at the left edge, then its name and lines. It ends in a
    // text, and has no dots, but Subscribe keeps out of their column.
    [
      `${SEARCH_LIST} > ytd-channel-renderer`,
      `box-sizing: border-box; margin-bottom: ${RESULTS - TITLE_TOP - TAIL}px; padding-right: ${DOTS}px`,
    ],
    [`${CHANNEL} #content-section`, "align-items: center; height: auto; min-height: 0"],
    [
      `${CHANNEL} #avatar-section`,
      `flex: none; width: ${PICTURE}px; min-width: 0; max-width: none; margin: 0 ${GAP}px 0 0`,
    ],
    [`${CHANNEL} #avatar-section .channel-link`, "display: block; margin: 0"],
    ...["#avatar", "yt-img-shadow", "yt-img-shadow img"].map((picture) => [
      `${CHANNEL} ${picture}`, `width: ${PICTURE}px; height: ${PICTURE}px; margin: 0; border-radius: 50%`,
    ]),
    ...["#info-section", "#info"].map((box) => [
      `${CHANNEL} ${box}`,
      "height: auto; min-height: 0; margin-top: 0; margin-bottom: 0; padding-top: 0; padding-bottom: 0",
    ]),
    [`${CHANNEL} #info-section`, "flex: 1; max-width: none"],
    [`${CHANNEL} #info *`, "min-height: 0"],
    [`${CHANNEL} #channel-title`, `margin: 0; padding: 0; ${TITLE_FONT}`],
    [`${CHANNEL} #metadata`, `margin: ${TEXTS}px 0 0; padding: 0; line-height: 18px`],
    [`${CHANNEL} #description`, `margin: ${TEXTS}px 0 0; padding: 0`],

    // A playlist: its title like those of the videos, whichever element inside has
    // the font.
    ["ytd-search yt-lockup-view-model h3", TITLE_FONT],
    ["ytd-search yt-lockup-view-model h3 *", TITLE_FONT],
    // Ads. Their texts stay at the left edge, where they have no channel picture.
    // Their layouts bring a margin of their own above the gap.
    ["ytd-search #rendering-content > *", "margin-top: 0"],
    // YouTube has 2 px more above the description, whose line is higher than its text.
    [`ytd-search ${AD_TEXT}TextsStyleCompactHeadline`, `${TITLE_FONT}; margin-bottom: ${TEXTS - 2}px`],
    [`ytd-search ${AD_SPONSORED}`, `padding-top: ${TEXTS}px`],
    // With the advertiser's picture, which is higher than the text.
    [`ytd-search ${AD_SPONSORED}:has(.ytSpecAvatarShapeAvatarSizeExtraSmall)`, `padding-top: ${EDGE - TAIL}px`],
    // The dots, in the column of the others and level with the capitals.
    [`ytd-search ${AD_TEXT}MenuButton`, "transform: translate(8px, -3px)"],

    // As a block, the text of these has the whole width, however it was set beside
    // the picture.
    ...ADS.flatMap(([layout, text]) => [
      [`ytd-search ${layout}ImageHoverOverlayContainer`, GONE],
      [`ytd-search ${layout}`, "display: block; padding-left: 0"],
      [
        `ytd-search ${layout}${text}`,
        "box-sizing: border-box; width: 100%; max-width: none; margin-left: 0; padding-left: 0",
      ],
    ]),
    // Their slot has no gap of its own. As a block it takes one. Other ads are in a
    // wrapper that has the gap already, but stands in a line of text, which would add
    // room above it.
    ["ytd-search ytd-search-pyv-renderer:not([hidden])", "display: block"],
    [
      "ytd-search ytd-ad-slot-renderer:has(ytd-in-feed-ad-layout-renderer)" +
        ":not([hidden]):not(ytd-search-pyv-renderer *)",
      `display: block; margin: 0 0 ${RESULTS - TITLE_TOP}px`,
    ],
  ];

  // Rows in the current markup: History, and the playlists among search results.
  const HISTORY_ROW = 'ytd-browse[page-subtype="history"] yt-lockup-view-model';
  const LIST_ROW = `${SEARCH_LIST} > yt-lockup-view-model`;
  const ROWS = [
    {
      row: HISTORY_ROW, picture: HISTORY_PICTURE, top: HISTORY_PICTURE_TOP, gap: HISTORY_GAP,
      toLine: HISTORY_LINE,
    },
    { row: LIST_ROW, picture: PICTURE, top: PICTURE_TOP, gap: GAP, toLine: EDGE - TAIL },
  ];
  // The title and the rows of text under it, beside the channel picture.
  const HOST_TEXT = ".ytLockupMetadataViewModelTextContainer";
  const HOST_PICTURE = ".ytLockupMetadataViewModelAvatar";
  const ROW_LAYOUT = [
    ...ROWS.flatMap(({ row, picture, top, gap }) => [
      // YouTube puts the picture in each item of History, and hides it.
      [
        `${row} ${HOST_PICTURE}`,
        `display: block; flex: none; width: ${picture}px; height: ${picture}px; ` +
          `margin: ${top}px ${gap}px 0 0; padding: 0`,
      ],
      [`${row} ${HOST_TEXT}`, `margin-bottom: ${-TAIL}px; padding: 0 ${DOTS}px 0 0`],
      [`${row} .ytLockupMetadataViewModelTitle`, "padding-right: 0"],
      // With 2 px of YouTube's own, as far apart as the texts of a search result.
      ...[".ytContentMetadataViewModelMetadataRow", "yt-content-metadata-view-model > *"].map((line) => [
        `${row} ${line}`, `padding: ${TEXTS - 2}px 0 0`,
      ]),
      [`${row} .ytLockupMetadataViewModelMenuButton`, "transform: translate(8px, -4px)"],
      // Without a picture the texts still start where those of the other rows do.
      [`${row}:not(:has(${HOST_PICTURE})) ${HOST_TEXT}`, `padding-left: ${picture + gap}px`],
    ]),
    // Every box around the picture sets its size, which would cut a larger one. A pair,
    // of a video by two channels, stays as YouTube draws it.
    [
      `${HISTORY_ROW} ${HOST_PICTURE} :is(yt-decorated-avatar-view-model, yt-avatar-shape, ` +
        ".ytSpecAvatarShapeHost, .ytSpecAvatarShapeButton, .ytSpecAvatarShapeButtonMedium, " +
        ".ytSpecAvatarShapeAvatarSizeMedium, .ytSpecAvatarShapeImageOverlays, img)" +
        ":not(yt-avatar-stack-view-model *)",
      `width: ${HISTORY_PICTURE}px; height: ${HISTORY_PICTURE}px`,
    ],
    ...["", " span"].map((part) => [
      `${HISTORY_ROW} .ytContentMetadataViewModelMetadataRow${part}`, HISTORY_FONT,
    ]),
    // On top of the distance the row has in search.
    [`${HISTORY_ROW} .ytLockupMetadataViewModelMetadata`, `margin-top: ${HISTORY_TEXTS - TEXTS}px`],
    [`${HISTORY_ROW} + yt-lockup-view-model`, `margin-top: ${HISTORY_NEXT}px`],
  ];

  // The line goes under the row of channel, views and date, and in search under the
  // description after it. The bar stays in the thumbnail link and is positioned from
  // the text by CSS anchors. Every box between the bar and the item's own relative box
  // must stay static.
  const TITLE_ANCHOR = "--ytt-title";
  const CHANNEL_ANCHOR = "--ytt-channel";
  const LINE_ANCHOR = "--ytt-line";
  const SCOPE = `anchor-scope: ${TITLE_ANCHOR}, ${CHANNEL_ANCHOR}, ${LINE_ANCHOR}`;
  const HOST = ".ytLockupViewModelHost";
  const HOST_TITLE = "h3.ytLockupMetadataViewModelHeadingReset";
  // The block of channel, views and date rows under the title.
  const HOST_META = ".ytLockupMetadataViewModelMetadata";
  // Older markup: search results, and rows like them; playlists keep the line above.
  const RESULT = "ytd-video-renderer #dismissible";
  // Every form of the line that moves there.
  const MOVED = [`${HOST} ${BAR}`, `${HOST} ${STAND_IN}`, `${RESULT} ${BAR}`, `${RESULT} ${OLD_BAR}`];
  // An item has a line if it has the bar, or we are standing in for it.
  const HAS_LINE = [`:has(${BAR})`, `:has(${LOCKUP_LINK}[${SEEN}])`];
  const LINED = HAS_LINE.map((has) => `${HOST}${has}`);
  const LINED_RESULT = [`:has(${BAR})`, `:has(${OLD_BAR})`].map((has) => `${RESULT}${has}`);

  // These come after THUMBNAILS and rely on it: some are no more specific.
  const BELOW_CHANNEL = [
    [HOST, SCOPE],
    [RESULT, SCOPE],
    [`${HOST} ${HOST_TITLE}`, `anchor-name: ${TITLE_ANCHOR}`],
    [`${RESULT} h3.title-and-badge`, `anchor-name: ${TITLE_ANCHOR}`],
    [`${HOST} ${HOST_META}`, `anchor-name: ${CHANNEL_ANCHOR}`],
    // The whole row, since with two channels there is no ytd-channel-name to see.
    [`${RESULT} #channel-info`, `anchor-name: ${CHANNEL_ANCHOR}`],
    ...MOVED.map((selector) => [
      selector,
      // The menu button, with its hover circle, has z-index 1 and comes later in
      // the page, so the line needs 2 to be drawn over it. It never takes its clicks.
      "z-index: 2; pointer-events: none; position: absolute; bottom: auto; " +
        `top: calc(anchor(${CHANNEL_ANCHOR} bottom) + 5px); ` +
        `left: anchor(${TITLE_ANCHOR} left); right: 0; margin: 0`,
    ]),
    // Grid cards stop 20 px short: the menu dots start 12 px from the item's right
    // edge, which leaves 8 px, the gap between the channel picture and the title.
    // Rows use the full width, but for those with a column for the dots, below.
    [`${CARD} ${BAR}`, "right: 20px"],
    [`${CARD} ${STAND_IN}`, "right: 20px"],
    // 13 px: the 5 px gap, the 3 px line and 5 px under it. The title's capitals
    // start about 5 px inside its line box, so the space matches above and below.
    // It goes inside the text block, so the channel picture is centred on the
    // text and line together, and on the hover card, which reaches 12 px further
    // at both ends.
    ...LINED.map((item) => [`${item} ${HOST_TEXT}`, "padding-bottom: 13px"]),
    // The 5 px gap, the line and 4 px, before the description's own 8 px.
    ...LINED_RESULT.map((item) => [`${item}:not(ytd-search *) #channel-info`, "margin-bottom: 12px"]),

    // History, and rows like it in search.
    ...ROWS.flatMap(({ row, toLine }) => [
      ...[BAR, STAND_IN].map((line) => [
        `${row} ${line}`, `top: calc(anchor(${CHANNEL_ANCHOR} bottom) + ${toLine}px); right: ${DOTS}px`,
      ]),
      // The gap and the line's 3 px, inside the text block.
      ...HAS_LINE.map((has) => [`${row}${has} ${HOST_TEXT}`, `padding-bottom: ${toLine + 3 + TAIL}px`]),
    ]),

    // In search an empty row of the grid keeps the line's place, whatever there is
    // above it, and the line is drawn over that row.
    ...LINED_RESULT.flatMap((item) => [
      [
        `ytd-search ${item} > .text-wrapper::after`,
        `content: ""; grid-column: 2 / -2; height: 3px; margin-top: ${EDGE}px; anchor-name: ${LINE_ANCHOR}`,
      ],
      // The chapters, and what may follow them, go below it.
      [`ytd-search ${item} #expandable-metadata`, "order: 1"],
      [`ytd-search ${item} #expandable-metadata ~ *`, "order: 1"],
    ]),
    ...[BAR, OLD_BAR].map((line) => [
      `ytd-search ${RESULT} ${line}`,
      `top: anchor(${LINE_ANCHOR} top); left: anchor(${LINE_ANCHOR} left); right: anchor(${LINE_ANCHOR} right)`,
    ]),
  ];

  const SHORT_LINK = 'a[href^="/shorts/"]';

  const REMOVED = {
    // The bar under a search result that lists its chapters or has a summary.
    chapters: [`${VIDEO} #expandable-metadata`],
    home: ['ytd-browse[page-subtype="home"] ytd-rich-grid-renderer'],
    related: ["ytd-watch-flexy #related"],
    endscreen: [
      ".html5-endscreen",
      ".ytp-endscreen-content",
      ".ytp-fullscreen-grid",
      ".ytp-ce-element",
    ],
    shorts: [
      'ytd-guide-entry-renderer:has(a[title="Shorts"])',
      'ytd-mini-guide-entry-renderer:has(a[title="Shorts"])',
      'ytd-mini-guide-entry-renderer[aria-label="Shorts"]',
      "ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts])",
      "ytd-rich-section-renderer:has(ytm-shorts-lockup-view-model)",
      "grid-shelf-view-model:has(ytm-shorts-lockup-view-model)",
      "ytd-reel-shelf-renderer",
      `ytd-rich-item-renderer:has(${SHORT_LINK})`,
      `ytd-video-renderer:has(${SHORT_LINK})`,
      `ytd-grid-video-renderer:has(${SHORT_LINK})`,
      `ytd-compact-video-renderer:has(${SHORT_LINK})`,
      `yt-lockup-view-model:has(${SHORT_LINK})`,
      'yt-tab-shape[tab-title="Shorts"]',
    ],
    comments: [
      "ytd-comments#comments",
      'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"]',
      "ytd-reel-video-renderer #comments-button",
    ],
  };

  // For pointerover, which also fires on moves inside a card: only an entry
  // from outside counts, when the bar is still there to be read.
  function rememberWatched(event, parsePercent) {
    const lockup = event.target.closest?.(LOCKUP);
    if (!lockup || lockup.contains(event.relatedTarget)) return;
    const link = lockup.querySelector(LOCKUP_LINK);
    if (!link) return;
    const share = parsePercent(lockup.querySelector(WATCHED_SEGMENT)?.style.width);
    link.toggleAttribute(SEEN, share !== null);
    if (share === null) link.style.removeProperty(SEEN_SHARE);
    else link.style.setProperty(SEEN_SHARE, `${share}%`);
  }

  function forgetWatched() {
    for (const link of document.querySelectorAll(`[${SEEN}]`)) {
      link.removeAttribute(SEEN);
      link.style.removeProperty(SEEN_SHARE);
    }
  }

  // The filter chips above search results have no attribute naming them, so
  // the Shorts one is found by its label (a brand name, never translated).
  const CHIPS = "yt-chip-cloud-chip-renderer, chip-view-model";
  const SHORTS_CHIP = "data-ytt-shorts-chip";

  // YouTube reuses chip elements, so a mark is removed as readily as added.
  function markShortsChips() {
    for (const chip of document.querySelectorAll(CHIPS)) {
      chip.toggleAttribute(SHORTS_CHIP, chip.textContent.trim() === "Shorts");
    }
  }

  // ---- Copy button ----------------------------------------------------------

  // The button is a copy of a real one beside it, so its look and hover are
  // YouTube's own. Copying leaves out YouTube's scripts, which do the pressing.
  const NEXT = "ytSpecButtonShapeNext";
  const NEIGHBOURS = `ytd-watch-metadata #actions button.${NEXT}Host`;
  const TEXT = `${NEXT}ButtonTextContent`;
  const ICON_PLACE = new RegExp(`^${NEXT}Icon(Button|Leading|Trailing|LeadingTrailing)$`);
  const FEEDBACK = "yt-touch-feedback-shape";
  const TOUCH = "ytSpecTouchFeedbackShape";
  const PRESSED = `${TOUCH}Down`;
  const FOCUSED = `${NEXT}Focused`;
  // The light YouTube draws on its buttons, on some visits only.
  const LIGHT = 'yt-light-shape, [class*="LightShape"]';
  // All that is kept of the attributes: the rest names, tracks or describes
  // the neighbour.
  const KEPT = ["class", "style"];

  // The first drawing that is not part of the light.
  function iconOf(button) {
    return [...button.querySelectorAll("svg")].find((s) => !s.closest(LIGHT));
  }

  // By keyboard only. YouTube's script then takes the light off the button.
  function isFocused(button) {
    return button.classList.contains(FOCUSED) || button.matches(":focus-visible");
  }

  // The button to copy, or null while there is none. Never one half of a pair,
  // such as like and dislike, whose ends differ.
  function findNeighbour(ownId) {
    const usable = [...document.querySelectorAll(NEIGHBOURS)].filter(
      (b) => b.id !== ownId && !b.disabled && !/Segmented|Disabled/.test(b.className) && iconOf(b),
    );
    const tonal = usable.filter((b) => b.classList.contains(`${NEXT}Tonal`));
    return tonal.find((b) => b.classList.contains(`${NEXT}IconButton`)) || tonal[0] || usable[0] || null;
  }

  function copyNeighbour(neighbour, withText) {
    const copy = neighbour.cloneNode(true);
    const icon = iconOf(copy);
    for (const node of [copy, ...copy.querySelectorAll("*")]) {
      if (node.closest("svg")) continue;
      for (const { name } of [...node.attributes]) if (!KEPT.includes(name)) node.removeAttribute(name);
    }
    // The button has a spoken name of its own.
    for (const part of copy.children) part.setAttribute("aria-hidden", "true");
    for (const name of [...copy.classList]) if (ICON_PLACE.test(name)) copy.classList.remove(name);
    copy.classList.add(`${NEXT}Icon${withText ? "Leading" : "Button"}`);
    copy.querySelector(`.${PRESSED}`)?.classList.remove(PRESSED);
    for (const text of copy.querySelectorAll(`.${TEXT}`)) text.remove();
    icon.replaceChildren();
    icon.setAttribute("viewBox", "0 0 24 24");
    if (withText) {
      const text = document.createElement("div");
      text.className = `${TEXT} ${NEXT}ElevatedContent`;
      [...copy.children].find((c) => c.contains(icon)).after(text);
    }
    return copy;
  }

  // What each of our buttons was made from: the neighbour's HTML as it was, and
  // the copy's.
  const origins = new WeakMap();

  // Makes our button, or brings the one given up to date with the neighbour. One
  // that is focused, pressed or pointed at shows its state, so that waits.
  function matchNeighbour(button, neighbour, withText) {
    const old = origins.get(button);
    if (old && (isFocused(neighbour) || neighbour.matches(":hover, :active"))) return button;
    const from = `${withText} ${neighbour.outerHTML}`;
    if (old?.from === from) return button;
    const copy = copyNeighbour(neighbour, withText);
    const made = copy.outerHTML;
    if (!button) button = copy;
    else if (old?.made !== made) {
      // Still the same button, so that it keeps the focus.
      button.className = copy.className;
      button.style.cssText = copy.style.cssText;
      button.replaceChildren(...copy.children);
      delete button.dataset.yttState;
      if (lightsOff.delete(button)) showFocus(button, true);
    }
    origins.set(button, { from, made });
    return button;
  }

  // Our focused buttons, each with its light and what came after that.
  const lightsOff = new WeakMap();

  // Keyboard focus, as YouTube's script does it: their class, and no light.
  function showFocus(button, on) {
    if (lightsOff.has(button) === on) return;
    button.classList.toggle(FOCUSED, on);
    if (on) {
      const light = [...button.children].find((c) => c.matches(LIGHT));
      lightsOff.set(button, { light, next: light?.nextElementSibling });
      light?.remove();
    } else {
      const { light, next } = lightsOff.get(button);
      lightsOff.delete(button);
      if (light) button.insertBefore(light, next);
    }
  }

  function addFocus(button) {
    button.addEventListener("focus", () => showFocus(button, button.matches(":focus-visible")));
    button.addEventListener("blur", () => showFocus(button, false));
  }

  // Pressing, as YouTube's script does it.
  function addPress(button) {
    button.addEventListener("pointerdown", (down) => {
      if (down.button !== 0) return;
      const ends = ["pointerup", "pointercancel"];
      button.querySelector(FEEDBACK)?.classList.add(PRESSED);
      const release = (up) => {
        if (up.pointerId !== down.pointerId) return;
        for (const name of ends) document.removeEventListener(name, release, true);
        button.querySelector(FEEDBACK)?.classList.remove(PRESSED);
        if (up.type !== "pointerup" || !button.contains(up.target)) return;
        const fade = (part, opacity, easing) =>
          button.querySelector(`.${TOUCH}${part}`)?.animate([{ opacity, easing }, { opacity: 0 }], 400);
        fade("Fill", 0.1, "cubic-bezier(0.05, 0, 0, 1)");
        fade("Stroke", 0.2, "cubic-bezier(0.2, 0, 0.6, 1)");
      };
      for (const name of ends) document.addEventListener(name, release, true);
    });
  }

  // The tooltip's distance from the button in pixels, and how long it takes to
  // go in milliseconds, as on YouTube's own.
  const TIP_GAP = 16;
  const TIP_FADE = 80;

  // Only what is ours: the place, the tooltip and the turning ring. The box holds
  // button and tooltip.
  function buttonCss(boxId, id) {
    return `
#${boxId} { flex: none; margin-left: 8px; }
#${id} { vertical-align: top; }
#${boxId} .ytt-tip {
  position: absolute; inset: auto; margin: 0; padding: 8px; border: 0; border-radius: 4px;
  overflow: visible; pointer-events: none; white-space: nowrap; opacity: 0;
  font: 400 12px/18px Roboto, Arial, sans-serif; color: #fff; background: #606060;
}
#${boxId} .ytt-tip.ytt-shown { opacity: 0.9; }
@media (prefers-reduced-motion: no-preference) {
  #${boxId} .ytt-tip { transition: opacity ${TIP_FADE}ms; }
  #${boxId} .ytt-tip.ytt-shown { transition: opacity 0.15s ease-in; }
  #${id} .ytt-working { animation: ytt-turn 1s linear infinite; }
}
@keyframes ytt-turn { to { transform: rotate(360deg); } }`;
  }

  // What the button shows in each state, drawn on a 24 px square.
  const STROKE = {
    fill: "none", stroke: "currentColor", "stroke-width": 2,
    "stroke-linecap": "round", "stroke-linejoin": "round",
  };
  const BUTTON_STATES = {
    rest: {
      word: "Transcript",
      label: "Copy transcript",
      symbol: [
        ["rect", { ...STROKE, x: 4, y: 3, width: 16, height: 18, rx: 2.5 }],
        ["path", { ...STROKE, d: "M8 8h8M8 12h8M8 16h4.500" }],
      ],
    },
    working: {
      word: "Copying",
      label: "Copying transcript",
      symbol: [
        ["circle", { ...STROKE, cx: 12, cy: 12, r: 8.5, "stroke-opacity": 0.25 }],
        ["path", { ...STROKE, d: "M12 3.500a8.500 8.500 0 0 1 8.500 8.500" }],
      ],
    },
    copied: {
      word: "Copied",
      label: "Transcript copied",
      symbol: [["path", { ...STROKE, d: "M4.500 12.700l5 5L19.700 7" }]],
    },
  };

  // Built node by node, since YouTube's page refuses HTML given as text.
  function svg(tag, attributes, children = []) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.append(...children);
    return node;
  }

  // Draws a state on the button in the box and returns true, unless it is there
  // already: drawing it again would restart the turning ring.
  function drawButton(box, button, state) {
    if (button.dataset.yttState === state) return false;
    button.dataset.yttState = state;
    const { word, label, symbol } = BUTTON_STATES[state];
    button.setAttribute("aria-label", label);
    if (state === "working") button.setAttribute("aria-busy", "true");
    else button.removeAttribute("aria-busy");
    const icon = iconOf(button);
    icon.setAttribute("class", `ytt-${state}`);
    icon.replaceChildren(...symbol.map(([tag, attributes]) => svg(tag, attributes)));

    const text = button.querySelector(`.${TEXT}`);
    const old = box.querySelector(".ytt-tip");
    if (text) {
      // Every state is as wide as the resting one.
      button.style.minWidth = "";
      text.textContent = BUTTON_STATES.rest.word;
      if (state !== "rest") button.style.minWidth = `${button.getBoundingClientRect().width}px`;
      text.textContent = word;
      old?.remove();
    } else if (!old) box.append(tip(BUTTON_STATES.rest.label));
    return true;
  }

  // A popover, because YouTube may cut off what reaches out of its button row.
  function tip(text) {
    const label = document.createElement("span");
    label.className = "ytt-tip";
    label.setAttribute("popover", "manual");
    label.setAttribute("aria-hidden", "true");
    label.textContent = text;
    return label;
  }

  // Where a tooltip of this height starts: below the button, or above it if it
  // would not fit in the window. All measured from the window's top.
  function tipTop({ top, bottom }, height, windowHeight) {
    const fits = windowHeight - bottom >= TIP_GAP + height;
    return Math.round(fits ? bottom + TIP_GAP : top - TIP_GAP - height);
  }

  // The button has a tooltip only without text. It is placed when it appears.
  function showTip(box, button, show) {
    const label = box.querySelector(".ytt-tip");
    if (!label || label.classList.contains("ytt-shown") === show) return;
    if (!show) {
      label.classList.remove("ytt-shown");
      setTimeout(() => {
        // It may be wanted again by now, or gone with its button.
        if (label.isConnected && !label.classList.contains("ytt-shown")) label.togglePopover(false);
      }, TIP_FADE);
      return;
    }
    label.togglePopover(true);
    const place = button.getBoundingClientRect();
    label.style.left = `${Math.round(place.left + (place.width - label.offsetWidth) / 2) + scrollX}px`;
    label.style.top = `${tipTop(place, label.offsetHeight, innerHeight) + scrollY}px`;
    // After the measuring, so that it fades in from nothing.
    label.classList.add("ytt-shown");
  }

  function rule(root, [selector, declarations]) {
    const important = declarations.split("; ").map((d) => `${d} !important;`).join(" ");
    return `${root} ${selector} { ${important} }`;
  }

  // One rule per selector: one that Firefox rejects then costs only itself.
  function hidingCss() {
    const hidden = (r) => rule("html[data-ytt-thumbnails]", r);
    const rules = [...THUMBNAILS, ...SEARCH, ...ROW_LAYOUT].map(hidden);
    rules.push("@supports (anchor-scope: all) {", ...BELOW_CHANNEL.map(hidden), "}");
    for (const [name, selectors] of Object.entries(REMOVED)) {
      for (const s of selectors) {
        rules.push(`html[data-ytt-${name}] ${s} { display: none !important; }`);
      }
    }
    rules.push(`html[data-ytt-shorts] [${SHORTS_CHIP}] { display: none !important; }`);
    return rules.join("\n");
  }

  // Features whose target must exist on a given page. If it is missing there,
  // YouTube has probably changed and we say so in the console. The end screen
  // and Shorts are often legitimately absent, so they are not checked.
  const EXPECTED = [
    { feature: "home", path: /^\/$/, anchor: "ytd-browse", target: REMOVED.home[0] },
    { feature: "related", path: /^\/watch$/, anchor: "ytd-watch-flexy", target: REMOVED.related[0] },
    { feature: "comments", path: /^\/watch$/, anchor: "ytd-watch-flexy", target: REMOVED.comments[0] },
    {
      feature: "thumbnails",
      path: /^\/(results)?$/,
      anchor: "ytd-video-renderer, ytd-rich-item-renderer",
      target: "yt-thumbnail-view-model, ytd-thumbnail, ytd-playlist-thumbnail",
    },
  ];

  function missingFeatures(enabled) {
    return EXPECTED.filter(
      (e) =>
        enabled[e.feature] &&
        e.path.test(location.pathname) &&
        document.querySelector(e.anchor) &&
        !document.querySelector(e.target),
    ).map((e) => e.feature);
  }

  // ---- Player (page world only) ---------------------------------------------

  function player() {
    const id = location.pathname.startsWith("/shorts/") ? "shorts-player" : "movie_player";
    return document.getElementById(id);
  }

  // xtags is a small base64 record; the original track carries acont=original.
  function isOriginalFormat(format) {
    let tags = format.xtags;
    if (!tags && format.url) tags = new URL(format.url).searchParams.get("xtags");
    if (!tags) return false;
    if (/acont=original/.test(tags)) return true;
    try {
      const decoded = atob(decodeURIComponent(tags).replace(/-/g, "+").replace(/_/g, "/"));
      return /acont[^a-z]{0,4}original/.test(decoded);
    } catch {
      return false;
    }
  }

  // What is playing and which audio tracks it has, or null if not ready.
  // Throws if the player no longer has the calls we use.
  function readAudio() {
    const p = player();
    const hasCalls = p && typeof p.getVideoData === "function";
    if (!hasCalls && /^\/(watch$|shorts\/)/.test(location.pathname)) {
      // Normal for a moment while loading; page.js only reports it if it lasts.
      throw new Error("The video player was not found.");
    }
    if (!hasCalls || p.classList.contains("ad-showing")) return null;
    const videoId = p.getVideoData()?.video_id;
    if (!videoId) return null;
    const raw = p.getAvailableAudioTracks() || [];
    const tracks = raw.map((track) => {
      const info = track.getLanguageInfo();
      return { id: info.id, name: info.name, track };
    });
    const response = p.getPlayerResponse?.();
    const formats =
      response?.videoDetails?.videoId === videoId
        ? response.streamingData?.adaptiveFormats || []
        : [];
    const originalIds = formats
      .filter((f) => f.audioTrack && isOriginalFormat(f))
      .map((f) => f.audioTrack.id);
    const currentId = tracks.length > 1 ? p.getAudioTrack()?.getLanguageInfo().id : null;
    return { videoId, tracks, originalIds: [...new Set(originalIds)], currentId };
  }

  function setAudio(state, id) {
    player().setAudioTrack(state.tracks.find((t) => t.id === id).track);
  }

  // ---- Transcript -----------------------------------------------------------

  const ACTION_BAR = "ytd-watch-metadata #top-level-buttons-computed";
  const DESCRIPTION = "ytd-watch-metadata #description";
  const SHOW_TRANSCRIPT = "ytd-video-description-transcript-section-renderer button";
  const OPEN_PANEL =
    'ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]';
  const CLOSE_PANEL = "#visibility-button button";
  // Current markup first, then the older one.
  const ROW_KINDS = [
    {
      row: "transcript-segment-view-model",
      time: ".ytwTranscriptSegmentViewModelTimestamp",
      text: 'span[role="text"], .ytAttributedStringHost, .yt-core-attributed-string',
    },
    {
      row: "ytd-transcript-segment-renderer",
      time: ".segment-timestamp",
      text: ".segment-text",
    },
  ];

  // Segments of the transcript panel that is open now; empty if none is.
  function readSegments() {
    for (const panel of document.querySelectorAll(OPEN_PANEL)) {
      for (const kind of ROW_KINDS) {
        const rows = panel.querySelectorAll(kind.row);
        if (!rows.length) continue;
        return [...rows].map((row) => ({
          time: row.querySelector(kind.time)?.textContent || "",
          text: row.querySelector(kind.text)?.textContent || "",
        }));
      }
    }
    return [];
  }

  function closeTranscript() {
    for (const panel of document.querySelectorAll(OPEN_PANEL)) {
      if (ROW_KINDS.some((k) => panel.querySelector(k.row))) {
        panel.querySelector(CLOSE_PANEL)?.click();
      }
    }
  }

  globalThis.yttSite = {
    hidingCss,
    buttonCss,
    findNeighbour,
    isFocused,
    matchNeighbour,
    addPress,
    addFocus,
    drawButton,
    showTip,
    tipTop,
    markShortsChips,
    rememberWatched,
    forgetWatched,
    missingFeatures,
    isOriginalFormat,
    readAudio,
    setAudio,
    readSegments,
    closeTranscript,
    isWatchPage: () => location.pathname === "/watch",
    actionBar: () => document.querySelector(ACTION_BAR),
    description: () => document.querySelector(DESCRIPTION),
    showTranscriptButton: () => document.querySelector(SHOW_TRANSCRIPT),
  };
  if (typeof module !== "undefined") module.exports = globalThis.yttSite;
})();
