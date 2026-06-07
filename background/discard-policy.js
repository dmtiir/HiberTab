"use strict";

HiberTab.shouldDiscardAutomatically = function shouldDiscardAutomatically(tab, state, settings, now, activeWindowId = null, recentlyUsedProtectedTabIds = null) {
  if (!HiberTab.isAutomaticDiscardCandidate(tab, state, settings, activeWindowId, recentlyUsedProtectedTabIds)) {
    return false;
  }

  const inactiveSince = state.inactiveSinceByTabId[String(tab.id)];
  if (typeof inactiveSince !== "number") {
    return false;
  }

  const inactiveMs = now - inactiveSince;
  const discardAfterMs = settings.discardAfterMinutes * 60 * 1000;

  return inactiveMs >= discardAfterMs;
};

HiberTab.isAutomaticDiscardCandidate = function isAutomaticDiscardCandidate(tab, state, settings, activeWindowId = null, recentlyUsedProtectedTabIds = null) {
  return HiberTab.isProtectionAwareDiscardCandidate(tab, state, settings, activeWindowId, recentlyUsedProtectedTabIds);
};

HiberTab.isManualDiscardCandidate = function isManualDiscardCandidate(tab, state, settings) {
  return HiberTab.isBaseDiscardCandidate(tab, state, settings);
};

HiberTab.isManualUnprotectedDiscardCandidate = function isManualUnprotectedDiscardCandidate(tab, state, settings, activeWindowId = null, recentlyUsedProtectedTabIds = null) {
  return HiberTab.isProtectionAwareDiscardCandidate(tab, state, settings, activeWindowId, recentlyUsedProtectedTabIds);
};

HiberTab.isProtectionAwareDiscardCandidate = function isProtectionAwareDiscardCandidate(tab, state, settings, activeWindowId = null, recentlyUsedProtectedTabIds = null) {
  if (!HiberTab.isBaseDiscardCandidate(tab, state, settings)) {
    return false;
  }

  if (HiberTab.shouldSkipActiveWindowTab(tab, settings, activeWindowId)) {
    return false;
  }

  if (HiberTab.shouldSkipRecentlyUsedProtectedTab(tab, settings, recentlyUsedProtectedTabIds)) {
    return false;
  }

  if (settings.skipPinnedTabs === true && tab.pinned === true) {
    return false;
  }

  if (settings.skipAudibleTabs === true && tab.audible === true) {
    return false;
  }

  if (tab.autoDiscardable === false) {
    return false;
  }

  return true;
};

HiberTab.shouldSkipActiveWindowTab = function shouldSkipActiveWindowTab(tab, settings, activeWindowId) {
  return settings.skipActiveWindowTabs === true &&
    HiberTab.isUsableWindowId(activeWindowId) &&
    tab.windowId === activeWindowId;
};

HiberTab.shouldSkipRecentlyUsedProtectedTab = function shouldSkipRecentlyUsedProtectedTab(tab, settings, recentlyUsedProtectedTabIds) {
  return settings.recentlyUsedTabsProtectionEnabled === true &&
    recentlyUsedProtectedTabIds instanceof Set &&
    HiberTab.hasUsableTabId(tab) &&
    recentlyUsedProtectedTabIds.has(tab.id);
};

HiberTab.isBaseDiscardCandidate = function isBaseDiscardCandidate(tab, state, settings) {
  if (!HiberTab.hasUsableTabId(tab)) {
    return false;
  }

  if (tab.active === true) {
    return false;
  }

  if (tab.discarded === true) {
    return false;
  }

  if (settings.allowPrivateTabs !== true && tab.incognito === true) {
    return false;
  }

  if (state.protectedTabIds[String(tab.id)] === true) {
    return false;
  }

  if (state.browserRejectedTabIds[String(tab.id)] === true) {
    return false;
  }

  return true;
};


HiberTab.isLoadedTabLimitCounted = function isLoadedTabLimitCounted(tab, settings) {
  if (!HiberTab.hasUsableTabId(tab)) {
    return false;
  }

  if (settings.allowPrivateTabs !== true && tab.incognito === true) {
    return false;
  }

  return tab.discarded !== true;
};

HiberTab.isLoadedTabLimitDiscardCandidate = function isLoadedTabLimitDiscardCandidate(tab, state, settings, activeWindowId = null, recentlyUsedProtectedTabIds = null) {
  return HiberTab.isAutomaticDiscardCandidate(tab, state, settings, activeWindowId, recentlyUsedProtectedTabIds);
};

HiberTab.getTabInactiveSinceOrNow = function getTabInactiveSinceOrNow(tab, state, now) {
  if (!HiberTab.hasUsableTabId(tab)) {
    return now;
  }

  const inactiveSince = state.inactiveSinceByTabId[String(tab.id)];
  return typeof inactiveSince === "number" ? inactiveSince : now;
};

HiberTab.collectRecentlyUsedProtectedTabIds = function collectRecentlyUsedProtectedTabIds(tabs, state, settings) {
  const result = new Set();
  if (settings.recentlyUsedTabsProtectionEnabled !== true) {
    return result;
  }

  const limit = settings.recentlyUsedProtectedTabLimit;
  if (!Number.isInteger(limit) || limit <= 0) {
    return result;
  }

  const candidates = [];
  for (const tab of tabs) {
    if (!HiberTab.isRecentlyUsedProtectionCandidate(tab, state, settings)) {
      continue;
    }

    candidates.push({
      tabId: tab.id,
      lastSelectedAt: state.lastSelectedAtByTabId[String(tab.id)]
    });
  }

  candidates.sort((left, right) => {
    if (left.lastSelectedAt !== right.lastSelectedAt) {
      return right.lastSelectedAt - left.lastSelectedAt;
    }

    return left.tabId - right.tabId;
  });

  for (const candidate of candidates) {
    if (result.size >= limit) {
      return result;
    }

    result.add(candidate.tabId);
  }

  return result;
};

HiberTab.isRecentlyUsedProtectionCandidate = function isRecentlyUsedProtectionCandidate(tab, state, settings) {
  if (!HiberTab.hasUsableTabId(tab)) {
    return false;
  }

  if (tab.active === true || tab.discarded === true) {
    return false;
  }

  if (settings.allowPrivateTabs !== true && tab.incognito === true) {
    return false;
  }

  const lastSelectedAt = state.lastSelectedAtByTabId[String(tab.id)];
  return typeof lastSelectedAt === "number" && Number.isFinite(lastSelectedAt);
};
