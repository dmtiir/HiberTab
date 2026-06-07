"use strict";

HiberTab.ensureInitialized = async function ensureInitialized(force = false) {
  HiberTab.ensureSessionStorageAvailable();

  const settings = await HiberTab.getSettings();
  if (!HiberTab.isSessionTrackingEnabled(settings)) {
    await HiberTab.ensureDisabledSessionState(force, settings);
    return;
  }

  if (!force) {
    const state = await browser.storage.session.get("sessionInitialized");
    if (state.sessionInitialized === true) {
      return;
    }
  }

  await HiberTab.rebuildSessionState(settings);
};

HiberTab.ensureDisabledSessionState = async function ensureDisabledSessionState(force = false, settings = null) {
  HiberTab.ensureSessionStorageAvailable();

  const effectiveSettings = settings || await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  let protectedTabIds = state.protectedTabIds;
  let browserRejectedTabIds = state.browserRejectedTabIds;
  let extensionMutedTabIds = state.extensionMutedTabIds;
  let changed = state.sessionInitialized !== true ||
    HiberTab.hasObjectKeys(state.inactiveSinceByTabId) ||
    HiberTab.hasObjectKeys(state.lastSelectedAtByTabId) ||
    typeof state.browserInactiveSince === "number" ||
    HiberTab.hasObjectKeys(state.activeTabByWindowId) ||
    HiberTab.hasObjectKeys(state.extensionMutedTabIds);

  if (force) {
    const tabs = await browser.tabs.query({});
    const prunedProtectedTabIds = HiberTab.keepExistingTabIdsOnly(protectedTabIds, tabs, effectiveSettings);
    if (!HiberTab.arePlainObjectsShallowEqual(protectedTabIds, prunedProtectedTabIds)) {
      protectedTabIds = prunedProtectedTabIds;
      changed = true;
    }

    const prunedRejectedTabIds = HiberTab.keepExistingTabIdsOnly(browserRejectedTabIds, tabs, effectiveSettings);
    if (!HiberTab.arePlainObjectsShallowEqual(browserRejectedTabIds, prunedRejectedTabIds)) {
      browserRejectedTabIds = prunedRejectedTabIds;
      changed = true;
    }

    const prunedExtensionMutedTabIds = HiberTab.keepExistingTabIdsOnly(extensionMutedTabIds, tabs, effectiveSettings);
    if (!HiberTab.arePlainObjectsShallowEqual(extensionMutedTabIds, prunedExtensionMutedTabIds)) {
      extensionMutedTabIds = prunedExtensionMutedTabIds;
      changed = true;
    }
  }

  if (!changed) {
    return;
  }

  await browser.storage.session.set({
    sessionInitialized: true,
    inactiveSinceByTabId: {},
    lastSelectedAtByTabId: {},
    browserInactiveSince: null,
    protectedTabIds,
    activeTabByWindowId: {},
    browserRejectedTabIds,
    extensionMutedTabIds
  });
};

HiberTab.rebuildSessionState = async function rebuildSessionState(settings = null) {
  HiberTab.ensureSessionStorageAvailable();

  const effectiveSettings = settings || await HiberTab.getSettings();
  if (!HiberTab.isSessionTrackingEnabled(effectiveSettings)) {
    await HiberTab.ensureDisabledSessionState(true, effectiveSettings);
    return;
  }

  const now = Date.now();
  const tabs = await browser.tabs.query({});

  const previous = await HiberTab.getSessionState();
  const protectedTabIds = HiberTab.keepExistingTabIdsOnly(previous.protectedTabIds, tabs, effectiveSettings);
  const browserRejectedTabIds = HiberTab.keepExistingTabIdsOnly(previous.browserRejectedTabIds, tabs, effectiveSettings);
  const extensionMutedTabIds = HiberTab.keepExistingTabIdsOnly(previous.extensionMutedTabIds, tabs, effectiveSettings);
  const inactiveSinceByTabId = {};
  const lastSelectedAtByTabId = HiberTab.keepExistingTabNumericValuesOnly(previous.lastSelectedAtByTabId, tabs, effectiveSettings);
  const browserInactiveSince = typeof previous.browserInactiveSince === "number" ? previous.browserInactiveSince : null;
  const activeTabByWindowId = {};

  for (const tab of tabs) {
    if (!HiberTab.shouldTrackTab(tab, effectiveSettings)) {
      continue;
    }

    if (tab.active === true) {
      activeTabByWindowId[String(tab.windowId)] = tab.id;
      lastSelectedAtByTabId[String(tab.id)] = now;
      continue;
    }

    inactiveSinceByTabId[String(tab.id)] = now;
  }

  await browser.storage.session.set({
    sessionInitialized: true,
    inactiveSinceByTabId,
    lastSelectedAtByTabId,
    browserInactiveSince,
    protectedTabIds,
    activeTabByWindowId,
    browserRejectedTabIds,
    extensionMutedTabIds
  });
};

