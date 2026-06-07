"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.createContextMenus = async function createContextMenus(settings = null) {
  await HiberTab.ensureI18nLoaded();
  const normalized = HiberTab.normalizeSettings(settings || await HiberTab.getSettings());
  const infoTitle = await HiberTab.buildContextMenuInfoTitle(normalized);
  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("extensionName", "HiberTab"),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.INFO,
    parentId: HiberTab.MENU.ROOT,
    title: infoTitle,
    contexts: ["tab"],
    enabled: false
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.SEPARATOR_AFTER_INFO,
    parentId: HiberTab.MENU.ROOT,
    contexts: ["tab"],
    type: "separator"
  });

  await HiberTab.createUnloadCommandMenuItems();

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.SEPARATOR_AFTER_UNLOAD_COMMANDS,
    parentId: HiberTab.MENU.ROOT,
    contexts: ["tab"],
    type: "separator"
  });

  await HiberTab.createLoadCommandMenuItems();

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.SEPARATOR_AFTER_LOADING_COMMANDS,
    parentId: HiberTab.MENU.ROOT,
    contexts: ["tab"],
    type: "separator"
  });

  await HiberTab.createProtectionCommandMenuItems();

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.SEPARATOR_BEFORE_SETTINGS,
    parentId: HiberTab.MENU.ROOT,
    contexts: ["tab"],
    type: "separator"
  });

  await HiberTab.createSettingsSubmenu(normalized);
  const activeTab = await HiberTab.getActiveCurrentWindowTab();
  await HiberTab.updateContextMenuProtectionCommandState(activeTab);
  await HiberTab.updateContextMenuLoadCommandState(activeTab);
};

HiberTab.createUnloadCommandMenuItems = async function createUnloadCommandMenuItems() {
  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.DISCARD_ALL_EXCEPT_CURRENT,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextDiscardAllInactive", "Unload all inactive tabs"),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.DISCARD_ALL_UNPROTECTED_INACTIVE,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextDiscardAllUnprotectedInactive", "Unload all inactive unprotected tabs"),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.DISCARD_INACTIVE_IN_WINDOW,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextDiscardInactiveInWindow", "Unload inactive tabs in this window"),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.DISCARD_UNPROTECTED_INACTIVE_IN_WINDOW,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextDiscardUnprotectedInactiveInWindow", "Unload inactive unprotected tabs in this window"),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.DISCARD_AUDIBLE_TABS_IN_WINDOW,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextDiscardAudibleTabsInWindow", "Unload audible tabs in this window"),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.DISCARD_OTHER_WINDOWS,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextDiscardOtherWindows", "Unload inactive tabs in other windows"),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.DISCARD_UNPROTECTED_OTHER_WINDOWS,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextDiscardUnprotectedOtherWindows", "Unload inactive unprotected tabs in other windows"),
    contexts: ["tab"]
  });
};

HiberTab.createLoadCommandMenuItems = async function createLoadCommandMenuItems() {
  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.LOAD_ALL_TABS_IN_WINDOW,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextLoadAllTabsInWindow", "Load all tabs in this window"),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.CANCEL_TAB_LOADING_IN_WINDOW,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextCancelTabLoadingInWindow", "Cancel tab loading in this window"),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.MUTE_AUDIBLE_TABS_IN_WINDOW,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextMuteAudibleTabsInWindow", "Mute audible tabs in this window"),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.UNMUTE_MUTED_TABS_IN_WINDOW,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextUnmuteMutedTabsInWindow", "Unmute muted tabs in this window"),
    contexts: ["tab"]
  });
};

HiberTab.createProtectionCommandMenuItems = async function createProtectionCommandMenuItems() {
  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.PROTECT_CURRENT_TAB,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("currentTabProtection", "Do not unload this tab"),
    contexts: ["tab"],
    type: "checkbox",
    checked: false
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.PROTECT_ALL_TABS_IN_WINDOW,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("windowTabsProtection", "Do not unload tabs in this window"),
    contexts: ["tab"],
    type: "checkbox",
    checked: false
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.CLEAR_ALL_TAB_PROTECTIONS,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("contextClearAllProtections", "Clear unload protection from all tabs"),
    contexts: ["tab"]
  });
};

