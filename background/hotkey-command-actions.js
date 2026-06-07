"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.HOTKEY_COMMANDS = Object.freeze({
  DISCARD_ALL_INACTIVE: "discard-all-inactive",
  DISCARD_ALL_UNPROTECTED_INACTIVE: "discard-all-unprotected-inactive",
  DISCARD_INACTIVE_IN_WINDOW: "discard-inactive-in-window",
  DISCARD_UNPROTECTED_INACTIVE_IN_WINDOW: "discard-unprotected-inactive-in-window",
  DISCARD_AUDIBLE_TABS_IN_WINDOW: "discard-audible-tabs-in-window",
  DISCARD_OTHER_WINDOWS: "discard-other-windows",
  DISCARD_UNPROTECTED_OTHER_WINDOWS: "discard-unprotected-other-windows",
  LOAD_ALL_TABS_IN_WINDOW: "load-all-tabs-in-window",
  CANCEL_TAB_LOADING_IN_WINDOW: "cancel-tab-loading-in-window",
  MUTE_AUDIBLE_TABS_IN_WINDOW: "mute-audible-tabs-in-window",
  UNMUTE_MUTED_TABS_IN_WINDOW: "unmute-muted-tabs-in-window",
  TOGGLE_CURRENT_TAB_PROTECTION: "toggle-current-tab-protection",
  TOGGLE_WINDOW_TABS_PROTECTION: "toggle-window-tabs-protection",
  CLEAR_ALL_TAB_PROTECTIONS: "clear-all-tab-protections",
  OPEN_OPTIONS: "open-options",
  TOGGLE_UNLOAD_MINIMIZED_WINDOW_INACTIVE_TABS: "toggle-unload-minimized-window-inactive-tabs",
  TOGGLE_AUTO_LOAD_FOCUSED_WINDOW_TABS: "toggle-auto-load-focused-window-tabs",
  TOGGLE_SKIP_PINNED_TABS: "toggle-skip-pinned-tabs",
  TOGGLE_SKIP_AUDIBLE_TABS: "toggle-skip-audible-tabs",
  TOGGLE_SKIP_ACTIVE_WINDOW_TABS: "toggle-skip-active-window-tabs",
  TOGGLE_SKIP_PRIVATE_TABS: "toggle-skip-private-tabs",
  TOGGLE_SHOW_IN_CONTEXT_MENU: "toggle-show-in-context-menu"
});

HiberTab.isKnownHotkeyCommand = function isKnownHotkeyCommand(commandName) {
  for (const value of Object.values(HiberTab.HOTKEY_COMMANDS)) {
    if (value === commandName) {
      return true;
    }
  }

  return false;
};

HiberTab.HOTKEY_SETTING_TOGGLE_KEYS = Object.freeze({
  "toggle-unload-minimized-window-inactive-tabs": "unloadMinimizedWindowInactiveTabsEnabled",
  "toggle-auto-load-focused-window-tabs": "autoLoadFocusedWindowTabsEnabled",
  "toggle-skip-pinned-tabs": "skipPinnedTabs",
  "toggle-skip-audible-tabs": "skipAudibleTabs",
  "toggle-skip-active-window-tabs": "skipActiveWindowTabs",
  "toggle-show-in-context-menu": "showInContextMenu"
});

HiberTab.isHotkeySettingToggleCommand = function isHotkeySettingToggleCommand(commandName) {
  return Object.prototype.hasOwnProperty.call(HiberTab.HOTKEY_SETTING_TOGGLE_KEYS, commandName) ||
    commandName === HiberTab.HOTKEY_COMMANDS.TOGGLE_SKIP_PRIVATE_TABS;
};

HiberTab.toggleSettingFromHotkey = async function toggleSettingFromHotkey(commandName) {
  const settings = await HiberTab.getSettings();
  if (commandName === HiberTab.HOTKEY_COMMANDS.TOGGLE_SKIP_PRIVATE_TABS) {
    const privateBrowsingAccess = await HiberTab.getPrivateBrowsingAccess();
    if (privateBrowsingAccess.allowed !== true) {
      return { ok: false, changed: false, reason: "private-access-denied" };
    }

    return HiberTab.updateSettingFromCommand({ allowPrivateTabs: settings.allowPrivateTabs !== true });
  }

  const settingKey = HiberTab.HOTKEY_SETTING_TOGGLE_KEYS[commandName];
  if (typeof settingKey !== "string") {
    return { ok: false, changed: false };
  }

  return HiberTab.toggleBooleanSettingFromCommand(settingKey);
};

HiberTab.handleHotkeyCommand = async function handleHotkeyCommand(commandName) {
  if (HiberTab.isHotkeySettingToggleCommand(commandName)) {
    return HiberTab.toggleSettingFromHotkey(commandName);
  }

  if (commandName === HiberTab.HOTKEY_COMMANDS.TOGGLE_CURRENT_TAB_PROTECTION) {
    return HiberTab.toggleCurrentTabProtectionFromHotkey();
  }

  if (commandName === HiberTab.HOTKEY_COMMANDS.TOGGLE_WINDOW_TABS_PROTECTION) {
    return HiberTab.toggleWindowTabsProtectionFromHotkey();
  }

  return HiberTab.handleRuntimeMessage({ type: commandName });
};

HiberTab.toggleCurrentTabProtectionFromHotkey = async function toggleCurrentTabProtectionFromHotkey() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return { ok: false, protected: false };
  }

  const result = await HiberTab.toggleTabProtection(currentTab.id);
  await HiberTab.updateContextMenuProtectionCommandState(currentTab);
  await HiberTab.updateContextMenuInfoState();
  return result;
};

HiberTab.toggleWindowTabsProtectionFromHotkey = async function toggleWindowTabsProtectionFromHotkey() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return { changed: 0, protected: false };
  }

  const nextValue = await HiberTab.getNextWindowTabProtectionValue(currentTab.windowId);
  const result = await HiberTab.setWindowTabProtections(currentTab.windowId, nextValue);
  await HiberTab.updateContextMenuProtectionCommandState(currentTab);
  await HiberTab.updateContextMenuInfoState();
  return result;
};

HiberTab.handleHotkeyCommandWithoutQueue = async function handleHotkeyCommandWithoutQueue(commandName) {
  if (commandName === HiberTab.HOTKEY_COMMANDS.CANCEL_TAB_LOADING_IN_WINDOW) {
    return HiberTab.handleRuntimeMessageWithoutQueue({ type: commandName });
  }

  return { ok: false, error: "Unsupported immediate hotkey command" };
};

HiberTab.onHotkeyCommand = function onHotkeyCommand(commandName) {
  if (!HiberTab.isKnownHotkeyCommand(commandName)) {
    return;
  }

  if (commandName === HiberTab.HOTKEY_COMMANDS.CANCEL_TAB_LOADING_IN_WINDOW) {
    HiberTab.handleHotkeyCommandWithoutQueue(commandName).catch(HiberTab.logError);
    return;
  }

  if (HiberTab.isLazyLoadRuntimeMessageType(commandName)) {
    HiberTab.runLazyLoadScheduledOperation(
      () => HiberTab.handleHotkeyCommand(commandName),
      { source: HiberTab.LAZY_LOAD_SOURCE.MANUAL, allowManualTakeover: true }
    ).catch(HiberTab.logError);
    return;
  }

  HiberTab.enqueueOperation(() => HiberTab.handleHotkeyCommand(commandName)).catch(HiberTab.logError);
};

if (browser.commands && browser.commands.onCommand) {
  browser.commands.onCommand.addListener(HiberTab.onHotkeyCommand);
}