HiberTab.handleTabActivated = async function handleTabActivated(activeInfo) {
  const settings = await HiberTab.getSettings();
  if (!HiberTab.isSessionTrackingEnabled(settings)) {
    return;
  }

  await HiberTab.ensureInitialized();

  const now = Date.now();
  const state = await HiberTab.getSessionState();
  const windowKey = String(activeInfo.windowId);
  const previousActiveTabId = state.activeTabByWindowId[windowKey];

  if (HiberTab.isUsableTabId(previousActiveTabId) && previousActiveTabId !== activeInfo.tabId) {
    const previousTab = await HiberTab.safeGetTab(previousActiveTabId);
    if (HiberTab.shouldTrackTab(previousTab, settings)) {
      state.inactiveSinceByTabId[String(previousActiveTabId)] = now;
    } else {
      delete state.inactiveSinceByTabId[String(previousActiveTabId)];
    }
  }

  const activeTab = await HiberTab.safeGetTab(activeInfo.tabId);
  delete state.inactiveSinceByTabId[String(activeInfo.tabId)];
  delete state.browserRejectedTabIds[String(activeInfo.tabId)];
  if (HiberTab.shouldTrackTab(activeTab, settings)) {
    state.lastSelectedAtByTabId[String(activeInfo.tabId)] = now;
  } else {
    delete state.lastSelectedAtByTabId[String(activeInfo.tabId)];
  }

  if (HiberTab.shouldTrackTab(activeTab, settings)) {
    state.activeTabByWindowId[windowKey] = activeInfo.tabId;
  } else {
    delete state.activeTabByWindowId[windowKey];
  }

  await HiberTab.setSessionState(state);
};

HiberTab.markPreviousActiveTabInactive = async function markPreviousActiveTabInactive(state, settings, windowId, nextActiveTabId, now) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    return;
  }

  const windowKey = String(windowId);
  const previousActiveTabId = state.activeTabByWindowId[windowKey];
  if (!HiberTab.isUsableTabId(previousActiveTabId) || previousActiveTabId === nextActiveTabId) {
    return;
  }

  const previousTab = await HiberTab.safeGetTab(previousActiveTabId);
  if (HiberTab.shouldTrackTab(previousTab, settings)) {
    state.inactiveSinceByTabId[String(previousActiveTabId)] = now;
  } else {
    delete state.inactiveSinceByTabId[String(previousActiveTabId)];
  }
};

HiberTab.handleTabCreated = async function handleTabCreated(tab) {
  const settings = await HiberTab.getSettings();
  if (!HiberTab.isSessionTrackingEnabled(settings)) {
    return;
  }

  await HiberTab.ensureInitialized();

  const now = Date.now();
  const state = await HiberTab.getSessionState();

  if (HiberTab.hasUsableTabId(tab) && tab.active === true) {
    await HiberTab.markPreviousActiveTabInactive(state, settings, tab.windowId, tab.id, now);
  }

  if (!HiberTab.shouldTrackTab(tab, settings)) {
    if (HiberTab.hasUsableTabId(tab) && tab.active === true) {
      delete state.activeTabByWindowId[String(tab.windowId)];
      delete state.lastSelectedAtByTabId[String(tab.id)];
    }

    await HiberTab.setSessionState(state);
    return;
  }

  const tabKey = String(tab.id);

  if (tab.active === true) {
    delete state.inactiveSinceByTabId[tabKey];
    delete state.browserRejectedTabIds[tabKey];
    state.lastSelectedAtByTabId[tabKey] = now;
    state.activeTabByWindowId[String(tab.windowId)] = tab.id;
  } else {
    state.inactiveSinceByTabId[tabKey] = now;
  }

  await HiberTab.setSessionState(state);
};

HiberTab.handleTabRemoved = async function handleTabRemoved(tabId, removeInfo) {
  const settings = await HiberTab.getSettings();
  if (!HiberTab.isSessionTrackingEnabled(settings)) {
    await HiberTab.removeTabStateIfPresent(tabId, removeInfo);
    return;
  }

  await HiberTab.ensureInitialized();

  const state = await HiberTab.getSessionState();
  if (HiberTab.removeTabFromSessionState(state, tabId, removeInfo)) {
    await HiberTab.setSessionState(state);
  }
};

