"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.VERSION = "1.0.0";

HiberTab.MIN_LOADED_TABS_LIMIT = 1;
HiberTab.MAX_LOADED_TABS_LIMIT = 9999;
HiberTab.DEFAULT_RECENTLY_USED_PROTECTED_TAB_LIMIT = 3;
HiberTab.TAB_LOADING_SPEED_FAST = "fast";
HiberTab.TAB_LOADING_SPEED_SLOW = "slow";
HiberTab.TAB_LOADING_SPEED_PROFILE_VALUES = Object.freeze([
  HiberTab.TAB_LOADING_SPEED_FAST,
  HiberTab.TAB_LOADING_SPEED_SLOW
]);

HiberTab.DEFAULT_SETTINGS = Object.freeze({
  autoDiscardEnabled: true,
  discardAfterMinutes: 30,
  checkPeriodMinutes: 5,
  loadedTabsLimiterEnabled: false,
  maxLoadedTabsLimit: 100,
  unloadMinimizedWindowInactiveTabsEnabled: false,
  unloadWhenBrowserInactiveEnabled: false,
  browserInactiveUnloadAfterMinutes: 10,
  autoLoadFocusedWindowTabsEnabled: false,
  tabLoadingSpeedProfile: HiberTab.TAB_LOADING_SPEED_FAST,
  skipPinnedTabs: true,
  skipAudibleTabs: true,
  skipActiveWindowTabs: false,
  recentlyUsedTabsProtectionEnabled: false,
  recentlyUsedProtectedTabLimit: HiberTab.DEFAULT_RECENTLY_USED_PROTECTED_TAB_LIMIT,
  allowPrivateTabs: false,
  showInContextMenu: true
});



HiberTab.SETTING_KEYS = Object.freeze(Object.keys(HiberTab.DEFAULT_SETTINGS));


HiberTab.CHECK_ALARM_NAME = "hibertab-check";
HiberTab.AUTO_LOAD_FOCUSED_WINDOW_ALARM_NAME = "hibertab-auto-load-focused-window";

HiberTab.SESSION_KEYS = Object.freeze([
  "sessionInitialized",
  "inactiveSinceByTabId",
  "lastSelectedAtByTabId",
  "browserInactiveSince",
  "protectedTabIds",
  "activeTabByWindowId",
  "browserRejectedTabIds",
  "extensionMutedTabIds"
]);

HiberTab.normalizeSettings = function normalizeSettings(raw) {
  const source = raw && typeof raw === "object" ? raw : {};

  return {
    autoDiscardEnabled: typeof source.autoDiscardEnabled === "boolean"
      ? source.autoDiscardEnabled
      : HiberTab.DEFAULT_SETTINGS.autoDiscardEnabled,
    discardAfterMinutes: HiberTab.sanitizeDiscardAfterMinutes(source.discardAfterMinutes),
    checkPeriodMinutes: HiberTab.sanitizeCheckPeriod(source.checkPeriodMinutes),
    loadedTabsLimiterEnabled: typeof source.loadedTabsLimiterEnabled === "boolean"
      ? source.loadedTabsLimiterEnabled
      : HiberTab.DEFAULT_SETTINGS.loadedTabsLimiterEnabled,
    maxLoadedTabsLimit: HiberTab.sanitizeMaxLoadedTabsLimit(source.maxLoadedTabsLimit),
    unloadMinimizedWindowInactiveTabsEnabled: typeof source.unloadMinimizedWindowInactiveTabsEnabled === "boolean"
      ? source.unloadMinimizedWindowInactiveTabsEnabled
      : HiberTab.DEFAULT_SETTINGS.unloadMinimizedWindowInactiveTabsEnabled,
    unloadWhenBrowserInactiveEnabled: typeof source.unloadWhenBrowserInactiveEnabled === "boolean"
      ? source.unloadWhenBrowserInactiveEnabled
      : HiberTab.DEFAULT_SETTINGS.unloadWhenBrowserInactiveEnabled,
    browserInactiveUnloadAfterMinutes: HiberTab.sanitizeBrowserInactiveUnloadAfterMinutes(source.browserInactiveUnloadAfterMinutes),
    autoLoadFocusedWindowTabsEnabled: typeof source.autoLoadFocusedWindowTabsEnabled === "boolean"
      ? source.autoLoadFocusedWindowTabsEnabled
      : HiberTab.DEFAULT_SETTINGS.autoLoadFocusedWindowTabsEnabled,
    tabLoadingSpeedProfile: HiberTab.sanitizeTabLoadingSpeedProfile(source.tabLoadingSpeedProfile),
    skipPinnedTabs: typeof source.skipPinnedTabs === "boolean"
      ? source.skipPinnedTabs
      : HiberTab.DEFAULT_SETTINGS.skipPinnedTabs,
    skipAudibleTabs: typeof source.skipAudibleTabs === "boolean"
      ? source.skipAudibleTabs
      : HiberTab.DEFAULT_SETTINGS.skipAudibleTabs,
    skipActiveWindowTabs: typeof source.skipActiveWindowTabs === "boolean"
      ? source.skipActiveWindowTabs
      : HiberTab.DEFAULT_SETTINGS.skipActiveWindowTabs,
    recentlyUsedTabsProtectionEnabled: typeof source.recentlyUsedTabsProtectionEnabled === "boolean"
      ? source.recentlyUsedTabsProtectionEnabled
      : HiberTab.DEFAULT_SETTINGS.recentlyUsedTabsProtectionEnabled,
    recentlyUsedProtectedTabLimit: HiberTab.sanitizeRecentlyUsedProtectedTabLimit(source.recentlyUsedProtectedTabLimit),
    allowPrivateTabs: typeof source.allowPrivateTabs === "boolean"
      ? source.allowPrivateTabs
      : HiberTab.DEFAULT_SETTINGS.allowPrivateTabs,
    showInContextMenu: typeof source.showInContextMenu === "boolean"
      ? source.showInContextMenu
      : HiberTab.DEFAULT_SETTINGS.showInContextMenu
  };
};

