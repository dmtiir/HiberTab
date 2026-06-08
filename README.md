# HiberTab

Advanced tab hibernation for Firefox with a privacy-first design.

It helps keep browser memory usage under control by unloading inactive tabs from memory. Unloaded tabs stay visible on the tab bar and load again when you return to them.


## Why HiberTab

If you often keep many windows and tabs open, HiberTab helps reduce unnecessary memory use by controlling which tabs stay loaded and which tabs can be safely hibernated. It is designed for people who want more flexible tab memory control without giving the extension access to website content.

HiberTab can help you:

- unload old inactive tabs after a configurable time;
- limit how many tabs stay loaded in memory;
- unload tabs from minimized windows;
- automatically reload tabs in the focused window;
- protect important tabs from being unloaded;
- protect audible tabs or a configured number of recent tabs;
- manually unload or reload tabs when needed;
- load tabs in fast or slow mode;
- use separate mute/unmute commands for noisy audible tabs;
- use hotkeys for faster tab control.

You can use one strategy or combine several:

1. **Time-based hibernation**  
   Old inactive tabs can be unloaded after they have not been visited for a configured amount of time.

2. **Loaded tab limit**  
   You can set how many tabs are allowed to stay loaded. When the limit is exceeded, older eligible tabs can be hibernated.

3. **Window-based hibernation**  
   Tabs in minimized windows can be unloaded, while tabs in the focused window can be automatically loaded again.

You can also protect tabs from hibernation, including audible tabs, pinned tabs, manually protected tabs, or a configured number of recently used tabs.

## Interface overview

The toolbar popup is the main quick-control surface. It has two tabs:

- **Commands** — manual unload commands, focused-window tab loading, slow-profile loading cancel, audio mute/unmute commands, and tab/window unload-protection controls.
- **Settings** — quick access to the main automatic unloading rules, unload-protection toggles, focused-window auto-load, tab loading speed, tab check frequency, and the full settings page.

The full settings page contains separate tabs for:

- **Settings** — automatic unloading, loaded-tab limit, focused-window loading, tab check frequency, protection options, and interface preferences;
- **Hotkeys** — browser-native extension shortcuts for commands and supported toggle settings;
- **Startup loading** — Firefox startup/session-restore loading notes and related browser preferences;
- **Unloaded tab view** — optional `userChrome.css` instructions for marking unloaded tabs in the native tab strip;
- **Information** — general extension information.

The tab context menu provides quick manual unload commands, tab and window protection controls, focused-window tab loading commands, selected settings shortcuts, and direct access to the extension settings. If you prefer a cleaner browser tab menu, you can disable the HiberTab context-menu entry with **Show in the tab context menu** in the full settings page. Disabling it does not remove the toolbar popup, full settings page, hotkeys, or automatic rules.

## Screenshots

### Popup commands

![HiberTab popup commands](docs/screenshots/popup-commands.png)

### Popup settings

![HiberTab popup settings](docs/screenshots/popup-settings.png)

### Full settings

![HiberTab full settings](docs/screenshots/settings.png)

### Tab context menu

![HiberTab tab context menu](docs/screenshots/context-menu.png)


## Compatibility

HiberTab is built as a Manifest V3 WebExtension.

It requires Firefox 115 or newer, or a compatible Gecko-based browser based on Firefox 115 or newer.

Older Firefox versions that only support Manifest V2 are not supported.

## Privacy

HiberTab is designed to work without access to website content.

HiberTab does not collect, transmit, or sell user data.

It does not request host permissions and does not use content scripts.

The extension does not access:

- browser history;
- page URLs;
- tab titles;
- site icons;
- page content;
- website data.

It stores only extension settings, temporary technical tab identifiers, and timestamps needed to manage unloading and tab protection.

## Permissions

The extension uses only these browser permissions:

```json
[
  "alarms",
  "menus",
  "storage"
]
```

Why they are needed:

- `alarms` — to run periodic tab checks and alarm-backed focused-window auto-load debounce;
- `menus` — to add tab context-menu commands;
- `storage` — to save settings and temporary session state.

## Features

