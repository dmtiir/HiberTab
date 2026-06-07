"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.setDiscardAfterMinutes = async function setDiscardAfterMinutes(minutes) {
  const sanitized = HiberTab.sanitizeDiscardAfterMinutes(minutes);
  await HiberTab.updateSettingFromCommand({ discardAfterMinutes: sanitized });
};

HiberTab.toggleAutoDiscard = async function toggleAutoDiscard() {
  return HiberTab.toggleBooleanSettingFromCommand("autoDiscardEnabled");
};

HiberTab.toggleLoadedTabsLimiter = async function toggleLoadedTabsLimiter() {
  return HiberTab.toggleBooleanSettingFromCommand("loadedTabsLimiterEnabled");
};


HiberTab.toggleSkipPinnedTabs = async function toggleSkipPinnedTabs() {
  return HiberTab.toggleBooleanSettingFromCommand("skipPinnedTabs");
};

HiberTab.toggleSkipAudibleTabs = async function toggleSkipAudibleTabs() {
  return HiberTab.toggleBooleanSettingFromCommand("skipAudibleTabs");
};

HiberTab.toggleSkipActiveWindowTabs = async function toggleSkipActiveWindowTabs() {
  return HiberTab.toggleBooleanSettingFromCommand("skipActiveWindowTabs");
};

HiberTab.toggleSkipPrivateTabs = async function toggleSkipPrivateTabs() {
  const privateBrowsingAccess = await HiberTab.getPrivateBrowsingAccess();
  if (privateBrowsingAccess.allowed !== true) {
    return { ok: false, changed: false, reason: "private-access-denied" };
  }

  const previousSettings = await HiberTab.getSettings();
  await HiberTab.updateSettingFromCommand({
    allowPrivateTabs: previousSettings.allowPrivateTabs === true ? false : true
  });
  return { ok: true, changed: true };
};

HiberTab.toggleRecentlyUsedTabsProtection = async function toggleRecentlyUsedTabsProtection() {
  return HiberTab.toggleBooleanSettingFromCommand("recentlyUsedTabsProtectionEnabled");
};

HiberTab.toggleMinimizedWindowUnload = async function toggleMinimizedWindowUnload() {
  return HiberTab.toggleBooleanSettingFromCommand("unloadMinimizedWindowInactiveTabsEnabled");
};

HiberTab.toggleBrowserInactiveUnload = async function toggleBrowserInactiveUnload() {
  return HiberTab.toggleBooleanSettingFromCommand("unloadWhenBrowserInactiveEnabled");
};

HiberTab.setBrowserInactiveUnloadAfterMinutes = async function setBrowserInactiveUnloadAfterMinutes(minutes) {
  const sanitized = HiberTab.sanitizeBrowserInactiveUnloadAfterMinutes(minutes);
  await HiberTab.updateSettingFromCommand({ browserInactiveUnloadAfterMinutes: sanitized });
};

HiberTab.setRecentlyUsedProtectedTabLimit = async function setRecentlyUsedProtectedTabLimit(limit) {
  const nextLimit = HiberTab.sanitizeRecentlyUsedProtectedTabLimit(limit);
  await HiberTab.updateSettingFromCommand({ recentlyUsedProtectedTabLimit: nextLimit });
};

HiberTab.setMaxLoadedTabsLimit = async function setMaxLoadedTabsLimit(limit) {
  const nextLimit = HiberTab.sanitizeMaxLoadedTabsLimit(limit);
  await HiberTab.updateSettingFromCommand({ maxLoadedTabsLimit: nextLimit });
};

HiberTab.setCheckPeriodMinutes = async function setCheckPeriodMinutes(minutes) {
  const sanitized = HiberTab.sanitizeCheckPeriod(minutes);
  await HiberTab.updateSettingFromCommand({ checkPeriodMinutes: sanitized });
};

HiberTab.updateSettingFromCommand = async function updateSettingFromCommand(partialSettings) {
  const previousSettings = await HiberTab.getSettings();
  const filteredSettings = HiberTab.filterSettings(partialSettings);

  await HiberTab.setSettings(filteredSettings);
  await HiberTab.applySettingsSideEffects(previousSettings, filteredSettings);
};