HiberTab.filterSettings = function filterSettings(raw) {
  if (!raw || typeof raw !== "object") {
    return {};
  }

  const result = {};

  if (typeof raw.autoDiscardEnabled === "boolean") {
    result.autoDiscardEnabled = raw.autoDiscardEnabled;
  }

  if (raw.discardAfterMinutes !== undefined) {
    result.discardAfterMinutes = HiberTab.sanitizeDiscardAfterMinutes(raw.discardAfterMinutes);
  }

  if (raw.checkPeriodMinutes !== undefined) {
    result.checkPeriodMinutes = HiberTab.sanitizeCheckPeriod(raw.checkPeriodMinutes);
  }

  if (typeof raw.loadedTabsLimiterEnabled === "boolean") {
    result.loadedTabsLimiterEnabled = raw.loadedTabsLimiterEnabled;
  }

  if (raw.maxLoadedTabsLimit !== undefined) {
    result.maxLoadedTabsLimit = HiberTab.sanitizeMaxLoadedTabsLimit(raw.maxLoadedTabsLimit);
  }

  if (typeof raw.unloadMinimizedWindowInactiveTabsEnabled === "boolean") {
    result.unloadMinimizedWindowInactiveTabsEnabled = raw.unloadMinimizedWindowInactiveTabsEnabled;
  }

  if (typeof raw.unloadWhenBrowserInactiveEnabled === "boolean") {
    result.unloadWhenBrowserInactiveEnabled = raw.unloadWhenBrowserInactiveEnabled;
  }

  if (raw.browserInactiveUnloadAfterMinutes !== undefined) {
    result.browserInactiveUnloadAfterMinutes = HiberTab.sanitizeBrowserInactiveUnloadAfterMinutes(raw.browserInactiveUnloadAfterMinutes);
  }

  if (typeof raw.autoLoadFocusedWindowTabsEnabled === "boolean") {
    result.autoLoadFocusedWindowTabsEnabled = raw.autoLoadFocusedWindowTabsEnabled;
  }

  if (raw.tabLoadingSpeedProfile !== undefined) {
    result.tabLoadingSpeedProfile = HiberTab.sanitizeTabLoadingSpeedProfile(raw.tabLoadingSpeedProfile);
  }

  if (typeof raw.skipPinnedTabs === "boolean") {
    result.skipPinnedTabs = raw.skipPinnedTabs;
  }

  if (typeof raw.skipAudibleTabs === "boolean") {
    result.skipAudibleTabs = raw.skipAudibleTabs;
  }

  if (typeof raw.skipActiveWindowTabs === "boolean") {
    result.skipActiveWindowTabs = raw.skipActiveWindowTabs;
  }

  if (typeof raw.recentlyUsedTabsProtectionEnabled === "boolean") {
    result.recentlyUsedTabsProtectionEnabled = raw.recentlyUsedTabsProtectionEnabled;
  }

  if (raw.recentlyUsedProtectedTabLimit !== undefined) {
    result.recentlyUsedProtectedTabLimit = HiberTab.sanitizeRecentlyUsedProtectedTabLimit(raw.recentlyUsedProtectedTabLimit);
  }

  if (typeof raw.allowPrivateTabs === "boolean") {
    result.allowPrivateTabs = raw.allowPrivateTabs;
  }

  if (typeof raw.showInContextMenu === "boolean") {
    result.showInContextMenu = raw.showInContextMenu;
  }

  return result;
};

