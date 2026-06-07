"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.buildTabCommandAvailability = async function buildTabCommandAvailability(tab, settings = null, state = null) {
  const normalized = HiberTab.normalizeSettings(settings || await HiberTab.getSettings());
  const sessionState = state || await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  const windowId = HiberTab.hasUsableTabId(tab) ? tab.windowId : null;
  const excludedTabId = HiberTab.hasUsableTabId(tab) ? tab.id : null;
  const recentlyUsedProtectedTabIds = HiberTab.collectRecentlyUsedProtectedTabIds(tabs, sessionState, normalized);
  const activeWindowIdForSoftDiscard = await HiberTab.getSoftManualDiscardActiveWindowId(normalized);
  const activeLazyLoadInWindow = HiberTab.isLazyLoadActiveInWindow(windowId);
  const hasActiveLazyLoadTask = HiberTab.hasActiveLazyLoadTask();
  const lazyLoadSchedulerBusy = typeof HiberTab.isLazyLoadSchedulerBusy === "function"
    ? HiberTab.isLazyLoadSchedulerBusy()
    : hasActiveLazyLoadTask;
  const targetWindowFocused = await HiberTab.isFocusedWindow(windowId);
  let targetWindowTrackableCount = 0;
  let targetWindowProtectedCount = 0;

  const availability = HiberTab.createEmptyCommandAvailability();
  for (const currentTab of tabs || []) {
    if (!HiberTab.hasUsableTabId(currentTab)) {
      continue;
    }

    const isExcludedTab = HiberTab.isUsableTabId(excludedTabId) && currentTab.id === excludedTabId;
    const isTargetWindowTab = HiberTab.isUsableWindowId(windowId) && currentTab.windowId === windowId;
    const isOtherWindowTab = HiberTab.isUsableWindowId(windowId) && currentTab.windowId !== windowId;

    if (!isExcludedTab && HiberTab.isManualDiscardCandidate(currentTab, sessionState, normalized)) {
      availability.discardAllInactive = true;
    }

    if (!isExcludedTab && HiberTab.isManualUnprotectedDiscardCandidate(
      currentTab,
      sessionState,
      normalized,
      activeWindowIdForSoftDiscard,
      recentlyUsedProtectedTabIds
    )) {
      availability.discardAllUnprotectedInactive = true;
    }

    if (isTargetWindowTab && HiberTab.isManualDiscardCandidate(currentTab, sessionState, normalized)) {
      availability.discardInactiveInWindow = true;
    }

    if (isTargetWindowTab && HiberTab.isManualUnprotectedDiscardCandidate(
      currentTab,
      sessionState,
      normalized,
      null,
      recentlyUsedProtectedTabIds
    )) {
      availability.discardUnprotectedInactiveInWindow = true;
    }

    if (isTargetWindowTab && currentTab.audible === true && HiberTab.isManualDiscardCandidate(currentTab, sessionState, normalized)) {
      availability.discardAudibleTabsInWindow = true;
    }

    if (isOtherWindowTab && HiberTab.isManualDiscardCandidate(currentTab, sessionState, normalized)) {
      availability.discardOtherWindows = true;
    }

    if (isOtherWindowTab && HiberTab.isManualUnprotectedDiscardCandidate(
      currentTab,
      sessionState,
      normalized,
      activeWindowIdForSoftDiscard,
      recentlyUsedProtectedTabIds
    )) {
      availability.discardUnprotectedOtherWindows = true;
    }

    if (targetWindowFocused === true &&
      lazyLoadSchedulerBusy !== true &&
      isTargetWindowTab &&
      HiberTab.isLazyWindowLoadCandidate(currentTab)) {
      availability.loadAllTabsInWindow = true;
    }

    if (targetWindowFocused === true &&
      isTargetWindowTab &&
      HiberTab.isAudibleUnmutedTab(currentTab)) {
      availability.muteAudibleTabsInWindow = true;
    }

    if (targetWindowFocused === true &&
      isTargetWindowTab &&
      HiberTab.isMutedTab(currentTab)) {
      availability.unmuteMutedTabsInWindow = true;
    }

    const isTrackableTab = HiberTab.shouldTrackTab(currentTab, normalized);
    const isProtectedTab = isTrackableTab && sessionState.protectedTabIds[String(currentTab.id)] === true;

    if (isProtectedTab) {
      availability.clearProtections = true;
    }

    if (isTargetWindowTab && isTrackableTab) {
      targetWindowTrackableCount += 1;
      if (isProtectedTab) {
        targetWindowProtectedCount += 1;
      }
    }
  }

  if (targetWindowTrackableCount > 0) {
    availability.windowTabsProtectionAvailable = true;
    availability.windowTabsProtectionActive = targetWindowProtectedCount === targetWindowTrackableCount;
    availability.windowTabsProtectionPartial = targetWindowProtectedCount > 0 &&
      targetWindowProtectedCount < targetWindowTrackableCount;
  }

  if (activeLazyLoadInWindow === true) {
    availability.cancelTabLoadingInWindow = HiberTab.isLazyLoadActiveInWindowUserCancelable(windowId) === true;
    availability.loadAllTabsInWindow = false;
  } else if (lazyLoadSchedulerBusy === true || targetWindowFocused !== true) {
    availability.cancelTabLoadingInWindow = false;
    availability.loadAllTabsInWindow = false;
  }

  availability.toggleTabProtection = HiberTab.shouldTrackTab(tab, normalized);
  availability.currentTabProtected = availability.toggleTabProtection === true &&
    HiberTab.hasUsableTabId(tab) &&
    sessionState.protectedTabIds[String(tab.id)] === true;

  return availability;
};

HiberTab.createEmptyCommandAvailability = function createEmptyCommandAvailability() {
  return {
    discardAllInactive: false,
    discardAllUnprotectedInactive: false,
    discardInactiveInWindow: false,
    discardUnprotectedInactiveInWindow: false,
    discardAudibleTabsInWindow: false,
    discardOtherWindows: false,
    discardUnprotectedOtherWindows: false,
    clearProtections: false,
    windowTabsProtectionAvailable: false,
    windowTabsProtectionActive: false,
    windowTabsProtectionPartial: false,
    loadAllTabsInWindow: false,
    cancelTabLoadingInWindow: false,
    muteAudibleTabsInWindow: false,
    unmuteMutedTabsInWindow: false,
    toggleTabProtection: false,
    currentTabProtected: false
  };
};

