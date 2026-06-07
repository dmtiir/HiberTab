"use strict";

const HOTKEY_COMMAND_GROUPS = Object.freeze([
  Object.freeze({
    labelKey: "hotkeysCommandsGroup",
    fallbackLabel: "Commands",
    commands: Object.freeze([
      "discard-all-inactive",
      "discard-all-unprotected-inactive",
      "discard-inactive-in-window",
      "discard-unprotected-inactive-in-window",
      "discard-audible-tabs-in-window",
      "discard-other-windows",
      "discard-unprotected-other-windows",
      "load-all-tabs-in-window",
      "cancel-tab-loading-in-window",
      "mute-audible-tabs-in-window",
      "unmute-muted-tabs-in-window",
      "toggle-current-tab-protection",
      "toggle-window-tabs-protection",
      "clear-all-tab-protections",
      "open-options"
    ])
  }),
  Object.freeze({
    labelKey: "hotkeysSettingsGroup",
    fallbackLabel: "Settings",
    commands: Object.freeze([
      "toggle-unload-minimized-window-inactive-tabs",
      "toggle-auto-load-focused-window-tabs",
      "toggle-skip-pinned-tabs",
      "toggle-skip-audible-tabs",
      "toggle-skip-active-window-tabs",
      "toggle-skip-private-tabs",
      "toggle-show-in-context-menu"
    ])
  })
]);

const HOTKEY_COMMAND_LABEL_KEYS = Object.freeze({
  "discard-all-inactive": "hotkeyCommandDiscardAllInactive",
  "discard-all-unprotected-inactive": "hotkeyCommandDiscardAllUnprotectedInactive",
  "discard-inactive-in-window": "hotkeyCommandDiscardInactiveInWindow",
  "discard-unprotected-inactive-in-window": "hotkeyCommandDiscardUnprotectedInactiveInWindow",
  "discard-audible-tabs-in-window": "hotkeyCommandDiscardAudibleTabsInWindow",
  "discard-other-windows": "hotkeyCommandDiscardOtherWindows",
  "discard-unprotected-other-windows": "hotkeyCommandDiscardUnprotectedOtherWindows",
  "load-all-tabs-in-window": "hotkeyCommandLoadAllTabsInWindow",
  "cancel-tab-loading-in-window": "hotkeyCommandCancelTabLoadingInWindow",
  "mute-audible-tabs-in-window": "hotkeyCommandMuteAudibleTabsInWindow",
  "unmute-muted-tabs-in-window": "hotkeyCommandUnmuteMutedTabsInWindow",
  "toggle-current-tab-protection": "hotkeyCommandToggleCurrentTabProtection",
  "toggle-window-tabs-protection": "hotkeyCommandToggleWindowTabsProtection",
  "clear-all-tab-protections": "hotkeyCommandClearAllTabProtections",
  "open-options": "hotkeyCommandOpenOptions",
  "toggle-unload-minimized-window-inactive-tabs": "hotkeySettingToggleUnloadMinimizedWindowInactiveTabs",
  "toggle-auto-load-focused-window-tabs": "hotkeySettingToggleAutoLoadFocusedWindowTabs",
  "toggle-skip-pinned-tabs": "hotkeySettingToggleSkipPinnedTabs",
  "toggle-skip-audible-tabs": "hotkeySettingToggleSkipAudibleTabs",
  "toggle-skip-active-window-tabs": "hotkeySettingToggleSkipActiveWindowTabs",
  "toggle-skip-private-tabs": "hotkeySettingToggleSkipPrivateTabs",
  "toggle-show-in-context-menu": "hotkeySettingToggleShowInContextMenu"
});

async function refreshHotkeys() {
  if (!browser.commands || !browser.commands.getAll) {
    renderHotkeys([]);
    showHotkeysStatus(HiberTab.i18nOr("hotkeysShortcutSettingsUnavailable", "Shortcut settings are not available in this browser."), false);
    return;
  }

  const commands = await browser.commands.getAll();
  renderHotkeys(commands);
  showHotkeysStatus("", false);
}

function renderHotkeys(commands) {
  nodes.hotkeysCommandsList.textContent = "";
  nodes.hotkeysSettingsList.textContent = "";

  const byName = new Map();
  for (const command of commands || []) {
    if (command && typeof command.name === "string") {
      byName.set(command.name, command);
    }
  }

  for (let groupIndex = 0; groupIndex < HOTKEY_COMMAND_GROUPS.length; groupIndex += 1) {
    const group = HOTKEY_COMMAND_GROUPS[groupIndex];
    const targetNode = groupIndex === 0
      ? nodes.hotkeysCommandsList
      : nodes.hotkeysSettingsList;

    for (const commandName of group.commands) {
      if (!shouldRenderHotkeyCommand(commandName)) {
        continue;
      }

      const command = byName.get(commandName) || { name: commandName, shortcut: "" };
      renderHotkeyCommandRow(targetNode, commandName, command);
    }
  }
}

