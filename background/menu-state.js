"use strict";

HiberTab.contextMenuRebuildRequested = false;
HiberTab.contextMenuProtectionCommandState = null;
HiberTab.contextMenuLoadCommandState = null;
HiberTab.contextMenuPrivateAccessAllowed = null;

HiberTab.resetContextMenuCommandState = function resetContextMenuCommandState() {
  HiberTab.contextMenuProtectionCommandState = null;
  HiberTab.contextMenuLoadCommandState = null;
};

HiberTab.requestContextMenuRebuild = function requestContextMenuRebuild() {
  HiberTab.contextMenuRebuildRequested = true;
};

HiberTab.consumeContextMenuRebuildRequest = function consumeContextMenuRebuildRequest() {
  if (HiberTab.contextMenuRebuildRequested !== true) {
    return false;
  }

  HiberTab.contextMenuRebuildRequested = false;
  return true;
};

HiberTab.buildContextMenuInfoTitle = async function buildContextMenuInfoTitle(settings = null) {
  const normalized = HiberTab.normalizeSettings(settings || await HiberTab.getSettings());
  const state = await HiberTab.getSessionState();
  const stats = await HiberTab.buildStatsMenuState(normalized, state);
  if (stats.stateChanged === true) {
    await HiberTab.setSessionState(state);
  }

  return stats.title;
};

HiberTab.updateContextMenuInfoState = async function updateContextMenuInfoState(settings = null) {
  const normalized = HiberTab.normalizeSettings(settings || await HiberTab.getSettings());

  if (normalized.showInContextMenu !== true) {
    return;
  }

  const title = await HiberTab.buildContextMenuInfoTitle(normalized);
  await HiberTab.updateMenuItemSafely(HiberTab.MENU.INFO, { title });
  await HiberTab.rebuildContextMenuIfRequested(normalized);
};

HiberTab.buildContextMenuProtectionCommandState = async function buildContextMenuProtectionCommandState(tab = null) {
  const settings = HiberTab.normalizeSettings(await HiberTab.getSettings());
  const targetTab = HiberTab.hasUsableTabId(tab) ? tab : await HiberTab.getActiveCurrentWindowTab();
  const state = await HiberTab.getSessionState();
  const tabTrackable = HiberTab.shouldTrackTab(targetTab, settings);
  const currentTabProtected = tabTrackable === true &&
    state.protectedTabIds[String(targetTab.id)] === true;

  let windowProtectionAvailable = false;
  let windowProtectionActive = false;

  if (HiberTab.isUsableWindowId(targetTab && targetTab.windowId)) {
    const summary = await HiberTab.getWindowTabProtectionSummary(targetTab.windowId);
    windowProtectionAvailable = summary.trackableCount > 0;
    windowProtectionActive = windowProtectionAvailable === true &&
      summary.protectedCount === summary.trackableCount;
  }

  return {
    currentTabEnabled: tabTrackable === true,
    currentTabChecked: currentTabProtected === true,
    windowTabsEnabled: windowProtectionAvailable === true,
    windowTabsChecked: windowProtectionActive === true,
    clearProtectionsEnabled: HiberTab.hasObjectKeys(state.protectedTabIds) === true
  };
};

HiberTab.hasContextMenuProtectionCommandStateChanged = function hasContextMenuProtectionCommandStateChanged(previousState, nextState) {
  if (!previousState || !nextState) {
    return true;
  }

  return previousState.currentTabEnabled !== nextState.currentTabEnabled ||
    previousState.currentTabChecked !== nextState.currentTabChecked ||
    previousState.windowTabsEnabled !== nextState.windowTabsEnabled ||
    previousState.windowTabsChecked !== nextState.windowTabsChecked ||
    previousState.clearProtectionsEnabled !== nextState.clearProtectionsEnabled;
};