HiberTab.createSettingsSubmenu = async function createSettingsSubmenu(normalized) {
  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.SETTINGS_ROOT,
    parentId: HiberTab.MENU.ROOT,
    title: HiberTab.i18nOr("settingsTab", "Settings"),
    contexts: ["tab"]
  });

  await HiberTab.createEnabledValueSubmenu({
    rootId: HiberTab.MENU.TIME_ROOT,
    toggleId: HiberTab.MENU.TOGGLE_AUTO_DISCARD_ENABLED,
    separatorId: HiberTab.MENU.TIME_SEPARATOR_AFTER_ENABLED,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    label: HiberTab.i18nOr("autoDiscardByTime", "Automatic unloading by time"),
    selectedTitle: HiberTab.getOptionMenuTitle(HiberTab.getOptionByValue(HiberTab.DISCARD_TIME_OPTIONS, normalized.discardAfterMinutes)),
    enabledChecked: normalized.autoDiscardEnabled === true,
    options: HiberTab.DISCARD_TIME_OPTIONS,
    selectedValue: normalized.discardAfterMinutes,
    getMenuId: HiberTab.getTimeMenuId
  });

  await HiberTab.createEnabledValueSubmenu({
    rootId: HiberTab.MENU.MAX_LOADED_TABS_ROOT,
    toggleId: HiberTab.MENU.TOGGLE_LOADED_TABS_LIMITER,
    separatorId: HiberTab.MENU.MAX_LOADED_TABS_SEPARATOR_AFTER_ENABLED,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    label: HiberTab.i18nOr("memoryTabsLimitSection", "Tabs in memory limit"),
    selectedTitle: HiberTab.getOptionMenuTitle(HiberTab.getOptionByValue(HiberTab.LOADED_TABS_LIMIT_OPTIONS, normalized.maxLoadedTabsLimit)),
    enabledChecked: normalized.loadedTabsLimiterEnabled === true,
    options: HiberTab.LOADED_TABS_LIMIT_OPTIONS,
    selectedValue: normalized.maxLoadedTabsLimit,
    getMenuId: HiberTab.getLoadedTabsLimitMenuId
  });

  await HiberTab.createEnabledValueSubmenu({
    rootId: HiberTab.MENU.BROWSER_INACTIVE_TIME_ROOT,
    toggleId: HiberTab.MENU.TOGGLE_BROWSER_INACTIVE_UNLOAD,
    separatorId: HiberTab.MENU.BROWSER_INACTIVE_TIME_SEPARATOR_AFTER_ENABLED,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    label: HiberTab.i18nOr("unloadWhenBrowserInactive", "Unload when browser is not focused"),
    selectedTitle: HiberTab.getOptionMenuTitle(HiberTab.getOptionByValue(HiberTab.DISCARD_TIME_OPTIONS, normalized.browserInactiveUnloadAfterMinutes)),
    enabledChecked: normalized.unloadWhenBrowserInactiveEnabled === true,
    options: HiberTab.DISCARD_TIME_OPTIONS,
    selectedValue: normalized.browserInactiveUnloadAfterMinutes,
    getMenuId: HiberTab.getBrowserInactiveTimeMenuId
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.TOGGLE_MINIMIZED_WINDOW_UNLOAD,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    title: HiberTab.i18nOr("unloadMinimizedWindowInactiveTabs", "Unload in minimized windows"),
    contexts: ["tab"],
    type: "checkbox",
    checked: normalized.unloadMinimizedWindowInactiveTabsEnabled
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.SETTINGS_SEPARATOR_AFTER_UNLOADING,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    contexts: ["tab"],
    type: "separator"
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.TOGGLE_SKIP_PINNED_TABS,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    title: HiberTab.i18nOr("skipPinnedTabs", "Do not unload pinned tabs"),
    contexts: ["tab"],
    type: "checkbox",
    checked: normalized.skipPinnedTabs
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.TOGGLE_SKIP_AUDIBLE_TABS,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    title: HiberTab.i18nOr("skipAudibleTabs", "Do not unload tabs with audio"),
    contexts: ["tab"],
    type: "checkbox",
    checked: normalized.skipAudibleTabs
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.TOGGLE_SKIP_ACTIVE_WINDOW_TABS,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    title: HiberTab.i18nOr("skipActiveWindowTabs", "Do not unload tabs in the active window"),
    contexts: ["tab"],
    type: "checkbox",
    checked: normalized.skipActiveWindowTabs
  });

  await HiberTab.createEnabledValueSubmenu({
    rootId: HiberTab.MENU.RECENTLY_USED_PROTECTED_TABS_ROOT,
    toggleId: HiberTab.MENU.TOGGLE_RECENTLY_USED_TABS_PROTECTION,
    separatorId: HiberTab.MENU.RECENTLY_USED_PROTECTED_TABS_SEPARATOR_AFTER_ENABLED,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    label: HiberTab.i18nOr("protectRecentlyUsedTabs", "Do not unload recently used tabs"),
    selectedTitle: String(normalized.recentlyUsedProtectedTabLimit),
    enabledChecked: normalized.recentlyUsedTabsProtectionEnabled === true,
    options: HiberTab.RECENTLY_USED_PROTECTED_TAB_LIMIT_OPTIONS,
    selectedValue: normalized.recentlyUsedProtectedTabLimit,
    getMenuId: HiberTab.getRecentlyUsedProtectedTabsMenuId
  });

  const privateBrowsingAccess = await HiberTab.getPrivateBrowsingAccess();
  if (privateBrowsingAccess.allowed === true) {
    await HiberTab.createMenuItemSafely({
      id: HiberTab.MENU.TOGGLE_SKIP_PRIVATE_TABS,
      parentId: HiberTab.MENU.SETTINGS_ROOT,
      title: HiberTab.i18nOr("skipPrivateTabs", "Do not unload private tabs"),
      contexts: ["tab"],
      type: "checkbox",
      checked: normalized.allowPrivateTabs !== true
    });
  }

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.SETTINGS_SEPARATOR_AFTER_PROTECTION,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    contexts: ["tab"],
    type: "separator"
  });

  await HiberTab.createOptionRadioRoot({
    id: HiberTab.MENU.CHECK_PERIOD_ROOT,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    label: HiberTab.i18nOr("checkPeriodMinutes", "Tab check frequency"),
    selectedTitle: HiberTab.getOptionMenuTitle(HiberTab.getOptionByValue(HiberTab.CHECK_PERIOD_OPTIONS, normalized.checkPeriodMinutes)),
    enabled: true
  });

  for (const option of HiberTab.CHECK_PERIOD_OPTIONS) {
    await HiberTab.createMenuItemSafely({
      id: HiberTab.getCheckPeriodMenuId(option.value),
      parentId: HiberTab.MENU.CHECK_PERIOD_ROOT,
      title: HiberTab.getOptionMenuTitle(option),
      contexts: ["tab"],
      type: "radio",
      checked: option.value === normalized.checkPeriodMinutes
    });
  }

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.SETTINGS_SEPARATOR_BEFORE_OPEN_OPTIONS,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    contexts: ["tab"],
    type: "separator"
  });

  await HiberTab.createMenuItemSafely({
    id: HiberTab.MENU.OPEN_OPTIONS_PAGE,
    parentId: HiberTab.MENU.SETTINGS_ROOT,
    title: HiberTab.i18nOr("openFullSettings", "Open full settings"),
    contexts: ["tab"]
  });
};

