# firefox-extensions

Two small extensions for Firefox on the desktop, version 140 or later:

- **YouTube Tranquil** hides the parts of YouTube you do not want, plays videos with their original audio, and
  copies transcripts.
- **Tab Out and Back** moves the selected tabs to a window of their own and back again with one shortcut.

Neither collects data or makes network requests of its own. Both are plain JavaScript without a build
step, so the files here are the files that run.

## Install

From Mozilla's store: links to follow.

To try them from this repository instead:

1. Download it, and open `about:debugging#/runtime/this-firefox` in Firefox.
2. Choose **Load Temporary Add-on…** and pick `youtube-tranquil/manifest.json`.
3. Repeat with `tab-out-and-back/manifest.json`.

Firefox removes temporary add-ons when it closes. Reload any YouTube tab that was already open.

## YouTube Tranquil (`youtube-tranquil/`)

YouTube Tranquil is not made by YouTube or Google, and is not connected with them.

The toolbar button opens a popup with one switch per feature. Changes apply without reloading.

| Switch | What it does | Default |
| --- | --- | --- |
| Original audio | Plays the track YouTube marks as original instead of a dub. It acts once per video, so a track you then pick by hand stays. If no track is marked, nothing changes. | on |
| Hide: Thumbnails | Removes the whole thumbnail box, so titles move up or to the left. A watched video keeps a thin line under its channel, views and date, showing how much was seen; in search it is under the description, and in playlists above the title. Search results become one column of text, with channel pictures and descriptions kept. History shows channel pictures too. | off |
| Hide: Search chapters | Removes the bar under a search result that lists the video's chapters or has a summary. | on |
| Hide: Home feed | Removes the videos on the home page. | off |
| Hide: Related videos | Removes the suggestions beside a video. | off |
| Hide: End screen | Removes the suggestions drawn over the end of a video. Autoplay is not changed. | off |
| Hide: Shorts | Removes Shorts shelves, sidebar entry, search results and channel tab. | off |
| Hide: Comments | Removes comments. | off |
| Copy button | Adds a button under the video that copies the transcript. Shortcut: `Alt+Shift+T`. | on |
| Button text | Shows the word **Transcript** beside the button's symbol. Available while the copy button is on. | off |
| Include timestamps | Starts each copied line with its time. Available while the copy button is on. | off |

Copying opens YouTube's own transcript panel, reads it and closes it again. The button shows a turning
ring while it works and a check mark for two seconds when the text is copied.

**Change shortcut…** in the popup shows the current shortcut and opens Firefox's page for changing it.

YouTube changes its page often. Every selector and player call is in `youtube-tranquil/site.js`. When one
stops matching, that feature stops working and the others carry on; look for a `YouTube Tranquil:`
line in the web console.

Permissions: `storage` (remembers your switches), `clipboardWrite` (copies the transcript), and access to
`www.youtube.com` (changes its pages).

## Tab Out and Back (`tab-out-and-back/`)

`Cmd+Shift+Space` on a Mac, `Ctrl+Shift+Space` elsewhere, or right-click a tab and choose **Move to New Window or Back**.

- A tab among others moves to a new window.
- Pressed again, it returns to the window and position it came from. If that window is gone, it
  joins the most recently used other window. If there is none, nothing happens.
- A tab alone in its window that was not moved out by this extension (for example after a browser
  restart) also joins the most recently used other window.
- With several tabs selected (`Cmd`- or `Ctrl`-click, or `Shift`-click for a range) all of them move
  together, in their order, and stay selected. Pressed again, each returns to its own place. With only
  one of them selected, only that one returns.
- The active tab, or the one that was right-clicked, decides for all whether they go out or back. A
  right-click on a tab that is not selected is for that tab alone.
- With every tab of a window selected, they join the most recently used other window, unless they were
  moved out by this extension.
- Tab groups are kept. When all tabs of a group move, they are a group in the new window too, with its
  name and colour. When only some do, they move without it. Either way they return to their group, which
  is made again if it is gone, unless you ungrouped it meanwhile.

Tabs are moved, not reopened, so playback, scroll position and form contents are kept. To use it in
private windows, allow that in the add-on's settings; private tabs only ever move between private windows.

Permissions: `menus` (the tab menu entry), `storage` (remembering where tabs came from),
`tabGroups` (keeping the name and colour of groups).

## Shortcuts

Change either one at `about:addons` → gear icon → **Manage Extension Shortcuts**.

## Tests

```sh
node --test
```

This needs only Node.js. The tests cover the logic and the transcript button. `test/look.html` shows
every state of the popup, the button and the icons on one page; how to open it is written at its top.
The steps for checking in Firefox are in `TESTING.md`.

## Release

1. Raise `version` in the extension's `manifest.json`.
2. Zip the contents of its folder, with `manifest.json` at the top of the zip:

   ```sh
   (cd youtube-tranquil && zip -r ../youtube-tranquil.zip . -x '.*')
   (cd tab-out-and-back && zip -r ../tab-out-and-back.zip . -x '.*')
   ```

3. Upload it at <https://addons.mozilla.org/developers/>.

The add-on ids stay as they are: Firefox knows an extension, and its stored settings, by its id.

## Contributing

Issues are welcome. Pull requests are not accepted.

## License

[MIT No Attribution](LICENSE): use it as you like, no credit needed.
