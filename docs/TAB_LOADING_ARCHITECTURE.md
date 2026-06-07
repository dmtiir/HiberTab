# Tab loading architecture

## Goal

Controlled lazy loading must load discarded tabs without blocking normal extension work and without creating a sudden browser/network/memory spike.

## Non-goals

- Do not use one unbounded `Promise.all` for every candidate tab in a large window.
- Do not add URL/domain/HTTP-response analysis for loading speed control.
- Do not queue multiple long-running lazy-load tasks.
- Do not add a permanent manual-load enable/disable UI toggle.
- Do not make auto-discard depend on manual lazy-load commands.
- Do not change popup/settings layout as part of the runtime scheduler work.

## Browser-level disable only

HiberTab does not keep an internal global enable/disable switch. Full extension disable belongs to the browser add-ons manager. The extension should not have a second hidden operational state that says the browser add-on is enabled while HiberTab is disabled internally.

## Focused-window rule

A lazy-load task can start only from the currently focused normal browser window.

- “Current window” means the focused normal browser window at command start.
- Unfocused windows must not be selected as new lazy-load targets.
- Manual load commands target the focused window at command start and keep that target if focus later changes.
- Automatic focused-window load waits for the focus debounce and starts only if the target window is still focused at start time.
- After a load task has started, manual and automatic paths use the same dispatch engine and are not canceled merely because focus changes.
- A reload already passed to the browser is not guaranteed to be aborted by the extension.

This rule also defines automatic mode: auto-load listens to focused-window changes, debounces them, then starts the same window-load engine only for the window that remains focused.

Focused-window state is not derived from `browser.windows.getLastFocused()`. That API can return the last focused browser window even when no normal browser window is currently focused. Runtime focus state is tracked from `windows.onFocusChanged`, `WINDOW_ID_NONE` clears it, and startup/installation use a cold `windows.getAll()` scan for a normal window with `focused === true`. Auto-load scheduling is allowed only when this focused-state model contains a normal focused window.

## Runtime model

Normal extension operations use `HiberTab.operationQueue` and must stay short. Manual tab loading uses `LazyLoadScheduler` instead. The scheduler is not a generic promise queue: it must never accumulate a long-running backlog.

Only one global lazy-load task may exist at a time. If a load command arrives while another lazy-load task is running or pending, the command returns a busy result immediately and does not enqueue another operation.

Cancel remains outside the operation queue. User cancel is available only for slow-profile lazy-load tasks, where there is a meaningful remaining queue to stop. Internal cancellation for window removal, disabled settings, and manual takeover may still cancel any active task.

## Task model

`HiberTab.activeLazyLoadTask` is the single source of truth for active loading:

```js
{
  taskId,
  windowId,
  source,
  cancelOnFocusLost,
  requireFocusedAtStart,
  speedProfile,
  canceled,
  cancelReason,
  startedAt
}
```

Current sources:

- `manual`
- `auto-focused-window`

`requireFocusedAtStart` is used by automatic focused-window loading after the debounce alarm. It verifies focus at the moment the lazy-load task starts, without making the whole task cancel on later focus changes.

Window helpers such as `isLazyLoadActiveInWindow(windowId)` must read from this global task, not from a per-window map.

## Manual commands

Manual loading is controlled by explicit commands, not by a permanent enable/disable setting:

- load tabs in focused/current window;
- stop slow-profile loading tabs;
- unload audible tabs in focused/current window;
- mute audible tabs in focused/current window;
- unmute muted tabs in focused/current window.

The user-facing speed profile chooses fast or slow dispatch for both manual and automatic focused-window loading. Cancel is intentionally available only for the slow profile, because fast mode hands reload starts to Firefox very quickly and usually has no meaningful remaining queue to stop. Loading and audio control are separate: loading commands must not change tab mute state.

## Pacing

The extension has two user-facing loading speed profiles. Both profiles use the same manual/automatic entry points. Manual starts immediately; automatic waits for the focus debounce and requires the target window to still be focused at start time. After a task starts, focus changes do not create a separate slower automatic path.

The extension does not read page content, URLs, domains, HTTP responses, or network requests. Speed is controlled only by how quickly reload commands are handed to Firefox through `browser.tabs.reload(tabId)`. Firefox remains responsible for actual page loading, network scheduling, connection limits, and tab spinner behavior.

Fast profile:

- dispatches tab reload start commands in bounded epochs;
- intentionally avoids using `tab.status === "loading"` as the main throttle, because one slow page can stay `loading` for a long time and block unrelated tabs;
- yields briefly between epochs so the extension event loop and browser UI remain responsive;
- disables the user-facing cancel command because reload starts are handed to Firefox very quickly.

Slow profile:

- uses `tab.status === "loading"` only as a coarse window-level capacity signal;
- keeps a maximum number of loading tabs in the target window;
- waits for loading-capacity signals from `tabs.onUpdated` and falls back to polling/reconcile;
- keeps stale-loading guards so a missing or delayed browser event does not block the queue forever;
- allows the user-facing cancel command because future reload starts may still be pending.

Key parameters live in `background/tab-load-pacing.js`:

- `fastDispatchEpochSize` is the normal fast-profile epoch size;
- `fastLargeDispatchEpochSize` is used for very large fast-profile queues;
- `fastLargeQueueThreshold` selects the large epoch size;
- `fastDispatchEpochYieldMs` yields briefly between fast epochs;
- `slowMaxLoadingTabsInWindow` is the slow-profile window loading cap;
- `slowCapacityPollMs` is the slow-profile fallback wait interval;
- `slowCapacityForceReconcileMs` forces periodic metadata reconcile while waiting;
- `slowLoadingReservationMaxAgeMs` guards stale loading reservations;
- `slowLoadingReservationStatusLagGraceMs` protects fresh reload reservations while Firefox has not yet updated `tab.status`;
- `cancelPollMs` controls cancel-aware delay polling.

Current fast defaults are normal epoch `32`, large epoch `48`, large threshold `80`, and epoch yield `25ms`. Current slow default is max `10` loading tabs in the target window.

## Command availability

Popup and context menu availability must follow the same rules. Full extension enable/disable is handled by the browser add-ons manager, so there is no internal global disabled state in popup or context menu.

Load commands are enabled only when:

- the target window is the focused normal browser window;
- no global lazy-load task is active;
- the focused window has unloaded inactive tabs.

Cancel is enabled only when the active task belongs to the focused target window and uses the slow loading profile. Audio commands are enabled independently: mute is enabled when the focused target window has audible unmuted tabs, and unmute is enabled when the focused target window has muted tabs.


## Minimized-window unloading

Minimized-window unloading must not depend only on the periodic alarm. The browser API exposes window state values such as `minimized`, but there is no dedicated WebExtensions minimized-state event in the current event model. Therefore the extension uses an event-assisted scan:

- schedule a short delayed scan after window focus changes;
- schedule a scan after window bounds changes when the browser exposes `windows.onBoundsChanged`;
- schedule a scan on startup/install and when the minimized-window setting is enabled;
- keep the periodic alarm as a fallback.

The minimized-window path intentionally ignores `skipActiveWindowTabs`: a minimized window is not treated as the protected active work window for this feature. The browser still may keep the selected active tab of each minimized window loaded, because active tabs are not discardable through the tabs discard API.

## Auto focused-window loading

Setting:

```js
autoLoadFocusedWindowTabsEnabled: false
```

When enabled, focused-window auto loading runs through the same `LazyLoadScheduler` and selected speed profile as manual loading. It does not create a second reload loop.

Runtime rules:

- starts from focused-window events, startup, and setting enable;
- uses an alarm-backed debounce before starting, not a raw in-memory timer;
- loads only the window that remains focused when the debounce alarm fires;
- after start, uses the same selected speed profile as manual loading;
- never starts from an unfocused window;
- focus changes after start do not switch to a different window or a slower path;
- manual commands have priority over auto tasks and may cancel an active auto task.

## Audible-tab unloading

`Unload audible tabs in this window` is an explicit manual discard command for currently audible inactive tabs in the focused window. It uses the same hard manual discard boundary as other forceful manual unload commands: it does not unload active, already discarded, private-disallowed, manually protected, or browser-rejected tabs, but it intentionally ignores the configured audible-tab protection because the user requested audible-tab unloading directly.

## Audio commands

Sound control is intentionally separated from lazy loading.

- `Mute audible tabs in this window` checks the focused window and mutes only tabs where the browser reports `audible === true` and the tab is not already muted.
- `Unmute muted tabs in this window` unmutes all muted tabs in the focused window.
- Because this is an explicit manual command, user-muted tabs in the focused window may also be unmuted.
- The extension tracks its own mute ownership in session state and prunes that state when tabs are closed or when muted state changes outside the extension.

## Smoke checklist

- Start loading 30-50 unloaded tabs and verify popup/settings still respond.
- Repeated load clicks must not create a backlog.
- Loading another window while a task is active must return busy.
- Cancel during epoch-yield delay must stop before the next epoch.
- Manual and automatic load must use the same dispatch engine after start.
- Switching focus away during auto debounce must prevent auto loading from starting.
- Switching focus away during manual loading must not cancel the explicit manual queue.
- Context menu must not start loading an unfocused window.
- Closing/moving/activating a candidate tab must not crash the task.
- Loading commands must not mute tabs before reload; automatic focused-window loading must not change tab mute state.
- Unload audible tabs must affect only currently audible inactive tabs in the focused window.
- Mute audible tabs must affect only currently audible tabs, not every tab in the window.
- Unmute affects all muted tabs in the focused window.
- Auto focused-window loading must start only when the setting is enabled and must not start a second task while manual loading is active.
- Manual load must be able to take priority over an active auto-focused-window task.
- Fast loading 80+ unloaded tabs should dispatch in large epochs and should not wait for existing pages to leave `loading`.
- Fast loading should keep the cancel command disabled.
- Slow loading should respect the loading cap and should allow cancel to stop future reload starts.
- Cancel cannot undo reloads already handed to Firefox.


## Keyboard shortcuts

HiberTab uses the browser native extension shortcut system through `manifest.json` commands, `browser.commands.onCommand`, and `browser.commands.update`. The options page Hotkeys tab lists supported commands, shows current shortcuts, and can set or clear shortcuts directly through the browser commands API. 

Hotkey command execution reuses the same runtime command paths as popup and context-menu commands. Manual lazy-load hotkeys go through `LazyLoadScheduler`; cancel remains immediate.


Hotkeys page groups shortcuts into Commands and Settings. Settings hotkeys are limited to toggle-only settings that do not require a number field or drop-down value. The private-tabs setting shortcut is hidden in the options UI and ignored at runtime when private-window access is not allowed.