function shouldRenderHotkeyCommand(commandName) {
  if (commandName === "toggle-skip-private-tabs") {
    return privateBrowsingAccess.allowed === true;
  }

  return true;
}

function renderHotkeyCommandRow(targetNode, commandName, command) {
  const isCapturing = capturingHotkeyCommandName === commandName;
  const row = document.createElement("div");
  row.className = isCapturing ? "hotkeys-row capturing" : "hotkeys-row";
  row.setAttribute("role", "row");
  row.dataset.commandName = commandName;

  const commandCell = document.createElement("span");
  commandCell.setAttribute("role", "cell");
  commandCell.textContent = getHotkeyCommandLabel(commandName, command.description);

  const shortcutCell = document.createElement("span");
  shortcutCell.setAttribute("role", "cell");
  shortcutCell.className = command.shortcut ? "hotkeys-shortcut" : "hotkeys-shortcut empty";
  shortcutCell.textContent = isCapturing
    ? HiberTab.i18nOr("hotkeysPressShortcut", "Press new shortcut…")
    : command.shortcut || HiberTab.i18nOr("hotkeysNoShortcut", "Not set");

  const actionsCell = document.createElement("span");
  actionsCell.setAttribute("role", "cell");
  actionsCell.className = "hotkeys-actions";

  const changeButton = document.createElement("button");
  changeButton.type = "button";
  changeButton.className = "hotkeys-action-button";
  changeButton.textContent = isCapturing
    ? HiberTab.i18nOr("hotkeysCancel", "Cancel")
    : HiberTab.i18nOr("hotkeysChange", "Change");
  changeButton.addEventListener("click", () => {
    if (capturingHotkeyCommandName === commandName) {
      cancelHotkeyCapture(true);
      return;
    }

    startHotkeyCapture(commandName);
  });

  const clearButton = document.createElement("button");
  clearButton.type = "button";
  clearButton.className = "hotkeys-action-button";
  clearButton.textContent = HiberTab.i18nOr("hotkeysClear", "Clear");
  clearButton.disabled = !command.shortcut || !canUpdateHotkeys();
  clearButton.addEventListener("click", () => {
    clearHotkeyShortcut(commandName).catch(showError);
  });

  actionsCell.appendChild(changeButton);
  actionsCell.appendChild(clearButton);
  row.appendChild(commandCell);
  row.appendChild(shortcutCell);
  row.appendChild(actionsCell);
  targetNode.appendChild(row);
}

function canUpdateHotkeys() {
  return Boolean(browser.commands && typeof browser.commands.update === "function");
}

function startHotkeyCapture(commandName) {
  if (!canUpdateHotkeys()) {
    showHotkeysStatus(
      HiberTab.i18nOr("hotkeysShortcutUpdateUnavailable", "Shortcut editing is not available in this browser."),
      false
    );
    return;
  }

  capturingHotkeyCommandName = commandName;
  renderHotkeysFromCurrentBrowserState().catch(showError);
  showHotkeysStatus(HiberTab.i18nOr("hotkeysPressShortcut", "Press new shortcut…"), false);
}

function cancelHotkeyCapture(showMessage) {
  if (!capturingHotkeyCommandName) {
    return;
  }

  capturingHotkeyCommandName = "";
  renderHotkeysFromCurrentBrowserState().catch(showError);
  if (showMessage === true) {
    showHotkeysStatus(HiberTab.i18nOr("hotkeysCaptureCanceled", "Shortcut change canceled."), true);
  }
}

async function renderHotkeysFromCurrentBrowserState() {
  if (!browser.commands || !browser.commands.getAll) {
    renderHotkeys([]);
    return;
  }

  renderHotkeys(await browser.commands.getAll());
}

function handleHotkeyCaptureKeyDown(event) {
  if (!capturingHotkeyCommandName) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  if (event.key === "Escape") {
    cancelHotkeyCapture(true);
    return;
  }

  const shortcut = buildWebExtensionShortcutFromEvent(event);
  if (shortcut === null) {
    return;
  }

  if (!shortcut) {
    showHotkeysStatus(
      HiberTab.i18nOr("hotkeysShortcutInvalid", "Press a shortcut with Ctrl, Alt, or Command plus another key."),
      false
    );
    return;
  }

  const commandName = capturingHotkeyCommandName;
  setHotkeyShortcut(commandName, shortcut).catch(showError);
}

