"use strict";

HiberTab.MENU = Object.freeze({
  ROOT: "hibertab-root",
  INFO: "hibertab-info",
  SEPARATOR_AFTER_INFO: "hibertab-separator-after-info",
  SEPARATOR_AFTER_UNLOAD_COMMANDS: "hibertab-separator-after-unload-commands",
  SEPARATOR_AFTER_LOADING_COMMANDS: "hibertab-separator-after-loading-commands",
  DISCARD_ALL_EXCEPT_CURRENT: "hibertab-discard-all-except-current",
  DISCARD_ALL_UNPROTECTED_INACTIVE: "hibertab-discard-all-unprotected-inactive",
  DISCARD_INACTIVE_IN_WINDOW: "hibertab-discard-inactive-in-window",
  DISCARD_UNPROTECTED_INACTIVE_IN_WINDOW: "hibertab-discard-unprotected-inactive-in-window",
  DISCARD_AUDIBLE_TABS_IN_WINDOW: "hibertab-discard-audible-tabs-in-window",
  DISCARD_OTHER_WINDOWS: "hibertab-discard-other-windows",
  DISCARD_UNPROTECTED_OTHER_WINDOWS: "hibertab-discard-unprotected-other-windows",
  CLEAR_ALL_TAB_PROTECTIONS: "hibertab-clear-all-tab-protections",
  PROTECT_CURRENT_TAB: "hibertab-protect-current-tab",
  PROTECT_ALL_TABS_IN_WINDOW: "hibertab-protect-all-tabs-in-window",
  LOAD_ALL_TABS_IN_WINDOW: "hibertab-load-all-tabs-in-window",
  CANCEL_TAB_LOADING_IN_WINDOW: "hibertab-cancel-tab-loading-in-window",
  MUTE_AUDIBLE_TABS_IN_WINDOW: "hibertab-mute-audible-tabs-in-window",
  UNMUTE_MUTED_TABS_IN_WINDOW: "hibertab-unmute-muted-tabs-in-window",
  TOGGLE_SKIP_PINNED_TABS: "hibertab-toggle-skip-pinned-tabs",
  TOGGLE_SKIP_AUDIBLE_TABS: "hibertab-toggle-skip-audible-tabs",
  TOGGLE_SKIP_ACTIVE_WINDOW_TABS: "hibertab-toggle-skip-active-window-tabs",
  TOGGLE_SKIP_PRIVATE_TABS: "hibertab-toggle-skip-private-tabs",
  TOGGLE_AUTO_DISCARD_ENABLED: "hibertab-toggle-auto-discard-enabled",
  TOGGLE_LOADED_TABS_LIMITER: "hibertab-toggle-loaded-tabs-limiter",
  TOGGLE_RECENTLY_USED_TABS_PROTECTION: "hibertab-toggle-recently-used-tabs-protection",
  TOGGLE_MINIMIZED_WINDOW_UNLOAD: "hibertab-toggle-minimized-window-unload",
  TOGGLE_BROWSER_INACTIVE_UNLOAD: "hibertab-toggle-browser-inactive-unload",
  TIME_ROOT: "hibertab-time-root",
  TIME_SEPARATOR_AFTER_ENABLED: "hibertab-time-separator-after-enabled",
  MAX_LOADED_TABS_ROOT: "hibertab-max-loaded-tabs-root",
  MAX_LOADED_TABS_SEPARATOR_AFTER_ENABLED: "hibertab-max-loaded-tabs-separator-after-enabled",
  CHECK_PERIOD_ROOT: "hibertab-check-period-root",
  BROWSER_INACTIVE_TIME_ROOT: "hibertab-browser-inactive-time-root",
  BROWSER_INACTIVE_TIME_SEPARATOR_AFTER_ENABLED: "hibertab-browser-inactive-time-separator-after-enabled",
  RECENTLY_USED_PROTECTED_TABS_ROOT: "hibertab-recently-used-protected-tabs-root",
  RECENTLY_USED_PROTECTED_TABS_SEPARATOR_AFTER_ENABLED: "hibertab-recently-used-protected-tabs-separator-after-enabled",
  SEPARATOR_BEFORE_SETTINGS: "hibertab-separator-before-settings",
  SETTINGS_ROOT: "hibertab-settings-root",
  SETTINGS_SEPARATOR_AFTER_UNLOADING: "hibertab-settings-separator-after-unloading",
  SETTINGS_SEPARATOR_AFTER_PROTECTION: "hibertab-settings-separator-after-protection",
  SETTINGS_SEPARATOR_BEFORE_OPEN_OPTIONS: "hibertab-settings-separator-before-open-options",
  OPEN_OPTIONS_PAGE: "hibertab-open-options-page"
});