HiberTab.applyContextMenuProtectionCommandState = async function applyContextMenuProtectionCommandState(nextState) {
  const changed = HiberTab.hasContextMenuProtectionCommandStateChanged(
    HiberTab.contextMenuProtectionCommandState,
    nextState
  );

  if (changed !== true) {
    return false;
  }

  const currentTabUpdated = await HiberTab.updateMenuItemSafely(HiberTab.MENU.PROTECT_CURRENT_TAB, {
    enabled: nextState.currentTabEnabled === true,
    checked: nextState.currentTabChecked === true
  });

  const windowTabsUpdated = await HiberTab.updateMenuItemSafely(HiberTab.MENU.PROTECT_ALL_TABS_IN_WINDOW, {
    enabled: nextState.windowTabsEnabled === true,
    checked: nextState.windowTabsChecked === true
  });

  const clearProtectionsUpdated = await HiberTab.updateMenuItemSafely(HiberTab.MENU.CLEAR_ALL_TAB_PROTECTIONS, {
    enabled: nextState.clearProtectionsEnabled === true
  });

  if (currentTabUpdated !== true || windowTabsUpdated !== true || clearProtectionsUpdated !== true) {
    return false;
  }

  HiberTab.contextMenuProtectionCommandState = { ...nextState };
  return true;
};

HiberTab.updateContextMenuProtectionCommandState = async function updateContextMenuProtectionCommandState(tab = null) {
  const settings = HiberTab.normalizeSettings(await HiberTab.getSettings());
  if (settings.showInContextMenu !== true) {
    return false;
  }

  const nextState = await HiberTab.buildContextMenuProtectionCommandState(tab);
  return HiberTab.applyContextMenuProtectionCommandState(nextState);
};

HiberTab.buildContextMenuLoadCommandState = async function buildContextMenuLoadCommandState(tab = null) {
  const settings = HiberTab.normalizeSettings(await HiberTab.getSettings());
  const targetTab = HiberTab.hasUsableTabId(tab) ? tab : await HiberTab.getActiveCurrentWindowTab();

  if (!HiberTab.hasUsableTabId(targetTab)) {
    return {
      loadEnabled: false,
      cancelEnabled: false,
      muteAudibleEnabled: false,
      unmuteMutedEnabled: false
    };
  }

  const availability = await HiberTab.buildTabCommandAvailability(targetTab, settings);
  return {
    loadEnabled: availability.loadAllTabsInWindow === true,
    cancelEnabled: availability.cancelTabLoadingInWindow === true,
    muteAudibleEnabled: availability.muteAudibleTabsInWindow === true,
    unmuteMutedEnabled: availability.unmuteMutedTabsInWindow === true
  };
};

HiberTab.hasContextMenuLoadCommandStateChanged = function hasContextMenuLoadCommandStateChanged(previousState, nextState) {
  if (!previousState || !nextState) {
    return true;
  }

  return previousState.loadEnabled !== nextState.loadEnabled ||
    previousState.cancelEnabled !== nextState.cancelEnabled ||
    previousState.muteAudibleEnabled !== nextState.muteAudibleEnabled ||
    previousState.unmuteMutedEnabled !== nextState.unmuteMutedEnabled;
};

HiberTab.applyContextMenuLoadCommandState = async function applyContextMenuLoadCommandState(nextState) {
  const changed = HiberTab.hasContextMenuLoadCommandStateChanged(
    HiberTab.contextMenuLoadCommandState,
    nextState
  );

  if (changed !== true) {
    return false;
  }

  const loadUpdated = await HiberTab.updateMenuItemSafely(HiberTab.MENU.LOAD_ALL_TABS_IN_WINDOW, {
    enabled: nextState.loadEnabled === true
  });

  const cancelUpdated = await HiberTab.updateMenuItemSafely(HiberTab.MENU.CANCEL_TAB_LOADING_IN_WINDOW, {
    enabled: nextState.cancelEnabled === true
  });

  const muteUpdated = await HiberTab.updateMenuItemSafely(HiberTab.MENU.MUTE_AUDIBLE_TABS_IN_WINDOW, {
    enabled: nextState.muteAudibleEnabled === true
  });

  const unmuteUpdated = await HiberTab.updateMenuItemSafely(HiberTab.MENU.UNMUTE_MUTED_TABS_IN_WINDOW, {
    enabled: nextState.unmuteMutedEnabled === true
  });

  if (loadUpdated !== true || cancelUpdated !== true || muteUpdated !== true || unmuteUpdated !== true) {
    return false;
  }

  HiberTab.contextMenuLoadCommandState = { ...nextState };
  return true;
};

