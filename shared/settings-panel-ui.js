"use strict";

HiberTab.applySettingsPanelPrivateBrowsingAccessState = function applySettingsPanelPrivateBrowsingAccessState(nodes, privateBrowsingAccess) {
  HiberTab.applyPrivateBrowsingAccessRowState(
    nodes.skipPrivateTabsRow,
    nodes.skipPrivateTabs,
    privateBrowsingAccess && privateBrowsingAccess.allowed === true
  );
};

HiberTab.applySettingsPanelDependentControlState = function applySettingsPanelDependentControlState(nodes, settings) {
  nodes.discardAfterMinutes.disabled = settings.autoDiscardEnabled !== true;
  nodes.maxLoadedTabsLimit.disabled = settings.loadedTabsLimiterEnabled !== true;
  nodes.browserInactiveUnloadAfterMinutes.disabled = settings.unloadWhenBrowserInactiveEnabled !== true;
  nodes.recentlyUsedProtectedTabLimit.disabled = settings.recentlyUsedTabsProtectionEnabled !== true;
};

HiberTab.applySettingsPanelRecentlyUsedProtectionState = function applySettingsPanelRecentlyUsedProtectionState(nodes, _settings) {
  HiberTab.renderSettingsPanelRecentlyUsedProtectedTabLimitLabel(nodes.recentlyUsedProtectedTabLimitLabel);
};

HiberTab.renderSettingsPanelRecentlyUsedProtectedTabLimitLabel = function renderSettingsPanelRecentlyUsedProtectedTabLimitLabel(labelNode) {
  labelNode.textContent = HiberTab.i18nOr(
    "protectRecentlyUsedTabs",
    "Do not unload recently used tabs"
  );
};