HiberTab.TIME_MENU_PREFIX = "hibertab-time-";

HiberTab.getTimeMenuId = function getTimeMenuId(minutes) {
  return `${HiberTab.TIME_MENU_PREFIX}${minutes}`;
};

HiberTab.getMinutesFromTimeMenuId = function getMinutesFromTimeMenuId(menuItemId) {
  if (typeof menuItemId !== "string" || !menuItemId.startsWith(HiberTab.TIME_MENU_PREFIX)) {
    return null;
  }

  const minutes = Number(menuItemId.slice(HiberTab.TIME_MENU_PREFIX.length));
  if (!HiberTab.DISCARD_TIME_VALUES.includes(minutes)) {
    return null;
  }

  return minutes;
};

HiberTab.LOADED_TABS_LIMIT_MENU_PREFIX = "hibertab-loaded-tabs-limit-";

HiberTab.getLoadedTabsLimitMenuId = function getLoadedTabsLimitMenuId(limit) {
  return `${HiberTab.LOADED_TABS_LIMIT_MENU_PREFIX}${limit}`;
};

HiberTab.getLimitFromLoadedTabsLimitMenuId = function getLimitFromLoadedTabsLimitMenuId(menuItemId) {
  if (typeof menuItemId !== "string" || !menuItemId.startsWith(HiberTab.LOADED_TABS_LIMIT_MENU_PREFIX)) {
    return null;
  }

  const limit = Number(menuItemId.slice(HiberTab.LOADED_TABS_LIMIT_MENU_PREFIX.length));
  if (!HiberTab.LOADED_TABS_LIMIT_VALUES.includes(limit)) {
    return null;
  }

  return limit;
};

HiberTab.CHECK_PERIOD_MENU_PREFIX = "hibertab-check-period-";

HiberTab.getCheckPeriodMenuId = function getCheckPeriodMenuId(minutes) {
  return `${HiberTab.CHECK_PERIOD_MENU_PREFIX}${minutes}`;
};

HiberTab.getMinutesFromCheckPeriodMenuId = function getMinutesFromCheckPeriodMenuId(menuItemId) {
  if (typeof menuItemId !== "string" || !menuItemId.startsWith(HiberTab.CHECK_PERIOD_MENU_PREFIX)) {
    return null;
  }

  const minutes = Number(menuItemId.slice(HiberTab.CHECK_PERIOD_MENU_PREFIX.length));
  if (!HiberTab.CHECK_PERIOD_VALUES.includes(minutes)) {
    return null;
  }

  return minutes;
};


HiberTab.RECENTLY_USED_PROTECTED_TABS_MENU_PREFIX = "hibertab-recently-used-protected-tabs-";

HiberTab.getRecentlyUsedProtectedTabsMenuId = function getRecentlyUsedProtectedTabsMenuId(limit) {
  return `${HiberTab.RECENTLY_USED_PROTECTED_TABS_MENU_PREFIX}${limit}`;
};

HiberTab.getLimitFromRecentlyUsedProtectedTabsMenuId = function getLimitFromRecentlyUsedProtectedTabsMenuId(menuItemId) {
  if (typeof menuItemId !== "string" || !menuItemId.startsWith(HiberTab.RECENTLY_USED_PROTECTED_TABS_MENU_PREFIX)) {
    return null;
  }

  const limit = Number(menuItemId.slice(HiberTab.RECENTLY_USED_PROTECTED_TABS_MENU_PREFIX.length));
  if (!HiberTab.RECENTLY_USED_PROTECTED_TAB_LIMIT_VALUES.includes(limit)) {
    return null;
  }

  return limit;
};


HiberTab.BROWSER_INACTIVE_TIME_MENU_PREFIX = "hibertab-browser-inactive-time-";

HiberTab.getBrowserInactiveTimeMenuId = function getBrowserInactiveTimeMenuId(minutes) {
  return `${HiberTab.BROWSER_INACTIVE_TIME_MENU_PREFIX}${minutes}`;
};

HiberTab.getMinutesFromBrowserInactiveTimeMenuId = function getMinutesFromBrowserInactiveTimeMenuId(menuItemId) {
  if (typeof menuItemId !== "string" || !menuItemId.startsWith(HiberTab.BROWSER_INACTIVE_TIME_MENU_PREFIX)) {
    return null;
  }

  const minutes = Number(menuItemId.slice(HiberTab.BROWSER_INACTIVE_TIME_MENU_PREFIX.length));
  if (!HiberTab.DISCARD_TIME_VALUES.includes(minutes)) {
    return null;
  }

  return minutes;
};