HiberTab.updateContextMenuLoadCommandState = async function updateContextMenuLoadCommandState(tab = null) {
  const settings = HiberTab.normalizeSettings(await HiberTab.getSettings());
  if (settings.showInContextMenu !== true) {
    return false;
  }

  const nextState = await HiberTab.buildContextMenuLoadCommandState(tab);
  return HiberTab.applyContextMenuLoadCommandState(nextState);
};

HiberTab.updateContextMenuCommandStateForShown = async function updateContextMenuCommandStateForShown(tab = null) {
  await HiberTab.syncContextMenuPrivateAccessState();

  const protectionChanged = await HiberTab.updateContextMenuProtectionCommandState(tab);
  const loadChanged = await HiberTab.updateContextMenuLoadCommandState(tab);

  if (await HiberTab.rebuildContextMenuIfRequested() === true) {
    if (browser.menus && typeof browser.menus.refresh === "function") {
      await browser.menus.refresh();
    }
    return;
  }

  if ((protectionChanged === true || loadChanged === true) &&
    browser.menus &&
    typeof browser.menus.refresh === "function") {
    await browser.menus.refresh();
  }
};

HiberTab.tryUpdateCurrentContextMenuCommandState = async function tryUpdateCurrentContextMenuCommandState() {
  try {
    const changed = await HiberTab.updateCurrentContextMenuCommandState();
    await HiberTab.rebuildContextMenuIfRequested();
    return changed;
  } catch (error) {
    if (typeof HiberTab.logError === "function") {
      HiberTab.logError(error);
    }
    return false;
  }
};

HiberTab.updateCurrentContextMenuCommandState = async function updateCurrentContextMenuCommandState() {
  if (typeof HiberTab.updateContextMenuLoadCommandState !== "function") {
    return false;
  }

  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  const loadChanged = await HiberTab.updateContextMenuLoadCommandState(currentTab);
  const protectionChanged = typeof HiberTab.updateContextMenuProtectionCommandState === "function"
    ? await HiberTab.updateContextMenuProtectionCommandState(currentTab)
    : false;

  return loadChanged === true || protectionChanged === true;
};