- Automatically unload inactive tabs after a selected time.
- Limit how many tabs stay loaded in memory.
- Protect pinned tabs, audible tabs, private tabs, active-window tabs, recently used tabs, and manually protected tabs.
- Unload inactive tabs in minimized windows shortly after minimize/focus changes.
- Unload inactive tabs when the browser has not been focused for a selected time.
- Load all unloaded tabs in the focused window without intentionally activating tabs.
- Choose fast or slow tab loading for both manual and automatic focused-window loading.
- Cancel slow-profile focused-window tab loading before remaining tabs are started.
- Mute only tabs that are currently audible in the focused window.
- Unmute tabs in the focused window that currently have sound muted.
- Automatically load unloaded tabs in the focused window when the setting is enabled.
- Unload inactive tabs manually from the popup or tab context menu.
- Unload inactive tabs in the current window.
- Unload inactive unprotected tabs in the current window.
- Unload audible tabs in the current window.
- Unload inactive tabs in other windows.
- Unload inactive unprotected tabs in other windows.
- Toggle “Do not unload tabs in this window” for manageable tabs in the current window.
- Clear tab unload protection when needed.
- Show or hide the HiberTab entry in the browser tab context menu.
- Configure tab check frequency.
- Localized interface with 28 supported languages.
- No content scripts and no all-sites access.

## Focused-window tab loading

Focused-window tab loading starts only from the currently focused normal browser window. Manual loading keeps using that originally selected window even if focus changes, so an explicit user command is not interrupted by switching apps or windows. Automatic focused-window loading differs only before start: it waits briefly after focus changes and starts only if that window is still focused when the debounce finishes. After loading has started, manual and automatic paths use the same reload-dispatch engine.

Manual focused-window loading is available from the popup and tab context menu. Automatic focused-window loading can be enabled in settings. The popup also provides a tab loading speed profile used by both manual and automatic focused-window loading. Fast mode quickly hands reload commands to Firefox in short dispatch epochs, then Firefox decides how to schedule actual network/page loading internally. Slow mode uses a controlled loading-slot queue and is the cancelable fallback for weaker machines, weak networks, or sites that react poorly to burst reloads. Loading commands do not change tab mute state. Sound control is separated into explicit audio commands that mute currently audible tabs and unmute muted tabs in the focused window.

## How automatic unloading works

Time-based automatic unloading unloads tabs that have been inactive longer than the selected time.

Minimized-window unloading is event-assisted: the extension schedules a short delayed minimized-window scan after focus/window changes and when the setting is enabled, instead of relying only on the periodic check. This unloads inactive tabs in minimized windows sooner, while still respecting pinned, audible, private, protected, browser-rejected, and recently used protection rules.

The loaded-tabs limit counts currently loaded tabs. If the number of loaded tabs exceeds the selected limit, the extension unloads older inactive tabs first.

Active tabs, protected tabs, tabs in the active window when active-window protection is enabled, and recently used tabs kept loaded are counted toward the limit, but they are not unloaded.

Protection rules have priority over the loaded tabs limit. If protected loaded tabs exceed the selected limit, the real number of loaded tabs can remain higher than the configured limit.

Settings are saved immediately, but changing a setting does not run an immediate one-off unload pass. Automatic rules are applied by the scheduled tab check. If you want to free memory immediately, use one of the explicit manual unload commands.

## Window and browser-focus unloading

HiberTab can unload inactive tabs based on window/browser state, not only by tab age.

- **Minimized-window unloading** unloads inactive tabs in minimized normal browser windows after a short delayed scan. This is useful when you keep separate work windows open but do not need their tabs loaded while the window is hidden/minimized.
- **Browser-inactive unloading** unloads inactive tabs after Firefox has not been focused for the configured time. This is useful when you switch to another app and want old inactive browser tabs to free memory later.
- **Focused-window loading** can automatically load unloaded tabs in the focused window after a short debounce. Manual loading starts immediately; automatic loading waits briefly to avoid starting when the window only received focus accidentally.

These rules still respect protection settings. HiberTab cannot unload the active tab of any window, and browser-rejected tabs are remembered so the extension does not repeatedly try to unload them.

## Tab protection rules

HiberTab has several protection layers. Protection-aware automatic unloading and protection-aware manual commands skip tabs when any enabled protection rule applies.

Supported protection types:

- **Active tab protection** — the browser does not allow extensions to unload the active tab of a window.
- **Manual tab protection** — mark a specific tab as “Do not unload this tab” from the popup, context menu, or hotkey. This protection lasts for the current browser session.
- **Window tab protection** — mark manageable tabs in the focused/current window as protected, or allow unloading them again.
- **Pinned tab protection** — skip pinned tabs when “Do not unload pinned tabs” is enabled.
- **Audible tab protection** — skip tabs currently reported as audible when “Do not unload tabs with audio” is enabled.
- **Private tab protection** — skip private tabs unless private-tab unloading is explicitly allowed and the browser allows the extension to run in private windows.
- **Active-window protection** — skip tabs in the active/focused window when “Do not unload tabs in the active window” is enabled.
- **Recently used tab protection** — keep a configured number of recently selected loaded tabs from being unloaded.
- **Browser/extension protection** — skip tabs that Firefox or another extension marks as not auto-discardable in automatic and protection-aware modes.
- **Browser-rejected tab memory** — if Firefox refuses to unload a tab, HiberTab remembers that technical rejection and avoids retrying it repeatedly.