HiberTab.handleTabDetached = async function handleTabDetached(tabId, detachInfo) {
  const settings = await HiberTab.getSettings();
  if (!HiberTab.isSessionTrackingEnabled(settings)) {
    return;
  }

  await HiberTab.ensureInitialized();

  const state = await HiberTab.getSessionState();

  if (detachInfo && HiberTab.isUsableWindowId(detachInfo.oldWindowId)) {
    const oldWindowKey = String(detachInfo.oldWindowId);
    if (state.activeTabByWindowId[oldWindowKey] === tabId) {
      delete state.activeTabByWindowId[oldWindowKey];
    }
  } else {
    HiberTab.removeTabFromActiveWindowMap(state, tabId);
  }

  await HiberTab.setSessionState(state);
};

HiberTab.handleTabAttached = async function handleTabAttached(tabId, attachInfo) {
  const settings = await HiberTab.getSettings();
  if (!HiberTab.isSessionTrackingEnabled(settings)) {
    return;
  }

  await HiberTab.ensureInitialized();

  const now = Date.now();
  const state = await HiberTab.getSessionState();

  HiberTab.removeTabFromActiveWindowMap(state, tabId);

  const tab = await HiberTab.safeGetTab(tabId);
  if (HiberTab.hasUsableTabId(tab) && tab.active === true) {
    await HiberTab.markPreviousActiveTabInactive(state, settings, tab.windowId, tabId, now);
  }

  if (HiberTab.shouldTrackTab(tab, settings) && tab.active === true) {
    delete state.inactiveSinceByTabId[String(tabId)];
    delete state.browserRejectedTabIds[String(tabId)];
    state.lastSelectedAtByTabId[String(tabId)] = now;
    state.activeTabByWindowId[String(tab.windowId)] = tabId;
  }

  await HiberTab.setSessionState(state);
};


HiberTab.handleWindowFocusChanged = async function handleWindowFocusChanged(windowId) {
  const settings = await HiberTab.getSettings();
  if (!HiberTab.isSessionTrackingEnabled(settings)) {
    return;
  }

  await HiberTab.ensureInitialized();

  const state = await HiberTab.getSessionState();
  const noneId = browser.windows && Number.isInteger(browser.windows.WINDOW_ID_NONE)
    ? browser.windows.WINDOW_ID_NONE
    : -1;

  state.browserInactiveSince = windowId === noneId ? Date.now() : null;
  await HiberTab.setSessionState(state);
};

HiberTab.handleWindowRemoved = async function handleWindowRemoved(windowId) {
  const settings = await HiberTab.getSettings();
  if (!HiberTab.isSessionTrackingEnabled(settings)) {
    await HiberTab.removeWindowStateIfPresent(windowId);
    return;
  }

  await HiberTab.ensureInitialized();

  const state = await HiberTab.getSessionState();
  delete state.activeTabByWindowId[String(windowId)];
  await HiberTab.setSessionState(state);
};

HiberTab.removeTabStateIfPresent = async function removeTabStateIfPresent(tabId, removeInfo) {
  const state = await HiberTab.getSessionState();
  if (HiberTab.removeTabFromSessionState(state, tabId, removeInfo)) {
    await HiberTab.setSessionState(state);
  }
};

HiberTab.removeWindowStateIfPresent = async function removeWindowStateIfPresent(windowId) {
  const state = await HiberTab.getSessionState();
  const key = String(windowId);
  if (Object.prototype.hasOwnProperty.call(state.activeTabByWindowId, key)) {
    delete state.activeTabByWindowId[key];
    await HiberTab.setSessionState(state);
  }
};

HiberTab.removeTabFromSessionState = function removeTabFromSessionState(state, tabId, removeInfo) {
  const tabKey = String(tabId);
  let changed = false;

  if (Object.prototype.hasOwnProperty.call(state.inactiveSinceByTabId, tabKey)) {
    delete state.inactiveSinceByTabId[tabKey];
    changed = true;
  }

  if (Object.prototype.hasOwnProperty.call(state.lastSelectedAtByTabId, tabKey)) {
    delete state.lastSelectedAtByTabId[tabKey];
    changed = true;
  }

  if (Object.prototype.hasOwnProperty.call(state.protectedTabIds, tabKey)) {
    delete state.protectedTabIds[tabKey];
    changed = true;
  }

  if (Object.prototype.hasOwnProperty.call(state.browserRejectedTabIds, tabKey)) {
    delete state.browserRejectedTabIds[tabKey];
    changed = true;
  }

  if (Object.prototype.hasOwnProperty.call(state.extensionMutedTabIds, tabKey)) {
    delete state.extensionMutedTabIds[tabKey];
    changed = true;
  }

  if (removeInfo && HiberTab.isUsableWindowId(removeInfo.windowId)) {
    const windowKey = String(removeInfo.windowId);
    if (state.activeTabByWindowId[windowKey] === tabId) {
      delete state.activeTabByWindowId[windowKey];
      changed = true;
    }
  } else {
    changed = HiberTab.removeTabFromActiveWindowMap(state, tabId) || changed;
  }

  return changed;
};
