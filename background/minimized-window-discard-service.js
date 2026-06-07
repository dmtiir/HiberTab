"use strict";

HiberTab.MINIMIZED_WINDOW_DISCARD_DEBOUNCE_MS = 1000;
HiberTab.minimizedWindowDiscardTimerId = null;

HiberTab.scheduleMinimizedWindowInactiveDiscard = async function scheduleMinimizedWindowInactiveDiscard(reason = "unknown") {
  const settings = await HiberTab.getSettings();
  if (settings.unloadMinimizedWindowInactiveTabsEnabled !== true) {
    HiberTab.clearScheduledMinimizedWindowInactiveDiscard();
    return;
  }

  HiberTab.clearScheduledMinimizedWindowInactiveDiscard();
  HiberTab.minimizedWindowDiscardTimerId = setTimeout(() => {
    HiberTab.minimizedWindowDiscardTimerId = null;
    HiberTab.enqueueOperation(() => HiberTab.discardMinimizedWindowInactiveTabsNow(reason)).catch(HiberTab.logError);
  }, HiberTab.MINIMIZED_WINDOW_DISCARD_DEBOUNCE_MS);
};

HiberTab.clearScheduledMinimizedWindowInactiveDiscard = function clearScheduledMinimizedWindowInactiveDiscard() {
  if (HiberTab.minimizedWindowDiscardTimerId === null) {
    return;
  }

  clearTimeout(HiberTab.minimizedWindowDiscardTimerId);
  HiberTab.minimizedWindowDiscardTimerId = null;
};

HiberTab.discardMinimizedWindowInactiveTabsNow = async function discardMinimizedWindowInactiveTabsNow(_reason = "unknown") {
  await HiberTab.ensureInitialized();

  const settings = await HiberTab.getSettings();
  if (settings.unloadMinimizedWindowInactiveTabsEnabled !== true) {
    return HiberTab.createEmptyDiscardResult();
  }

  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  if (HiberTab.pruneSessionStateToLiveTabs(state, tabs, settings)) {
    await HiberTab.setSessionState(state);
  }

  const recentlyUsedProtectedTabIds = HiberTab.collectRecentlyUsedProtectedTabIds(tabs, state, settings);
  const selectedTabIds = new Set();
  await HiberTab.addMinimizedWindowInactiveDiscards(
    selectedTabIds,
    tabs,
    state,
    settings,
    null,
    recentlyUsedProtectedTabIds
  );

  return HiberTab.discardTabsSafely(Array.from(selectedTabIds), state, settings);
};