Forceful manual commands are intentionally different from protection-aware commands. They may unload pinned, audible, or browser/extension-protected tabs if Firefox allows it, but they still cannot unload active tabs, already unloaded tabs, private tabs when private unloading is disabled, manually protected tabs, or tabs that Firefox has already refused to unload.

## Audio and mute commands

Audio control is separate from tab loading. HiberTab does not inspect page media players, iframes, or site content, and loading commands do not change tab mute state.

The popup, context menu, and hotkeys provide explicit audio commands:

- **Unload audible tabs in this window** — unloads inactive audible tabs in the focused window if Firefox allows it. This is a direct user action and is separate from the “Do not unload tabs with audio” protection setting.
- **Mute audible tabs in this window** — mutes only tabs that Firefox currently reports as audible.
- **Unmute muted tabs in this window** — unmutes muted tabs in the focused window. Because this is explicit, it may also unmute tabs that the user muted manually.

## Manual actions

The extension provides manual actions in the popup and tab context menu:

- unload all inactive tabs;
- unload all inactive unprotected tabs;
- unload inactive tabs in the current window;
- unload inactive unprotected tabs in the current window;
- unload audible tabs in the current window;
- unload inactive tabs in other windows;
- unload inactive unprotected tabs in other windows;
- load all unloaded tabs in the focused window;
- cancel slow-profile tab loading in the focused window;
- mute audible tabs in the focused window;
- unmute tabs in the focused window that currently have sound muted;
- enable unload protection for this tab;
- allow unloading this tab;
- enable unload protection for manageable tabs in the current window;
- allow unloading manageable tabs in the current window;
- clear unload protection from all tabs.

The forceful manual commands can unload pinned or audible tabs if the browser allows it. The explicit audible-tabs command targets currently audible inactive tabs in the focused window and ignores the “Do not unload tabs with audio” setting because it is a direct user action. Protection-aware manual unloading respects the configured protection rules. The global and other-windows protection-aware commands respect active-window protection; the explicit current-window protection-aware command is scoped to the current window and can unload unprotected inactive tabs there.

The tab and current-window protection controls apply or remove manual unload protection without requiring access to tab URLs, tab titles, or page content. In the popup and tab context menu, these controls are shown as checkboxes. The tab context menu updates only those protection checkboxes when the native menu opens, so the root menu icon and menu structure are not redrawn.

## Hotkeys

HiberTab supports browser-native extension shortcuts for faster tab control. Open the **Hotkeys** tab in the full settings page to see supported commands, set shortcuts, change shortcuts, or clear shortcuts.

Hotkeys are grouped into:

- **Commands** — manual unload/load, tab protection, window protection, and audio commands;
- **Settings** — shortcut-friendly toggle settings that do not require a number field or drop-down value.

The private-tabs shortcut is shown only when the browser allows the extension to run in private windows.

## Private windows

If the browser allows the extension to run in private windows, the private-tabs protection setting is shown.

If private-window access is not allowed, the extension cannot see or manage private tabs and hides that setting from the interface.


## Browser startup loading

Firefox session restore happens before HiberTab can manage restored tabs. HiberTab cannot prevent startup-restored tabs from loading before the extension starts.

For startup lazy restore behavior, use Firefox browser settings or `about:config` preferences such as:

- `browser.sessionstore.restore_on_demand`
- `browser.sessionstore.restore_pinned_tabs_on_demand`

After Firefox has started, HiberTab applies its own unloading rules, focused-window loading behavior, protection rules, and manual commands. The **Startup loading** tab in the full settings page explains these browser-side startup options.

## Limitations

- The extension cannot unload the active tab in a window.
- Some tabs may refuse to unload if the browser considers unloading unsafe, for example because of `beforeunload`, unsaved data, or special page behavior.
- The extension does not show protected-tab lists with URLs or titles because it does not read URLs or tab titles.
- The extension does not limit memory in megabytes. It uses understandable rules: time in memory and loaded-tab count.
- Startup session-restore loading is controlled by the browser, not by this extension. See **Browser startup loading** for the related Firefox settings.
- HiberTab does not draw custom markers on native Firefox tabs. Firefox does not provide a low-permission WebExtension API for per-tab visual markers in the native tab strip.


### Optional native tab-strip marker with userChrome.css

HiberTab intentionally does not modify the native Firefox tab strip.

Adding a marker from the extension itself would require changing page titles/favicons or injecting scripts into pages. That would conflict with the extension's low-permission privacy model.

