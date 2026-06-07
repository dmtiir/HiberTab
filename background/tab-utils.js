"use strict";

HiberTab.hasUsableTabId = function hasUsableTabId(tab) {
  return Boolean(tab) && HiberTab.isUsableTabId(tab.id) && HiberTab.isUsableWindowId(tab.windowId);
};

HiberTab.isUsableTabId = function isUsableTabId(tabId) {
  return Number.isInteger(tabId) && tabId >= 0;
};

HiberTab.isUsableWindowId = function isUsableWindowId(windowId) {
  return Number.isInteger(windowId) && windowId >= 0;
};

HiberTab.shouldTrackTab = function shouldTrackTab(tab, settings) {
  if (!HiberTab.hasUsableTabId(tab)) {
    return false;
  }

  if (settings.allowPrivateTabs !== true && tab.incognito === true) {
    return false;
  }

  return true;
};

HiberTab.keepExistingTabNumericValuesOnly = function keepExistingTabNumericValuesOnly(tabSet, tabs, settings) {
  const liveTabIds = new Set();
  for (const tab of tabs) {
    if (HiberTab.shouldTrackTab(tab, settings)) {
      liveTabIds.add(String(tab.id));
    }
  }

  const result = {};
  for (const [tabId, value] of Object.entries(tabSet || {})) {
    if (typeof value === "number" && Number.isFinite(value) && liveTabIds.has(tabId)) {
      result[tabId] = value;
    }
  }

  return result;
};

HiberTab.keepExistingTabIdsOnly = function keepExistingTabIdsOnly(tabSet, tabs, settings) {
  const liveTabIds = new Set();
  for (const tab of tabs) {
    if (HiberTab.shouldTrackTab(tab, settings)) {
      liveTabIds.add(String(tab.id));
    }
  }

  const result = {};
  for (const [tabId, value] of Object.entries(tabSet || {})) {
    if (value === true && liveTabIds.has(tabId)) {
      result[tabId] = true;
    }
  }

  return result;
};

HiberTab.pruneSessionStateToLiveTabs = function pruneSessionStateToLiveTabs(state, tabs, settings) {
  const liveTrackedTabIds = new Set();
  const liveWindowIds = new Set();

  for (const tab of tabs) {
    if (HiberTab.hasUsableTabId(tab)) {
      liveWindowIds.add(String(tab.windowId));
    }

    if (HiberTab.shouldTrackTab(tab, settings)) {
      liveTrackedTabIds.add(String(tab.id));
    }
  }

  let changed = false;
  changed = HiberTab.removeObjectKeysNotInSet(state.inactiveSinceByTabId, liveTrackedTabIds) || changed;
  changed = HiberTab.removeObjectKeysNotInSet(state.lastSelectedAtByTabId, liveTrackedTabIds) || changed;
  changed = HiberTab.removeObjectKeysNotInSet(state.protectedTabIds, liveTrackedTabIds) || changed;
  changed = HiberTab.removeObjectKeysNotInSet(state.browserRejectedTabIds, liveTrackedTabIds) || changed;
  changed = HiberTab.removeObjectKeysNotInSet(state.extensionMutedTabIds, liveTrackedTabIds) || changed;

  for (const [windowKey, activeTabId] of Object.entries(state.activeTabByWindowId)) {
    if (!liveWindowIds.has(windowKey) || !liveTrackedTabIds.has(String(activeTabId))) {
      delete state.activeTabByWindowId[windowKey];
      changed = true;
    }
  }

  return changed;
};

HiberTab.removeObjectKeysNotInSet = function removeObjectKeysNotInSet(objectValue, allowedKeys) {
  let changed = false;

  for (const key of Object.keys(objectValue || {})) {
    if (!allowedKeys.has(key)) {
      delete objectValue[key];
      changed = true;
    }
  }

  return changed;
};

HiberTab.removeTabFromActiveWindowMap = function removeTabFromActiveWindowMap(state, tabId) {
  let changed = false;

  for (const [windowKey, activeTabId] of Object.entries(state.activeTabByWindowId)) {
    if (activeTabId === tabId) {
      delete state.activeTabByWindowId[windowKey];
      changed = true;
    }
  }

  return changed;
};

HiberTab.hasObjectKeys = function hasObjectKeys(value) {
  return Boolean(value) && typeof value === "object" && Object.keys(value).length > 0;
};

HiberTab.arePlainObjectsShallowEqual = function arePlainObjectsShallowEqual(left, right) {
  const leftKeys = Object.keys(left || {});
  const rightKeys = Object.keys(right || {});

  if (leftKeys.length !== rightKeys.length) {
    return false;
  }

  for (const key of leftKeys) {
    if ((left || {})[key] !== (right || {})[key]) {
      return false;
    }
  }

  return true;
};

HiberTab.safeGetTab = async function safeGetTab(tabId) {
  try {
    return await browser.tabs.get(tabId);
  } catch (_error) {
    return null;
  }
};


