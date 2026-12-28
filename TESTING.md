# Live checks in Firefox

Load both as described in the README and keep the web console open for `YouTube Tranquil:` lines.

## YouTube

1. Both load with no manifest warnings in `about:debugging`. The look:
   - The toolbar and the extensions menu show the same colour icon as the add-ons page, sharp in both. Its red
     and that of the switches look like one colour.
   - The popup matches `test/look.html` in light and dark, with no rim between it and Firefox's frame and
     no scroll bar. The switches, the menu and the shortcut end on one line. Nothing slides on opening.
   - Tab reaches every control, with a visible ring. A click on a row's words works its switch.
   - Button text and Include timestamps are greyed out while Copy button is off. Their values are back
     when it is switched on.
   - The shortcut reads `⌥⇧T` on a Mac and `Shift+Alt+T` elsewhere, and `Not set` without one.
   - After an update from an earlier version, every switch is where it was. Search chapters, new to
     that version, is on.
2. Set the YouTube interface to a language other than a dubbed video's original. Open that video:
   the original plays. Pick a dub by hand: it stays.
3. Go from a dubbed video to the home page and open the same video again: still the original.
   Repeat by clicking to another dubbed video (no reload), on a playlist's next item, and on Shorts.
4. Switch Original audio off, then open a dubbed video: left alone. Switch on: it changes.
5. Turn each hiding switch on and off without reloading, and check: home, search, subscriptions,
   a channel (including its Shorts tab), a watch page, the end of a video, the sidebar (wide and
   narrow), the notification list. With all on, reload and watch for flashes.
   With all on, live chat keeps its messages, and the fundraiser box beside a video keeps its size,
   pictures and buttons.
   Search chapters, with Thumbnails on and off: the bar with chapters or a summary under a search result
   goes, without a gap, and returns when switched off. Chapters on a watch page stay.
   With Shorts hidden, the Shorts chip above search results goes, and returns when switched off.
   The transcript button is a copy of a neighbour (Share, or the three dots while Share has text).
   In light and dark:
   - It looks like its neighbours at rest, on hover, pressed and let go, with the same fine light at 5x, and
     none on visits where YouTube draws none. Pressed, dragged off and let go, it does not fade.
   - It is level with them, 8 px after Share, and follows a change of window width and of theme.
   - By keyboard it has the same ring, inner border and missing fill and light as they have, and is back to
     rest afterwards; a click shows none of it. While Share is focused, pressed or pointed at, ours stays at
     rest. It never shows unstyled while the page loads.
   - With Button text on, it is built like the like button: symbol, word and spacing match.
   - Its tooltip behaves like the one on Share: 16 px below, or above when the window ends too soon, and
     fading in and out. So it does by keyboard and after scrolling. Neither it nor the focus ring is cut off.
   - Switching Button text on and off changes the button in open tabs, without reloading. With text, the
     button keeps its width while copying.