Advanced Firefox/LibreWolf users can add a visual marker with `userChrome.css`. This is a browser UI customization, not a HiberTab setting. It requires enabling Firefox userChrome customization and may need adjustment after browser UI changes.

Example: dim unloaded-tab text, make the favicon grayscale, and show a small moon marker to the right of the favicon:

```css
/* HiberTab / Unloaded tab appearance
   Put this file here:
   <Firefox profile>/chrome/userChrome.css

   Every block below is optional.
   Do not enable two different favicon blocks at the same time.
*/

/* 1. Unloaded tab text: dimmer + italic */
.tabbrowser-tab[pending] {
  --hibertab-unloaded-tab-color: color-mix(in srgb, currentColor 55%, transparent);
  --hibertab-unloaded-moon-color: color-mix(in srgb, currentColor 52%, black);
}

.tabbrowser-tab[pending] .tab-label-container {
  color: var(--hibertab-unloaded-tab-color) !important;
  font-style: italic !important;
}

.tabbrowser-tab[pending] .tab-label {
  color: currentColor !important;
  font-style: inherit !important;
}

/* 2. Favicon only: black-and-white + dim
   Default lightweight variant.
*/
.tabbrowser-tab[pending] .tab-icon-image,
.tab-icon-image[pending] {
  filter: grayscale(1) !important;
  opacity: 0.58 !important;
}

/* 3. Optional moon mark to the right of the favicon */
.tabbrowser-tab[pending] .tab-icon-stack {
  position: relative !important;
  overflow: visible !important;
  margin-inline-end: 10px !important;
}

.tabbrowser-tab[pending] .tab-icon-stack::after {
  content: "☾";
  position: absolute !important;
  top: -6px;
  inset-inline-start: 16px;
  z-index: 2;
  pointer-events: none;
  font-size: 10px;
  line-height: 1;
  font-style: normal;
  color: var(--hibertab-unloaded-moon-color);
}

/* 4. Optional stronger favicon variant: black-and-white + full invert.
   Use this instead of block 2, not together with block 2.
*/
/*
.tabbrowser-tab[pending] .tab-icon-image,
.tab-icon-image[pending] {
  filter: grayscale(1) invert(1) contrast(0.95) !important;
  opacity: 0.68 !important;
}
*/
```

If you already use a custom Firefox UI theme or an existing `userChrome.css`, do not replace your existing file. Add the CSS block above to the end of your existing `userChrome.css`, or import a separate file from there.

### Active tab limitation

The browser does not allow the extension to unload the active tab of any window. This also applies to minimized or unfocused windows: inactive tabs in those windows can be unloaded, but each window's active tab may remain loaded.


### Loading unloaded tabs

`Load all tabs in this window` tries to reload unloaded tabs in the currently focused normal browser window. The popup speed profile controls both this manual command and automatic focused-window loading. In fast mode, reload commands are dispatched in short epochs instead of waiting for browser `loading` slots. This is intentionally closer to Firefox's own multi-tab reload behavior: the extension hands reload starts to Firefox quickly, and Firefox/browser networking decides how to schedule actual page and network work internally. In slow mode, the extension uses a controlled loading-slot queue and starts more tabs only as the current window has fewer loading tabs. The extension does not inspect page content, URLs, domains, HTTP responses, or network requests. It does not intentionally activate tabs and does not change tab mute state. Because this is an explicit manual command, switching focus away does not cancel the remaining dispatch queue. The extension tracks actual focused-window state from browser focus events and does not treat the last focused browser window as focused after all normal browser windows lose focus.

`Cancel tab loading in this window` is available in slow mode, where the extension keeps a controlled queue and can still stop future reload starts. In fast mode reload starts are handed to Firefox very quickly, so the cancel command is disabled because there is usually no meaningful remaining queue to stop. Cancel cannot undo a tab reload that has already started.

Audio commands are described in **Audio and mute commands**.

## Localization

The interface currently supports 28 locales:

```text
en, es, zh_CN, pt_BR, fr, de, ja, ru, ko, tr,
pl, nl, uk, ar, hi, id, vi, cs, sv, ro,
th, hu, el, fi, nb, da, he, ca
```

Arabic and Hebrew use right-to-left layout direction.

## Feedback, bugs, and localization

Feedback, suggestions, and bug reports are welcome.

Localization fixes are especially helpful. The current translations were prepared with AI assistance, so native-speaker corrections and clearer wording suggestions are very welcome.

Please use GitHub issues or pull requests if you find a bug, notice confusing text, or want to improve a translation.

## License

MIT License.

Copyright (c) 2026 dmtiir