HiberTab.updateContextMenuSettingsState = async function updateContextMenuSettingsState(settings = null) {
  const normalized = HiberTab.normalizeSettings(settings || await HiberTab.getSettings());

  if (normalized.showInContextMenu !== true) {
    return;
  }

  if (HiberTab.consumeContextMenuRebuildRequest() === true) {
    await HiberTab.syncContextMenuVisibility(normalized);
    return;
  }

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.TOGGLE_AUTO_DISCARD_ENABLED, {
    title: HiberTab.getContextSettingToggleActionTitle(normalized.autoDiscardEnabled === true)
  });

  await HiberTab.updateCurrentContextMenuCommandState();

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.TOGGLE_LOADED_TABS_LIMITER, {
    title: HiberTab.getContextSettingToggleActionTitle(normalized.loadedTabsLimiterEnabled === true)
  });

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.TOGGLE_SKIP_PINNED_TABS, {
    checked: normalized.skipPinnedTabs === true
  });

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.TOGGLE_SKIP_AUDIBLE_TABS, {
    checked: normalized.skipAudibleTabs === true
  });

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.TOGGLE_SKIP_ACTIVE_WINDOW_TABS, {
    checked: normalized.skipActiveWindowTabs === true
  });

  const privateBrowsingAccess = await HiberTab.getPrivateBrowsingAccess();
  if (privateBrowsingAccess.allowed === true) {
    await HiberTab.updateMenuItemSafely(HiberTab.MENU.TOGGLE_SKIP_PRIVATE_TABS, {
      checked: normalized.allowPrivateTabs !== true
    });
  }

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.TOGGLE_RECENTLY_USED_TABS_PROTECTION, {
    title: HiberTab.getContextSettingToggleActionTitle(normalized.recentlyUsedTabsProtectionEnabled === true)
  });

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.TOGGLE_MINIMIZED_WINDOW_UNLOAD, {
    checked: normalized.unloadMinimizedWindowInactiveTabsEnabled === true
  });

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.TOGGLE_BROWSER_INACTIVE_UNLOAD, {
    title: HiberTab.getContextSettingToggleActionTitle(normalized.unloadWhenBrowserInactiveEnabled === true)
  });

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.TIME_ROOT, {
    title: HiberTab.formatLabelWithValue(
      HiberTab.i18nOr("autoDiscardByTime", "Automatic unloading by time"),
      HiberTab.getOptionMenuTitle(HiberTab.getOptionByValue(HiberTab.DISCARD_TIME_OPTIONS, normalized.discardAfterMinutes))
    ),
    enabled: true
  });

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.MAX_LOADED_TABS_ROOT, {
    title: HiberTab.formatLabelWithValue(
      HiberTab.i18nOr("memoryTabsLimitSection", "Tabs in memory limit"),
      HiberTab.getOptionMenuTitle(HiberTab.getOptionByValue(HiberTab.LOADED_TABS_LIMIT_OPTIONS, normalized.maxLoadedTabsLimit))
    ),
    enabled: true
  });

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.CHECK_PERIOD_ROOT, {
    title: HiberTab.formatLabelWithValue(
      HiberTab.i18nOr("checkPeriodMinutes", "Tab check frequency"),
      HiberTab.getOptionMenuTitle(HiberTab.getOptionByValue(HiberTab.CHECK_PERIOD_OPTIONS, normalized.checkPeriodMinutes))
    )
  });

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.BROWSER_INACTIVE_TIME_ROOT, {
    title: HiberTab.formatLabelWithValue(
      HiberTab.i18nOr("unloadWhenBrowserInactive", "Unload when browser is not focused"),
      HiberTab.getOptionMenuTitle(HiberTab.getOptionByValue(HiberTab.DISCARD_TIME_OPTIONS, normalized.browserInactiveUnloadAfterMinutes))
    ),
    enabled: true
  });

  await HiberTab.updateMenuItemSafely(HiberTab.MENU.RECENTLY_USED_PROTECTED_TABS_ROOT, {
    title: HiberTab.formatLabelWithValue(
      HiberTab.i18nOr("protectRecentlyUsedTabs", "Do not unload recently used tabs"),
      String(normalized.recentlyUsedProtectedTabLimit)
    ),
    enabled: true
  });

  for (const option of HiberTab.DISCARD_TIME_OPTIONS) {
    await HiberTab.updateMenuItemSafely(HiberTab.getTimeMenuId(option.value), {
      checked: normalized.discardAfterMinutes === option.value
    });
  }

  for (const option of HiberTab.LOADED_TABS_LIMIT_OPTIONS) {
    await HiberTab.updateMenuItemSafely(HiberTab.getLoadedTabsLimitMenuId(option.value), {
      checked: normalized.maxLoadedTabsLimit === option.value
    });
  }

  for (const option of HiberTab.CHECK_PERIOD_OPTIONS) {
    await HiberTab.updateMenuItemSafely(HiberTab.getCheckPeriodMenuId(option.value), {
      checked: normalized.checkPeriodMinutes === option.value
    });
  }

  for (const option of HiberTab.DISCARD_TIME_OPTIONS) {
    await HiberTab.updateMenuItemSafely(HiberTab.getBrowserInactiveTimeMenuId(option.value), {
      checked: normalized.browserInactiveUnloadAfterMinutes === option.value
    });
  }

  for (const option of HiberTab.RECENTLY_USED_PROTECTED_TAB_LIMIT_OPTIONS) {
    await HiberTab.updateMenuItemSafely(HiberTab.getRecentlyUsedProtectedTabsMenuId(option.value), {
      checked: normalized.recentlyUsedProtectedTabLimit === option.value
    });
  }

  await HiberTab.updateContextMenuInfoState(normalized);
  await HiberTab.rebuildContextMenuIfRequested(normalized);
};

