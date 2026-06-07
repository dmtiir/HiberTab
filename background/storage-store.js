"use strict";

HiberTab.applyPrivateBrowsingAccessToSettings = async function applyPrivateBrowsingAccessToSettings(settings, persist = false) {
  const normalized = HiberTab.normalizeSettings(settings);
  if (normalized.allowPrivateTabs !== true) {
    return normalized;
  }

  const privateBrowsingAccess = await HiberTab.getPrivateBrowsingAccess();
  if (privateBrowsingAccess.allowed === true) {
    return normalized;
  }

  if (persist === true) {
    await browser.storage.local.set({ allowPrivateTabs: false });
  }

  return {
    ...normalized,
    allowPrivateTabs: false
  };
};

// getSettings() normalizes settings and may persist a private-access safety correction.
// If private-window access is denied, allowPrivateTabs is forced back to false.
HiberTab.getSettings = async function getSettings() {
  const raw = await browser.storage.local.get(HiberTab.SETTING_KEYS);
  return HiberTab.applyPrivateBrowsingAccessToSettings(HiberTab.normalizeSettings(raw), true);
};

HiberTab.setSettings = async function setSettings(partialSettings) {
  const current = await HiberTab.getSettings();
  const next = await HiberTab.applyPrivateBrowsingAccessToSettings(
    HiberTab.normalizeSettings({ ...current, ...partialSettings }),
    true
  );

  await browser.storage.local.set({
    autoDiscardEnabled: next.autoDiscardEnabled,
    discardAfterMinutes: next.discardAfterMinutes,
    checkPeriodMinutes: next.checkPeriodMinutes,
    loadedTabsLimiterEnabled: next.loadedTabsLimiterEnabled,
    maxLoadedTabsLimit: next.maxLoadedTabsLimit,
    unloadMinimizedWindowInactiveTabsEnabled: next.unloadMinimizedWindowInactiveTabsEnabled,
    unloadWhenBrowserInactiveEnabled: next.unloadWhenBrowserInactiveEnabled,
    browserInactiveUnloadAfterMinutes: next.browserInactiveUnloadAfterMinutes,
    autoLoadFocusedWindowTabsEnabled: next.autoLoadFocusedWindowTabsEnabled,
    tabLoadingSpeedProfile: next.tabLoadingSpeedProfile,
    skipPinnedTabs: next.skipPinnedTabs,
    skipAudibleTabs: next.skipAudibleTabs,
    skipActiveWindowTabs: next.skipActiveWindowTabs,
    recentlyUsedTabsProtectionEnabled: next.recentlyUsedTabsProtectionEnabled,
    recentlyUsedProtectedTabLimit: next.recentlyUsedProtectedTabLimit,
    allowPrivateTabs: next.allowPrivateTabs,
    showInContextMenu: next.showInContextMenu
  });
};

HiberTab.getSessionState = async function getSessionState() {
  HiberTab.ensureSessionStorageAvailable();

  const raw = await browser.storage.session.get(HiberTab.SESSION_KEYS);
  return {
    sessionInitialized: raw.sessionInitialized === true,
    inactiveSinceByTabId: HiberTab.isPlainObject(raw.inactiveSinceByTabId) ? raw.inactiveSinceByTabId : {},
    lastSelectedAtByTabId: HiberTab.isPlainObject(raw.lastSelectedAtByTabId) ? raw.lastSelectedAtByTabId : {},
    browserInactiveSince: typeof raw.browserInactiveSince === "number" ? raw.browserInactiveSince : null,
    protectedTabIds: HiberTab.isPlainObject(raw.protectedTabIds) ? raw.protectedTabIds : {},
    activeTabByWindowId: HiberTab.isPlainObject(raw.activeTabByWindowId) ? raw.activeTabByWindowId : {},
    browserRejectedTabIds: HiberTab.isPlainObject(raw.browserRejectedTabIds) ? raw.browserRejectedTabIds : {},
    extensionMutedTabIds: HiberTab.isPlainObject(raw.extensionMutedTabIds) ? raw.extensionMutedTabIds : {}
  };
};

HiberTab.setSessionState = async function setSessionState(state) {
  HiberTab.ensureSessionStorageAvailable();

  await browser.storage.session.set({
    sessionInitialized: true,
    inactiveSinceByTabId: state.inactiveSinceByTabId || {},
    lastSelectedAtByTabId: state.lastSelectedAtByTabId || {},
    browserInactiveSince: typeof state.browserInactiveSince === "number" ? state.browserInactiveSince : null,
    protectedTabIds: state.protectedTabIds || {},
    activeTabByWindowId: state.activeTabByWindowId || {},
    browserRejectedTabIds: state.browserRejectedTabIds || {},
    extensionMutedTabIds: state.extensionMutedTabIds || {}
  });
};

HiberTab.ensureSessionStorageAvailable = function ensureSessionStorageAvailable() {
  if (!browser.storage || !browser.storage.session) {
    throw new Error("browser.storage.session is required for session-only tab state.");
  }
};