function buildWebExtensionShortcutFromEvent(event) {
  if (isModifierOnlyKey(event.key)) {
    return null;
  }

  const key = normalizeWebExtensionShortcutKey(event.key);
  if (!key) {
    return "";
  }

  if (event.ctrlKey !== true && event.altKey !== true && event.metaKey !== true) {
    return "";
  }

  const parts = [];
  if (event.ctrlKey === true) {
    parts.push(isMacPlatform() ? "MacCtrl" : "Ctrl");
  }
  if (event.altKey === true) {
    parts.push("Alt");
  }
  if (event.metaKey === true) {
    parts.push("Command");
  }
  if (event.shiftKey === true) {
    parts.push("Shift");
  }

  parts.push(key);
  return parts.join("+");
}

function isModifierOnlyKey(key) {
  return key === "Shift" || key === "Control" || key === "Alt" || key === "Meta" || key === "OS" || key === "Command";
}

function normalizeWebExtensionShortcutKey(key) {
  if (typeof key !== "string") {
    return "";
  }

  if (/^[a-z]$/i.test(key)) {
    return key.toUpperCase();
  }

  if (/^[0-9]$/.test(key)) {
    return key;
  }

  if (/^F([1-9]|1[0-2])$/.test(key)) {
    return key;
  }

  const mapped = {
    " ": "Space",
    Spacebar: "Space",
    ArrowUp: "Up",
    ArrowDown: "Down",
    ArrowLeft: "Left",
    ArrowRight: "Right",
    PageUp: "PageUp",
    PageDown: "PageDown",
    Home: "Home",
    End: "End",
    Insert: "Insert",
    Delete: "Delete",
    ",": "Comma",
    ".": "Period"
  };

  return mapped[key] || "";
}

function isMacPlatform() {
  const platform = typeof navigator !== "undefined" && typeof navigator.platform === "string"
    ? navigator.platform
    : "";
  const userAgent = typeof navigator !== "undefined" && typeof navigator.userAgent === "string"
    ? navigator.userAgent
    : "";

  return /Mac|iPhone|iPad|iPod/.test(platform) || /Mac OS|iPhone|iPad|iPod/.test(userAgent);
}

async function setHotkeyShortcut(commandName, shortcut) {
  if (!canUpdateHotkeys()) {
    showHotkeysStatus(
      HiberTab.i18nOr("hotkeysShortcutUpdateUnavailable", "Shortcut editing is not available in this browser."),
      false
    );
    return;
  }

  try {
    await browser.commands.update({ name: commandName, shortcut });
  } catch (error) {
    console.error(error);
    showHotkeysStatus(
      HiberTab.i18nOr("hotkeysShortcutUpdateFailed", "Could not save shortcut. Try another shortcut."),
      false
    );
    return;
  }

  capturingHotkeyCommandName = "";
  await refreshHotkeys();
  showHotkeysStatus(HiberTab.i18nOr("hotkeysShortcutSaved", "Shortcut saved."), true);
}

async function clearHotkeyShortcut(commandName) {
  cancelHotkeyCapture(false);

  if (!canUpdateHotkeys()) {
    showHotkeysStatus(
      HiberTab.i18nOr("hotkeysShortcutUpdateUnavailable", "Shortcut editing is not available in this browser."),
      false
    );
    return;
  }

  try {
    await browser.commands.update({ name: commandName, shortcut: "" });
  } catch (error) {
    console.error(error);
    showHotkeysStatus(
      HiberTab.i18nOr("hotkeysShortcutUpdateFailed", "Could not save shortcut. Try another shortcut."),
      false
    );
    return;
  }

  await refreshHotkeys();
  showHotkeysStatus(HiberTab.i18nOr("hotkeysShortcutCleared", "Shortcut cleared."), true);
}

function getHotkeyCommandLabel(commandName, fallback) {
  const labelKey = HOTKEY_COMMAND_LABEL_KEYS[commandName];
  if (labelKey) {
    return HiberTab.i18nOr(labelKey, fallback || commandName);
  }

  return fallback || commandName;
}


function showHotkeysStatus(message, autoClear) {
  nodes.hotkeysStatus.textContent = message;

  if (hotkeysStatusTimer) {
    clearTimeout(hotkeysStatusTimer);
    hotkeysStatusTimer = 0;
  }

  if (!message) {
    return;
  }

  if (autoClear === true) {
    hotkeysStatusTimer = setTimeout(() => {
      if (nodes.hotkeysStatus.textContent === message) {
        nodes.hotkeysStatus.textContent = "";
      }
    }, 1600);
  }
}