HiberTab.isNormalBrowserWindow = function isNormalBrowserWindow(windowInfo) {
  if (!windowInfo || !HiberTab.isUsableWindowId(windowInfo.id)) {
    return false;
  }

  return windowInfo.type === undefined || windowInfo.type === "normal";
};

HiberTab.focusedNormalWindowId = null;
HiberTab.focusedNormalWindowStateKnown = false;

HiberTab.setFocusedNormalWindowId = function setFocusedNormalWindowId(windowId) {
  HiberTab.focusedNormalWindowId = HiberTab.isUsableWindowId(windowId) ? windowId : null;
  HiberTab.focusedNormalWindowStateKnown = true;
  return HiberTab.focusedNormalWindowId;
};

HiberTab.getActuallyFocusedNormalWindowFromWindows = async function getActuallyFocusedNormalWindowFromWindows() {
  try {
    const windows = await browser.windows.getAll();
    for (const windowInfo of windows || []) {
      if (HiberTab.isNormalBrowserWindow(windowInfo) && windowInfo.focused === true) {
        return windowInfo;
      }
    }
  } catch (_error) {
    // Ignore lookup errors and behave as if no normal browser window is focused.
  }

  return null;
};

HiberTab.syncFocusedNormalWindowState = async function syncFocusedNormalWindowState() {
  const focusedWindow = await HiberTab.getActuallyFocusedNormalWindowFromWindows();
  HiberTab.setFocusedNormalWindowId(focusedWindow && focusedWindow.id);
  return focusedWindow;
};


HiberTab.clearFocusedNormalWindowIfRemoved = function clearFocusedNormalWindowIfRemoved(windowId) {
  if (HiberTab.isUsableWindowId(windowId) && HiberTab.focusedNormalWindowId === windowId) {
    HiberTab.setFocusedNormalWindowId(null);
    return true;
  }

  return false;
};

HiberTab.updateFocusedNormalWindowStateFromFocusEvent = async function updateFocusedNormalWindowStateFromFocusEvent(windowId) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    HiberTab.setFocusedNormalWindowId(null);
    return null;
  }

  try {
    const windowInfo = await browser.windows.get(windowId);
    if (HiberTab.isNormalBrowserWindow(windowInfo) && windowInfo.focused !== false) {
      HiberTab.setFocusedNormalWindowId(windowInfo.id);
      return windowInfo;
    }
  } catch (_error) {
    // If the window disappeared while processing focus, clear focused state.
  }

  HiberTab.setFocusedNormalWindowId(null);
  return null;
};

HiberTab.getFocusedNormalWindow = async function getFocusedNormalWindow() {
  if (HiberTab.focusedNormalWindowStateKnown !== true) {
    return HiberTab.syncFocusedNormalWindowState();
  }

  if (!HiberTab.isUsableWindowId(HiberTab.focusedNormalWindowId)) {
    return null;
  }

  try {
    const windowInfo = await browser.windows.get(HiberTab.focusedNormalWindowId);
    if (!HiberTab.isNormalBrowserWindow(windowInfo) || windowInfo.focused === false) {
      HiberTab.setFocusedNormalWindowId(null);
      return null;
    }

    return windowInfo;
  } catch (_error) {
    HiberTab.setFocusedNormalWindowId(null);
    return null;
  }
};

HiberTab.isFocusedWindow = async function isFocusedWindow(windowId) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    return false;
  }

  const focusedWindow = await HiberTab.getFocusedNormalWindow();
  return HiberTab.isUsableWindowId(focusedWindow && focusedWindow.id) && focusedWindow.id === windowId;
};

HiberTab.getActiveFocusedWindowTab = async function getActiveFocusedWindowTab() {
  const focusedWindow = await HiberTab.getFocusedNormalWindow();
  if (!HiberTab.isUsableWindowId(focusedWindow && focusedWindow.id)) {
    return null;
  }

  try {
    const tabs = await browser.tabs.query({ active: true, windowId: focusedWindow.id });
    return Array.isArray(tabs) && tabs.length > 0 ? tabs[0] : null;
  } catch (_error) {
    return null;
  }
};


HiberTab.getActiveCurrentWindowTab = async function getActiveCurrentWindowTab() {
  return HiberTab.getActiveFocusedWindowTab();
};


HiberTab.getFocusedNormalWindowId = async function getFocusedNormalWindowId() {
  const focusedWindow = await HiberTab.getFocusedNormalWindow();
  return HiberTab.isUsableWindowId(focusedWindow && focusedWindow.id) ? focusedWindow.id : null;
};


HiberTab.getMinimizedWindowIds = async function getMinimizedWindowIds() {
  const result = new Set();

  try {
    const windows = await browser.windows.getAll();
    for (const windowInfo of windows || []) {
      if (HiberTab.isNormalBrowserWindow(windowInfo) && windowInfo.state === "minimized") {
        result.add(windowInfo.id);
      }
    }
  } catch (_error) {
    // Ignore window lookup errors and behave as if no minimized windows were found.
  }

  return result;
};
