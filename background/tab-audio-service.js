"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.createAudioCommandResult = function createAudioCommandResult(values = {}) {
  return {
    requested: Math.max(0, Number(values.requested) || 0),
    changed: Math.max(0, Number(values.changed) || 0),
    skipped: Math.max(0, Number(values.skipped) || 0),
    failed: Math.max(0, Number(values.failed) || 0)
  };
};

HiberTab.isAudibleUnmutedTab = function isAudibleUnmutedTab(tab) {
  return HiberTab.hasUsableTabId(tab) &&
    tab.audible === true &&
    (!tab.mutedInfo || tab.mutedInfo.muted !== true);
};

HiberTab.isMutedTab = function isMutedTab(tab) {
  return HiberTab.hasUsableTabId(tab) &&
    tab.mutedInfo &&
    tab.mutedInfo.muted === true;
};

HiberTab.isTabMutedByThisExtension = function isTabMutedByThisExtension(tab) {
  if (!HiberTab.hasUsableTabId(tab) || !tab.mutedInfo || tab.mutedInfo.muted !== true) {
    return false;
  }

  if (tab.mutedInfo.reason !== "extension") {
    return false;
  }

  if (typeof tab.mutedInfo.extensionId === "string" &&
    browser.runtime &&
    typeof browser.runtime.id === "string") {
    return tab.mutedInfo.extensionId === browser.runtime.id;
  }

  return true;
};

HiberTab.muteAudibleTabsInWindow = async function muteAudibleTabsInWindow(windowId) {
  if (!HiberTab.isUsableWindowId(windowId) || await HiberTab.isFocusedWindow(windowId) !== true) {
    return HiberTab.createAudioCommandResult();
  }

  let tabs;
  try {
    tabs = await browser.tabs.query({ windowId });
  } catch (error) {
    if (typeof HiberTab.logError === "function") {
      HiberTab.logError(error);
    }
    return HiberTab.createAudioCommandResult({ failed: 1 });
  }

  const candidates = (tabs || []).filter((tab) => HiberTab.isAudibleUnmutedTab(tab));
  const result = HiberTab.createAudioCommandResult({ requested: candidates.length });
  if (candidates.length <= 0) {
    return result;
  }

  const state = await HiberTab.getSessionState();
  let stateChanged = false;

  for (const tab of candidates) {
    try {
      await browser.tabs.update(tab.id, { muted: true });
      state.extensionMutedTabIds[String(tab.id)] = true;
      stateChanged = true;
      result.changed += 1;
    } catch (error) {
      if (typeof HiberTab.logError === "function") {
        HiberTab.logError(error);
      }
      result.failed += 1;
    }
  }

  if (stateChanged === true) {
    await HiberTab.setSessionState(state);
  }

  return result;
};

HiberTab.unmuteMutedTabsInWindow = async function unmuteMutedTabsInWindow(windowId) {
  if (!HiberTab.isUsableWindowId(windowId) || await HiberTab.isFocusedWindow(windowId) !== true) {
    return HiberTab.createAudioCommandResult();
  }

  let tabs;
  try {
    tabs = await browser.tabs.query({ windowId });
  } catch (error) {
    if (typeof HiberTab.logError === "function") {
      HiberTab.logError(error);
    }
    return HiberTab.createAudioCommandResult({ failed: 1 });
  }

  const targetTabs = (tabs || []).filter((tab) => HiberTab.isMutedTab(tab));
  const result = HiberTab.createAudioCommandResult({ requested: targetTabs.length });
  if (targetTabs.length <= 0) {
    return result;
  }

  const state = await HiberTab.getSessionState();
  let stateChanged = false;

  for (const tab of targetTabs) {
    const key = String(tab.id);

    try {
      await browser.tabs.update(tab.id, { muted: false });
      if (state.extensionMutedTabIds && state.extensionMutedTabIds[key] === true) {
        delete state.extensionMutedTabIds[key];
        stateChanged = true;
      }
      result.changed += 1;
    } catch (error) {
      if (typeof HiberTab.logError === "function") {
        HiberTab.logError(error);
      }
      result.failed += 1;
    }
  }

  if (stateChanged === true) {
    await HiberTab.setSessionState(state);
  }

  return result;
};

HiberTab.handleTabMutedInfoChanged = async function handleTabMutedInfoChanged(tabId, tab = null) {
  if (!HiberTab.isUsableTabId(tabId)) {
    return;
  }

  const state = await HiberTab.getSessionState();
  const key = String(tabId);
  if (!state.extensionMutedTabIds || state.extensionMutedTabIds[key] !== true) {
    return;
  }

  const currentTab = HiberTab.hasUsableTabId(tab) ? tab : await HiberTab.safeGetTab(tabId);
  if (HiberTab.isTabMutedByThisExtension(currentTab) === true) {
    return;
  }

  delete state.extensionMutedTabIds[key];
  await HiberTab.setSessionState(state);
};

HiberTab.handleTabAudioStateChanged = async function handleTabAudioStateChanged(tabId, changeInfo, tab = null) {
  if (!changeInfo) {
    return;
  }

  if (changeInfo.mutedInfo) {
    await HiberTab.handleTabMutedInfoChanged(tabId, tab);
  }

  if (changeInfo.audible !== undefined && typeof HiberTab.tryUpdateCurrentContextMenuCommandState === "function") {
    await HiberTab.tryUpdateCurrentContextMenuCommandState();
  }
};

HiberTab.muteAudibleTabsInCurrentWindowFromCommand = async function muteAudibleTabsInCurrentWindowFromCommand() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return HiberTab.createAudioCommandResult();
  }

  const result = await HiberTab.muteAudibleTabsInWindow(currentTab.windowId);
  await HiberTab.updateContextMenuLoadCommandState(currentTab);
  return result;
};

HiberTab.unmuteMutedTabsInCurrentWindowFromCommand = async function unmuteMutedTabsInCurrentWindowFromCommand() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return HiberTab.createAudioCommandResult();
  }

  const result = await HiberTab.unmuteMutedTabsInWindow(currentTab.windowId);
  await HiberTab.updateContextMenuLoadCommandState(currentTab);
  return result;
};
