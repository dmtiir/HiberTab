"use strict";

HiberTab.discardInactiveTabs = async function discardInactiveTabs() {
  await HiberTab.ensureInitialized();

  const settings = await HiberTab.getSettings();
  if (!HiberTab.isAutomaticWorkEnabled(settings)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  if (HiberTab.pruneSessionStateToLiveTabs(state, tabs, settings)) {
    await HiberTab.setSessionState(state);
  }

  const now = Date.now();
  const activeWindowId = settings.skipActiveWindowTabs === true
    ? await HiberTab.getFocusedNormalWindowId()
    : null;
  const recentlyUsedProtectedTabIds = HiberTab.collectRecentlyUsedProtectedTabIds(tabs, state, settings);
  const selectedTabIds = new Set(HiberTab.collectAutomaticDiscardTabIds(
    tabs,
    state,
    settings,
    now,
    activeWindowId,
    recentlyUsedProtectedTabIds
  ));

  await HiberTab.addMinimizedWindowInactiveDiscards(
    selectedTabIds,
    tabs,
    state,
    settings,
    activeWindowId,
    recentlyUsedProtectedTabIds
  );

  HiberTab.addBrowserInactiveDiscards(
    selectedTabIds,
    tabs,
    state,
    settings,
    now,
    activeWindowId,
    recentlyUsedProtectedTabIds
  );

  return HiberTab.discardTabsSafely(Array.from(selectedTabIds), state, settings);
};


HiberTab.getSoftManualDiscardActiveWindowId = async function getSoftManualDiscardActiveWindowId(settings = null) {
  const normalized = HiberTab.normalizeSettings(settings || await HiberTab.getSettings());
  return normalized.skipActiveWindowTabs === true
    ? await HiberTab.getFocusedNormalWindowId()
    : null;
};

HiberTab.collectAutomaticDiscardTabIds = function collectAutomaticDiscardTabIds(tabs, state, settings, now, activeWindowId = null, recentlyUsedProtectedTabIds = null) {
  const selectedTabIds = new Set();

  if (settings.autoDiscardEnabled === true) {
    for (const tab of tabs) {
      if (HiberTab.shouldDiscardAutomatically(tab, state, settings, now, activeWindowId, recentlyUsedProtectedTabIds)) {
        selectedTabIds.add(tab.id);
      }
    }
  }

  HiberTab.addLoadedTabLimitDiscards(selectedTabIds, tabs, state, settings, now, activeWindowId, recentlyUsedProtectedTabIds);

  return Array.from(selectedTabIds);
};

HiberTab.addLoadedTabLimitDiscards = function addLoadedTabLimitDiscards(selectedTabIds, tabs, state, settings, now, activeWindowId = null, recentlyUsedProtectedTabIds = null) {
  if (settings.loadedTabsLimiterEnabled !== true) {
    return;
  }

  const maxLoadedTabsLimit = settings.maxLoadedTabsLimit;

  let loadedCount = 0;
  let selectedLoadedCount = 0;
  const candidates = [];

  for (const tab of tabs) {
    if (HiberTab.isLoadedTabLimitCounted(tab, settings)) {
      loadedCount += 1;
      if (selectedTabIds.has(tab.id)) {
        selectedLoadedCount += 1;
      }
    }

    if (HiberTab.isLoadedTabLimitDiscardCandidate(tab, state, settings, activeWindowId, recentlyUsedProtectedTabIds)) {
      candidates.push({
        tabId: tab.id,
        inactiveSince: HiberTab.getTabInactiveSinceOrNow(tab, state, now)
      });
    }
  }

  let remainingExcess = loadedCount - maxLoadedTabsLimit - selectedLoadedCount;
  if (remainingExcess <= 0) {
    return;
  }

  candidates.sort((left, right) => {
    if (left.inactiveSince !== right.inactiveSince) {
      return left.inactiveSince - right.inactiveSince;
    }

    return left.tabId - right.tabId;
  });

  for (const candidate of candidates) {
    if (remainingExcess <= 0) {
      return;
    }

    if (selectedTabIds.has(candidate.tabId)) {
      continue;
    }

    selectedTabIds.add(candidate.tabId);
    remainingExcess -= 1;
  }
};


HiberTab.addMinimizedWindowInactiveDiscards = async function addMinimizedWindowInactiveDiscards(
  selectedTabIds,
  tabs,
  state,
  settings,
  activeWindowId = null,
  recentlyUsedProtectedTabIds = null
) {
  if (settings.unloadMinimizedWindowInactiveTabsEnabled !== true) {
    return;
  }

  const minimizedWindowIds = await HiberTab.getMinimizedWindowIds();
  if (minimizedWindowIds.size <= 0) {
    return;
  }

  for (const tab of tabs) {
    if (!minimizedWindowIds.has(tab.windowId)) {
      continue;
    }

    if (HiberTab.isProtectionAwareDiscardCandidate(tab, state, settings, null, recentlyUsedProtectedTabIds)) {
      selectedTabIds.add(tab.id);
    }
  }
};

HiberTab.addBrowserInactiveDiscards = function addBrowserInactiveDiscards(
  selectedTabIds,
  tabs,
  state,
  settings,
  now,
  activeWindowId = null,
  recentlyUsedProtectedTabIds = null
) {
  if (settings.unloadWhenBrowserInactiveEnabled !== true) {
    return;
  }

  if (typeof state.browserInactiveSince !== "number") {
    return;
  }

  const inactiveMs = now - state.browserInactiveSince;
  const thresholdMs = settings.browserInactiveUnloadAfterMinutes * 60 * 1000;
  if (inactiveMs < thresholdMs) {
    return;
  }

  for (const tab of tabs) {
    if (HiberTab.isProtectionAwareDiscardCandidate(tab, state, settings, activeWindowId, recentlyUsedProtectedTabIds)) {
      selectedTabIds.add(tab.id);
    }
  }
};

HiberTab.discardAllExceptTab = async function discardAllExceptTab(tabId) {
  await HiberTab.ensureInitialized();

  if (!HiberTab.isUsableTabId(tabId)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const settings = await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  const ids = [];

  for (const tab of tabs) {
    if (tab.id === tabId) {
      continue;
    }

    if (HiberTab.isManualDiscardCandidate(tab, state, settings)) {
      ids.push(tab.id);
    }
  }

  return HiberTab.discardTabsSafely(ids, state, settings);
};


HiberTab.discardInactiveTabsInWindow = async function discardInactiveTabsInWindow(windowId) {
  await HiberTab.ensureInitialized();

  if (!HiberTab.isUsableWindowId(windowId)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const settings = await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  const ids = [];

  for (const tab of tabs) {
    if (tab.windowId !== windowId) {
      continue;
    }

    if (HiberTab.isManualDiscardCandidate(tab, state, settings)) {
      ids.push(tab.id);
    }
  }

  return HiberTab.discardTabsSafely(ids, state, settings);
};

HiberTab.discardAudibleTabsInWindow = async function discardAudibleTabsInWindow(windowId) {
  await HiberTab.ensureInitialized();

  if (!HiberTab.isUsableWindowId(windowId)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const settings = await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  const ids = [];

  for (const tab of tabs) {
    if (tab.windowId !== windowId || tab.audible !== true) {
      continue;
    }

    if (HiberTab.isManualDiscardCandidate(tab, state, settings)) {
      ids.push(tab.id);
    }
  }

  return HiberTab.discardTabsSafely(ids, state, settings);
};

HiberTab.discardUnprotectedInactiveTabsInWindow = async function discardUnprotectedInactiveTabsInWindow(windowId) {
  await HiberTab.ensureInitialized();

  if (!HiberTab.isUsableWindowId(windowId)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const settings = await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  const recentlyUsedProtectedTabIds = HiberTab.collectRecentlyUsedProtectedTabIds(tabs, state, settings);
  const ids = [];

  for (const tab of tabs) {
    if (tab.windowId !== windowId) {
      continue;
    }

    if (HiberTab.isManualUnprotectedDiscardCandidate(tab, state, settings, null, recentlyUsedProtectedTabIds)) {
      ids.push(tab.id);
    }
  }

  return HiberTab.discardTabsSafely(ids, state, settings);
};

HiberTab.discardAllUnprotectedInactiveTabs = async function discardAllUnprotectedInactiveTabs(excludedTabId = null, activeWindowId = null) {
  await HiberTab.ensureInitialized();

  const hasExcludedTab = HiberTab.isUsableTabId(excludedTabId);
  const settings = await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  const effectiveActiveWindowId = settings.skipActiveWindowTabs === true
    ? HiberTab.isUsableWindowId(activeWindowId)
      ? activeWindowId
      : await HiberTab.getSoftManualDiscardActiveWindowId(settings)
    : null;
  const recentlyUsedProtectedTabIds = HiberTab.collectRecentlyUsedProtectedTabIds(tabs, state, settings);
  const ids = [];

  for (const tab of tabs) {
    if (hasExcludedTab && tab.id === excludedTabId) {
      continue;
    }

    if (HiberTab.isManualUnprotectedDiscardCandidate(tab, state, settings, effectiveActiveWindowId, recentlyUsedProtectedTabIds)) {
      ids.push(tab.id);
    }
  }

  return HiberTab.discardTabsSafely(ids, state, settings);
};

HiberTab.discardOtherWindows = async function discardOtherWindows(currentWindowId) {
  await HiberTab.ensureInitialized();

  if (!HiberTab.isUsableWindowId(currentWindowId)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const settings = await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  const ids = [];

  for (const tab of tabs) {
    if (tab.windowId === currentWindowId) {
      continue;
    }

    if (HiberTab.isManualDiscardCandidate(tab, state, settings)) {
      ids.push(tab.id);
    }
  }

  return HiberTab.discardTabsSafely(ids, state, settings);
};

HiberTab.discardUnprotectedOtherWindows = async function discardUnprotectedOtherWindows(currentWindowId) {
  await HiberTab.ensureInitialized();

  if (!HiberTab.isUsableWindowId(currentWindowId)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const settings = await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  const activeWindowId = settings.skipActiveWindowTabs === true
    ? await HiberTab.getFocusedNormalWindowId()
    : null;
  const recentlyUsedProtectedTabIds = HiberTab.collectRecentlyUsedProtectedTabIds(tabs, state, settings);
  const ids = [];

  for (const tab of tabs) {
    if (tab.windowId === currentWindowId) {
      continue;
    }

    if (HiberTab.isManualUnprotectedDiscardCandidate(tab, state, settings, activeWindowId, recentlyUsedProtectedTabIds)) {
      ids.push(tab.id);
    }
  }

  return HiberTab.discardTabsSafely(ids, state, settings);
};

HiberTab.discardTabsSafely = async function discardTabsSafely(tabIds, state = null, settings = null) {
  let discarded = 0;
  let stateChanged = false;
  const failed = [];
  for (const tabId of tabIds) {
    const key = String(tabId);

    try {
      await browser.tabs.discard(tabId);
      discarded += 1;

      if (state && state.browserRejectedTabIds[key] === true) {
        delete state.browserRejectedTabIds[key];
        stateChanged = true;
      }
    } catch (error) {
      failed.push({ tabId, message: String(error && error.message ? error.message : error) });

      if (state && HiberTab.isUsableTabId(tabId)) {
        state.browserRejectedTabIds[key] = true;
        stateChanged = true;
      }
    }
  }

  if (stateChanged) {
    await HiberTab.setSessionState(state);
  }

  return { discarded, failed };
};

HiberTab.createEmptyDiscardResult = function createEmptyDiscardResult() {
  return { discarded: 0, failed: [] };
};