HiberTab.createEnabledValueSubmenu = async function createEnabledValueSubmenu({
  rootId,
  toggleId,
  separatorId,
  parentId,
  label,
  selectedTitle,
  enabledChecked,
  options,
  selectedValue,
  getMenuId
}) {
  await HiberTab.createOptionRadioRoot({
    id: rootId,
    parentId,
    label,
    selectedTitle,
    enabled: true
  });

  await HiberTab.createMenuItemSafely({
    id: toggleId,
    parentId: rootId,
    title: HiberTab.getContextSettingToggleActionTitle(enabledChecked === true),
    contexts: ["tab"]
  });

  await HiberTab.createMenuItemSafely({
    id: separatorId,
    parentId: rootId,
    contexts: ["tab"],
    type: "separator"
  });

  for (const option of options) {
    await HiberTab.createMenuItemSafely({
      id: getMenuId(option.value),
      parentId: rootId,
      title: HiberTab.getOptionMenuTitle(option),
      contexts: ["tab"],
      type: "radio",
      checked: option.value === selectedValue
    });
  }
};


HiberTab.getContextSettingToggleActionTitle = function getContextSettingToggleActionTitle(isEnabled) {
  return isEnabled === true
    ? HiberTab.i18nOr("contextSettingTurnOff", "Turn off")
    : HiberTab.i18nOr("contextSettingTurnOn", "Turn on");
};

HiberTab.createOptionRadioRoot = async function createOptionRadioRoot({ id, parentId, label, selectedTitle, enabled }) {
  await HiberTab.createMenuItemSafely({
    id,
    parentId,
    title: HiberTab.formatLabelWithValue(label, selectedTitle),
    contexts: ["tab"],
    enabled
  });
};

HiberTab.syncContextMenuVisibility = async function syncContextMenuVisibility(settings = null) {
  const normalized = HiberTab.normalizeSettings(settings || await HiberTab.getSettings());

  HiberTab.resetContextMenuCommandState();
  await browser.menus.removeAll();

  if (normalized.showInContextMenu !== true) {
    HiberTab.contextMenuPrivateAccessAllowed = null;
    return { visible: false };
  }

  const privateBrowsingAccess = await HiberTab.getPrivateBrowsingAccess();
  HiberTab.contextMenuPrivateAccessAllowed = privateBrowsingAccess.allowed === true;

  await HiberTab.createContextMenus(normalized);
  return { visible: true };
};

HiberTab.createMenuItemSafely = function createMenuItemSafely(properties) {
  return new Promise((resolve, reject) => {
    try {
      browser.menus.create(properties, () => {
        const lastError = browser.runtime && browser.runtime.lastError;
        if (lastError) {
          reject(new Error(lastError.message || String(lastError)));
          return;
        }

        resolve();
      });
    } catch (error) {
      reject(error);
    }
  }).catch((error) => {
    HiberTab.requestContextMenuRebuild();
    throw error;
  });
};