6. Hide thumbnails, on home, subscriptions, a channel's Videos tab, search, a playlist page, the
   playlist beside a video, related videos, notifications and a Shorts shelf:
   - Search and History, in light and dark, at 500, 700, 1000, 1288, 1720 and 2300 px wide, with the
     sidebar open and closed. With the switch off both are YouTube's own.
     - Nothing overflows. No title reaches the dots. A long channel name is cut short before views and date
       are, also with several badges.
     - In search the channel picture is 36 px, at the left edge, from the top of the title's capitals to
       the baseline of the channel under a title of one line. All texts, the line and the chapters start
       8 px after it. A video by two channels has both pictures in that place, 24 px each, one at the top
       left and one at the bottom right.
     - The dots end at the right edge, level with the capitals of the title's first line, and still click.
       Texts, line, chapters and Subscribe stop 20 px before them.
     - In search, measured between what is seen, tails of letters included: 12 px between a text and the
       line or the chapters, and between those two; 11 px between title, channel row and description; 40 px
       between results. So it is under titles of one line and of two, and with and without description,
       second description, line, badges and chapters. No tail of a letter is cut off.
   - Search:
     - Results, chips and Filters share one column, at most 800 px wide, in the middle of the space beside
       the sidebar. The dots end where the icon of Filters does. Every title is there.
     - A video: title; one row with channel, views, date and badges (CC, New, 4K, Live); description; the
       line; chapters or summary, if Search chapters is off. Only the thumbnail is gone.
     - A channel: picture, name, handle, description, Subscribe at the right.
     - A playlist keeps all its lines. Its title has the size and weight of a video's.
     - A section such as "Latest from" has its results as far apart as the others, 40 px above its heading
       and less below. "Show more" is near the last result and works.
     - In ads and shelves nothing is cut off. Ads with a wide picture beside their text (there are two
       layouts) have only the text, from the column's left edge, with Sponsored and the menu.
     - Every ad, also the first in the list, one between results, and one with buttons or product
       pictures, has the title font and the distances of the other results. Nothing else in it changes
       size. The advertiser's picture is 12 px under the description.
   - History has YouTube's own width and place, and larger rows with more room:
     - The channel picture is 40 px and not cut, in the middle of a title of one line and the channel row,
       and at the same height beside a longer title. Texts and line start 12 px after it, also in a row
       without a picture. A pair of pictures is as YouTube draws it.
     - The channel row is 14 px text, 9 px under the title's box. The line is 23 px under the row's box, and
       the next title's box 59 px under the line, or 64 px clear to its capitals. Without a line it is as
       far from the last text.
     - Pictures of items further down load on scrolling.
   - No box or gap is left; titles move up (grids) or to the left edge (lists), and open the video.
   - Grid row spacing looks intended. Length labels are gone. Hovering reopens nothing.
   - The video itself still shows. Switching off restores everything.
   - On Shorts tiles, no badge such as "New" overlaps the title.
   Signed in, with partly watched videos:
   - A thin line, 3 px high, is 5 px under the last row of channel, views and date (in search and History,
     where it is said above), with the same share watched as the bar shown when the switch is off. Rows of
     one, two and three text lines all work.
   - It starts at the title's left. It ends 20 px short of the card in grids, before the dots in search and
     History, and at the item's edge in related rows, however short the text. Nothing is left above the
     title.
   - Zoomed in, the grey track and red part line up, with no grey showing underneath. Both ends are rounded.
   - Videos not watched have no line and no extra space. Titles stay level with neighbouring cards
     without a line.
   - The channel picture, or stack of pictures, is centred on the text block, which includes the line. On
     a hovered grid card, the channel picture's middle, the middle from the top of the title's capitals
     to the line's bottom, and the card's middle agree, with one-line and two-line titles.
   - Hovering the menu button leaves the whole line visible, and the menu dots still click.
   - On `/feed/history`, hover a watched item and leave: the line stays put and the text does not
     move. The line should not change colour or length.
   - Hover an unwatched item, and browse from history to another page: no stray lines.
   - Playlist pages and the playlist beside a video have the line above the title (older markup). So does
     every page in a Firefox without CSS anchor positioning.
   - Playlists and mixes themselves are deliberately given no line.
7. Copy the transcript by button and by `Alt+Shift+T`, with and without timestamps. Check the first and
   last lines of a long video. The button shows a turning ring, then a check mark for 2 seconds. By
   button there is no message; by shortcut there is, as well as the states on the button. With reduced
   motion the ring stands still.
8. Copy on one video, click to another, copy again: the text is the second video's.
9. A video with no transcript says so, and the button returns to rest.
10. Change the shortcut from the popup's last row and use the new one. The popup then shows it.

Reloading or updating: with a YouTube tab open, hide thumbnails and
reload the extension. There is one gap and one line, no doubled transcript button, the button works,
and thumbnails do not flash. The tab needs no reload. After an update from a copy that had a choice of
places for the line, it is where step 6 says, whatever was chosen.

## Tab Out and Back

1. With several tabs, press `Cmd+Shift+Space` (`Ctrl+Shift+Space` off the Mac) on a middle one while it
   plays video: new window, no interruption. Press again: same window, same position.
2. Scroll a page and fill in a form, then do the round trip: both survive.
3. Close the original window before returning: the tab joins the most recently used other window.
4. With one window holding one tab, the shortcut does nothing.
5. Round trip a pinned tab: it stays pinned and returns to its place.
6. Use the tab's right-click entry on a tab that is not active.
7. Allow in private windows: a private tab moves only between private windows.
8. Wait a few minutes after moving a tab out (so the background page unloads), then move it back.
9. Several tabs, from a window with more than those, some of them pinned:
   - Select a few that are not side by side and press the shortcut: one new window has them all, in order,
     pinned ones pinned, the same tab active, and all still selected. Press again without a click: each is
     back in its place and they are selected there.
   - Press the shortcut twice quickly: everything is as it was.
   - After moving three out, select and return only the last one, then the other two: the order is right.
   - Right-click a selected tab, then one that is not selected: all of them, then only that one.
   - Select every tab of a window: they join the other window at its end. With no other, nothing happens.
   - Unloaded tabs in the group: see which ones Firefox loads on the way.
10. Tab groups, with a name and a colour of your own:
   - Select a whole group and press twice: a group in the new window, and in its old place again. The same
     with two groups at once, and with the only tab of a group.
   - Move three grouped tabs out and return them one at a time, the last one first: the first makes the
     group again, the others join it in the right order. The group list has no extra saved group after it.
   - Move one tab out of the middle of a group and back: the rest stay grouped, and it is in its old place.
   - Move the tabs just before and just after a group out and back: they are not in the group.
   - Rename or recolour the group while it is out: that is kept. Ungroup it while it is out, or ungroup the
     rest of it in the first window: it is not made again.
   - Return a tab to a group that was collapsed meanwhile: the group opens. All tabs stay selected.
11. Restart Firefox with a signed build: the tab menu entry is still there.