HiberTab.sanitizeTabLoadingSpeedProfile = function sanitizeTabLoadingSpeedProfile(value) {
  if (typeof value === "string" && HiberTab.TAB_LOADING_SPEED_PROFILE_VALUES.includes(value)) {
    return value;
  }

  return HiberTab.DEFAULT_SETTINGS.tabLoadingSpeedProfile;
};

HiberTab.sanitizeDiscardAfterMinutes = function sanitizeDiscardAfterMinutes(value) {
  const numeric = Number(value);
  if (HiberTab.DISCARD_TIME_VALUES.includes(numeric)) {
    return numeric;
  }

  return HiberTab.DEFAULT_SETTINGS.discardAfterMinutes;
};

HiberTab.sanitizeCheckPeriod = function sanitizeCheckPeriod(value) {
  const numeric = Number(value);
  if (HiberTab.CHECK_PERIOD_VALUES.includes(numeric)) {
    return numeric;
  }

  return HiberTab.DEFAULT_SETTINGS.checkPeriodMinutes;
};

HiberTab.sanitizeBrowserInactiveUnloadAfterMinutes = function sanitizeBrowserInactiveUnloadAfterMinutes(value) {
  const numeric = Number(value);
  if (HiberTab.DISCARD_TIME_VALUES.includes(numeric)) {
    return numeric;
  }

  return HiberTab.DEFAULT_SETTINGS.browserInactiveUnloadAfterMinutes;
};

HiberTab.sanitizeRecentlyUsedProtectedTabLimit = function sanitizeRecentlyUsedProtectedTabLimit(value) {
  const numeric = Number(value);
  if (HiberTab.RECENTLY_USED_PROTECTED_TAB_LIMIT_VALUES.includes(numeric)) {
    return numeric;
  }

  return HiberTab.DEFAULT_SETTINGS.recentlyUsedProtectedTabLimit;
};

HiberTab.sanitizeMaxLoadedTabsLimit = function sanitizeMaxLoadedTabsLimit(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return HiberTab.DEFAULT_SETTINGS.maxLoadedTabsLimit;
  }

  const integer = Math.trunc(numeric);
  if (integer < HiberTab.MIN_LOADED_TABS_LIMIT) {
    return HiberTab.MIN_LOADED_TABS_LIMIT;
  }

  if (integer > HiberTab.MAX_LOADED_TABS_LIMIT) {
    return HiberTab.MAX_LOADED_TABS_LIMIT;
  }

  return integer;
};


HiberTab.isAutomaticWorkEnabled = function isAutomaticWorkEnabled(settings) {
  const normalized = HiberTab.normalizeSettings(settings);
  return normalized.autoDiscardEnabled === true ||
    normalized.loadedTabsLimiterEnabled === true ||
    normalized.unloadMinimizedWindowInactiveTabsEnabled === true ||
    normalized.unloadWhenBrowserInactiveEnabled === true;
};

HiberTab.isSessionTrackingEnabled = function isSessionTrackingEnabled(settings) {
  const normalized = HiberTab.normalizeSettings(settings);
  return HiberTab.isAutomaticWorkEnabled(normalized) ||
    normalized.recentlyUsedTabsProtectionEnabled === true ||
    normalized.unloadWhenBrowserInactiveEnabled === true;
};

HiberTab.isPlainObject = function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
};