HiberTab.toggleBooleanSettingFromCommand = async function toggleBooleanSettingFromCommand(settingKey) {
  const previousSettings = await HiberTab.getSettings();
  const partialSettings = {};
  partialSettings[settingKey] = previousSettings[settingKey] !== true;

  await HiberTab.updateSettingFromCommand(partialSettings);
  return { ok: true, changed: true };
};

HiberTab.handleMenuClickedWithoutQueue = async function handleMenuClickedWithoutQueue(info, tab) {
  if (!info || typeof info.menuItemId !== "string") {
    return;
  }

  if (info.menuItemId === HiberTab.MENU.CANCEL_TAB_LOADING_IN_WINDOW) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      HiberTab.cancelLazyLoadInWindow(tab.windowId);
      await HiberTab.updateContextMenuLoadCommandState(tab);
    }
  }
};

HiberTab.handleMenuClicked = async function handleMenuClicked(info, tab) {
  if (!info || typeof info.menuItemId !== "string") {
    return;
  }

  if (info.menuItemId === HiberTab.MENU.DISCARD_ALL_EXCEPT_CURRENT) {
    if (tab && HiberTab.isUsableTabId(tab.id)) {
      await HiberTab.discardAllExceptTab(tab.id);
      await HiberTab.updateContextMenuInfoState();
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.DISCARD_ALL_UNPROTECTED_INACTIVE) {
    const settings = await HiberTab.getSettings();
    const excludedTabId = tab && HiberTab.isUsableTabId(tab.id) ? tab.id : null;
    const activeWindowId = await HiberTab.getSoftManualDiscardActiveWindowId(settings);
    await HiberTab.discardAllUnprotectedInactiveTabs(excludedTabId, activeWindowId);
    await HiberTab.updateContextMenuInfoState();
    return;
  }

  if (info.menuItemId === HiberTab.MENU.DISCARD_INACTIVE_IN_WINDOW) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      await HiberTab.discardInactiveTabsInWindow(tab.windowId);
      await HiberTab.updateContextMenuInfoState();
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.DISCARD_UNPROTECTED_INACTIVE_IN_WINDOW) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      await HiberTab.discardUnprotectedInactiveTabsInWindow(tab.windowId);
      await HiberTab.updateContextMenuInfoState();
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.DISCARD_AUDIBLE_TABS_IN_WINDOW) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      await HiberTab.discardAudibleTabsInWindow(tab.windowId);
      await HiberTab.updateContextMenuInfoState();
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.DISCARD_OTHER_WINDOWS) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      await HiberTab.discardOtherWindows(tab.windowId);
      await HiberTab.updateContextMenuInfoState();
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.DISCARD_UNPROTECTED_OTHER_WINDOWS) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      await HiberTab.discardUnprotectedOtherWindows(tab.windowId);
      await HiberTab.updateContextMenuInfoState();
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.CLEAR_ALL_TAB_PROTECTIONS) {
    await HiberTab.clearAllTabProtections();
    await HiberTab.updateContextMenuProtectionCommandState(tab);
    await HiberTab.updateContextMenuInfoState();
    return;
  }

  if (info.menuItemId === HiberTab.MENU.PROTECT_CURRENT_TAB) {
    if (tab && HiberTab.isUsableTabId(tab.id)) {
      await HiberTab.setTabProtection(tab.id, info.checked === true);
      await HiberTab.updateContextMenuProtectionCommandState(tab);
      await HiberTab.updateContextMenuInfoState();
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.PROTECT_ALL_TABS_IN_WINDOW) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      await HiberTab.setWindowTabProtections(tab.windowId, info.checked === true);
      await HiberTab.updateContextMenuProtectionCommandState(tab);
      await HiberTab.updateContextMenuInfoState();
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.LOAD_ALL_TABS_IN_WINDOW) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      await HiberTab.loadAllTabsInWindow(tab.windowId);
      await HiberTab.updateContextMenuInfoState();
      await HiberTab.updateContextMenuLoadCommandState(tab);
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.CANCEL_TAB_LOADING_IN_WINDOW) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      HiberTab.cancelLazyLoadInWindow(tab.windowId);
      await HiberTab.updateContextMenuLoadCommandState(tab);
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.MUTE_AUDIBLE_TABS_IN_WINDOW) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      await HiberTab.muteAudibleTabsInWindow(tab.windowId);
      await HiberTab.updateContextMenuLoadCommandState(tab);
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.UNMUTE_MUTED_TABS_IN_WINDOW) {
    if (tab && HiberTab.isUsableWindowId(tab.windowId)) {
      await HiberTab.unmuteMutedTabsInWindow(tab.windowId);
      await HiberTab.updateContextMenuLoadCommandState(tab);
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.TOGGLE_AUTO_DISCARD_ENABLED) {
    await HiberTab.toggleAutoDiscard();
    return;
  }

  if (info.menuItemId === HiberTab.MENU.OPEN_OPTIONS_PAGE) {
    if (browser.runtime.openOptionsPage) {
      await browser.runtime.openOptionsPage();
    }
    return;
  }

  if (info.menuItemId === HiberTab.MENU.TOGGLE_LOADED_TABS_LIMITER) {
    await HiberTab.toggleLoadedTabsLimiter();
    return;
  }


  if (info.menuItemId === HiberTab.MENU.TOGGLE_SKIP_PINNED_TABS) {
    await HiberTab.toggleSkipPinnedTabs();
    return;
  }

  if (info.menuItemId === HiberTab.MENU.TOGGLE_SKIP_AUDIBLE_TABS) {
    await HiberTab.toggleSkipAudibleTabs();
    return;
  }

  if (info.menuItemId === HiberTab.MENU.TOGGLE_SKIP_ACTIVE_WINDOW_TABS) {
    await HiberTab.toggleSkipActiveWindowTabs();
    return;
  }

  if (info.menuItemId === HiberTab.MENU.TOGGLE_SKIP_PRIVATE_TABS) {
    await HiberTab.toggleSkipPrivateTabs();
    return;
  }

  if (info.menuItemId === HiberTab.MENU.TOGGLE_RECENTLY_USED_TABS_PROTECTION) {
    await HiberTab.toggleRecentlyUsedTabsProtection();
    return;
  }

  if (info.menuItemId === HiberTab.MENU.TOGGLE_MINIMIZED_WINDOW_UNLOAD) {
    await HiberTab.toggleMinimizedWindowUnload();
    return;
  }

  if (info.menuItemId === HiberTab.MENU.TOGGLE_BROWSER_INACTIVE_UNLOAD) {
    await HiberTab.toggleBrowserInactiveUnload();
    return;
  }

  const browserInactiveMinutes = HiberTab.getMinutesFromBrowserInactiveTimeMenuId(info.menuItemId);
  if (browserInactiveMinutes !== null) {
    await HiberTab.setBrowserInactiveUnloadAfterMinutes(browserInactiveMinutes);
    return;
  }

  const recentlyUsedProtectedTabLimit = HiberTab.getLimitFromRecentlyUsedProtectedTabsMenuId(info.menuItemId);
  if (recentlyUsedProtectedTabLimit !== null) {
    await HiberTab.setRecentlyUsedProtectedTabLimit(recentlyUsedProtectedTabLimit);
    return;
  }

  const loadedTabsLimit = HiberTab.getLimitFromLoadedTabsLimitMenuId(info.menuItemId);
  if (loadedTabsLimit !== null) {
    await HiberTab.setMaxLoadedTabsLimit(loadedTabsLimit);
    return;
  }

  const checkPeriodMinutes = HiberTab.getMinutesFromCheckPeriodMenuId(info.menuItemId);
  if (checkPeriodMinutes !== null) {
    await HiberTab.setCheckPeriodMinutes(checkPeriodMinutes);
    return;
  }

  const minutes = HiberTab.getMinutesFromTimeMenuId(info.menuItemId);
  if (minutes !== null) {
    await HiberTab.setDiscardAfterMinutes(minutes);
  }
};