HiberTab.hasContextMenuSettingsChange = function hasContextMenuSettingsChange(previousSettings, nextSettings, changedSettings) {
  if (!changedSettings) {
    return false;
  }

  return (
    (changedSettings.autoDiscardEnabled !== undefined &&
      previousSettings.autoDiscardEnabled !== nextSettings.autoDiscardEnabled) ||
    (changedSettings.loadedTabsLimiterEnabled !== undefined &&
      previousSettings.loadedTabsLimiterEnabled !== nextSettings.loadedTabsLimiterEnabled) ||
    (changedSettings.skipPinnedTabs !== undefined &&
      previousSettings.skipPinnedTabs !== nextSettings.skipPinnedTabs) ||
    (changedSettings.skipAudibleTabs !== undefined &&
      previousSettings.skipAudibleTabs !== nextSettings.skipAudibleTabs) ||
    (changedSettings.skipActiveWindowTabs !== undefined &&
      previousSettings.skipActiveWindowTabs !== nextSettings.skipActiveWindowTabs) ||
    (changedSettings.allowPrivateTabs !== undefined &&
      previousSettings.allowPrivateTabs !== nextSettings.allowPrivateTabs) ||
    (changedSettings.recentlyUsedTabsProtectionEnabled !== undefined &&
      previousSettings.recentlyUsedTabsProtectionEnabled !== nextSettings.recentlyUsedTabsProtectionEnabled) ||
    (changedSettings.unloadMinimizedWindowInactiveTabsEnabled !== undefined &&
      previousSettings.unloadMinimizedWindowInactiveTabsEnabled !== nextSettings.unloadMinimizedWindowInactiveTabsEnabled) ||
    (changedSettings.unloadWhenBrowserInactiveEnabled !== undefined &&
      previousSettings.unloadWhenBrowserInactiveEnabled !== nextSettings.unloadWhenBrowserInactiveEnabled) ||
    (changedSettings.discardAfterMinutes !== undefined &&
      previousSettings.discardAfterMinutes !== nextSettings.discardAfterMinutes) ||
    (changedSettings.maxLoadedTabsLimit !== undefined &&
      previousSettings.maxLoadedTabsLimit !== nextSettings.maxLoadedTabsLimit) ||
    (changedSettings.checkPeriodMinutes !== undefined &&
      previousSettings.checkPeriodMinutes !== nextSettings.checkPeriodMinutes) ||
    (changedSettings.recentlyUsedProtectedTabLimit !== undefined &&
      previousSettings.recentlyUsedProtectedTabLimit !== nextSettings.recentlyUsedProtectedTabLimit) ||
    (changedSettings.browserInactiveUnloadAfterMinutes !== undefined &&
      previousSettings.browserInactiveUnloadAfterMinutes !== nextSettings.browserInactiveUnloadAfterMinutes)
  );
};


HiberTab.updateMenuItemSafely = async function updateMenuItemSafely(id, properties) {
  try {
    await browser.menus.update(id, properties);
    return true;
  } catch (_error) {
    HiberTab.requestContextMenuRebuild();
    return false;
  }
};

HiberTab.rebuildContextMenuIfRequested = async function rebuildContextMenuIfRequested(settings = null) {
  if (HiberTab.consumeContextMenuRebuildRequest() !== true) {
    return false;
  }

  await HiberTab.syncContextMenuVisibility(settings || await HiberTab.getSettings());
  return true;
};

HiberTab.syncContextMenuPrivateAccessState = async function syncContextMenuPrivateAccessState(settings = null) {
  const normalized = HiberTab.normalizeSettings(settings || await HiberTab.getSettings());
  if (normalized.showInContextMenu !== true) {
    return false;
  }

  const privateBrowsingAccess = await HiberTab.getPrivateBrowsingAccess();
  const allowed = privateBrowsingAccess.allowed === true;
  if (HiberTab.contextMenuPrivateAccessAllowed === allowed) {
    return false;
  }

  await HiberTab.syncContextMenuVisibility(normalized);
  return true;
};
