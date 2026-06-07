"use strict";

HiberTab.COMMON_SETTINGS_CONTROL_BINDINGS = Object.freeze([
  Object.freeze({ nodeKey: "autoDiscardEnabled", settingKey: "autoDiscardEnabled", control: "checked" }),
  Object.freeze({ nodeKey: "loadedTabsLimiterEnabled", settingKey: "loadedTabsLimiterEnabled", control: "checked" }),
  Object.freeze({ nodeKey: "discardAfterMinutes", settingKey: "discardAfterMinutes", control: "numberValue" }),
  Object.freeze({ nodeKey: "checkPeriodMinutes", settingKey: "checkPeriodMinutes", control: "numberValue" }),
  Object.freeze({ nodeKey: "unloadMinimizedWindowInactiveTabsEnabled", settingKey: "unloadMinimizedWindowInactiveTabsEnabled", control: "checked" }),
  Object.freeze({ nodeKey: "unloadWhenBrowserInactiveEnabled", settingKey: "unloadWhenBrowserInactiveEnabled", control: "checked" }),
  Object.freeze({ nodeKey: "browserInactiveUnloadAfterMinutes", settingKey: "browserInactiveUnloadAfterMinutes", control: "numberValue" }),
  Object.freeze({ nodeKey: "autoLoadFocusedWindowTabsEnabled", settingKey: "autoLoadFocusedWindowTabsEnabled", control: "checked" }),
  Object.freeze({ nodeKey: "skipPrivateTabs", settingKey: "allowPrivateTabs", control: "checkedInverted" }),
  Object.freeze({ nodeKey: "skipPinnedTabs", settingKey: "skipPinnedTabs", control: "checked" }),
  Object.freeze({ nodeKey: "skipAudibleTabs", settingKey: "skipAudibleTabs", control: "checked" }),
  Object.freeze({ nodeKey: "skipActiveWindowTabs", settingKey: "skipActiveWindowTabs", control: "checked" }),
  Object.freeze({ nodeKey: "recentlyUsedTabsProtectionEnabled", settingKey: "recentlyUsedTabsProtectionEnabled", control: "checked" }),
  Object.freeze({ nodeKey: "recentlyUsedProtectedTabLimit", settingKey: "recentlyUsedProtectedTabLimit", control: "numberValue" })
]);

HiberTab.MAX_LOADED_TABS_LIMIT_BINDING = Object.freeze({
  nodeKey: "maxLoadedTabsLimit",
  settingKey: "maxLoadedTabsLimit",
  control: "numberValue"
});

HiberTab.TAB_LOADING_SPEED_PROFILE_BINDING = Object.freeze({
  nodeKey: "tabLoadingSpeedProfile",
  settingKey: "tabLoadingSpeedProfile",
  control: "stringValue"
});

HiberTab.SHOW_CONTEXT_MENU_BINDING = Object.freeze({
  nodeKey: "showInContextMenu",
  settingKey: "showInContextMenu",
  control: "checked"
});

HiberTab.OPTIONS_SETTINGS_CONTROL_BINDINGS = Object.freeze([
  ...HiberTab.COMMON_SETTINGS_CONTROL_BINDINGS,
  HiberTab.MAX_LOADED_TABS_LIMIT_BINDING,
  HiberTab.SHOW_CONTEXT_MENU_BINDING
]);

HiberTab.OPTIONS_AUTOSAVE_CONTROL_BINDINGS = Object.freeze([
  ...HiberTab.COMMON_SETTINGS_CONTROL_BINDINGS,
  HiberTab.SHOW_CONTEXT_MENU_BINDING
]);

HiberTab.POPUP_SETTINGS_CONTROL_BINDINGS = Object.freeze([
  ...HiberTab.COMMON_SETTINGS_CONTROL_BINDINGS,
  HiberTab.MAX_LOADED_TABS_LIMIT_BINDING,
  HiberTab.TAB_LOADING_SPEED_PROFILE_BINDING
]);

HiberTab.readSettingsPatchFromControl = function readSettingsPatchFromControl(binding, node) {
  const patch = {};
  patch[binding.settingKey] = HiberTab.readControlValue(binding, node);
  return patch;
};

HiberTab.writeSettingsControlValue = function writeSettingsControlValue(binding, node, settings) {
  const value = settings[binding.settingKey];

  if (binding.control === "checked") {
    node.checked = value === true;
    return;
  }

  if (binding.control === "checkedInverted") {
    node.checked = value !== true;
    return;
  }

  if (binding.control === "numberValue") {
    node.value = String(value);
    return;
  }

  if (binding.control === "stringValue") {
    node.value = String(value);
  }
};

HiberTab.readControlValue = function readControlValue(binding, node) {
  if (binding.control === "checked") {
    return node.checked === true;
  }

  if (binding.control === "checkedInverted") {
    return node.checked !== true;
  }

  if (binding.control === "numberValue") {
    return Number(node.value);
  }

  if (binding.control === "stringValue") {
    return String(node.value);
  }

  return undefined;
};
