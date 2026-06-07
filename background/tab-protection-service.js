"use strict";

HiberTab.setTabProtection = async function setTabProtection(tabId, protectedValue) {
  await HiberTab.ensureInitialized();

  if (!HiberTab.isUsableTabId(tabId)) {
    return { ok: false, protected: false };
  }

  const settings = await HiberTab.getSettings();
  const tab = await HiberTab.safeGetTab(tabId);
  const state = await HiberTab.getSessionState();
  const key = String(tabId);

  if (!HiberTab.shouldTrackTab(tab, settings)) {
    if (state.protectedTabIds[key] === true) {
      delete state.protectedTabIds[key];
      await HiberTab.setSessionState(state);
    }

    return { ok: false, protected: false };
  }

  const nextValue = protectedValue === true;

  if (nextValue) {
    state.protectedTabIds[key] = true;
  } else {
    delete state.protectedTabIds[key];
  }

  await HiberTab.setSessionState(state);

  return { ok: true, protected: nextValue };
};

HiberTab.toggleTabProtection = async function toggleTabProtection(tabId) {
  await HiberTab.ensureInitialized();

  if (!HiberTab.isUsableTabId(tabId)) {
    return { ok: false, protected: false };
  }

  const state = await HiberTab.getSessionState();
  const nextValue = state.protectedTabIds[String(tabId)] !== true;
  return HiberTab.setTabProtection(tabId, nextValue);
};

HiberTab.clearAllTabProtections = async function clearAllTabProtections() {
  const settings = await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({});
  const originalProtectedCount = Object.keys(state.protectedTabIds).length;
  const liveProtectedTabIds = HiberTab.keepExistingTabIdsOnly(state.protectedTabIds, tabs, settings);
  const cleared = Object.keys(liveProtectedTabIds).length;

  if (originalProtectedCount === 0) {
    return { cleared: 0 };
  }

  state.protectedTabIds = {};
  await HiberTab.setSessionState(state);

  return { cleared };
};


HiberTab.setWindowTabProtections = async function setWindowTabProtections(windowId, protectedValue) {
  await HiberTab.ensureInitialized();

  if (!HiberTab.isUsableWindowId(windowId)) {
    return { changed: 0, protected: protectedValue === true };
  }

  const settings = await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({ windowId });
  const nextValue = protectedValue === true;
  let changed = 0;

  for (const tab of tabs) {
    if (!HiberTab.shouldTrackTab(tab, settings)) {
      continue;
    }

    const key = String(tab.id);
    if (nextValue) {
      if (state.protectedTabIds[key] !== true) {
        state.protectedTabIds[key] = true;
        changed += 1;
      }
    } else if (state.protectedTabIds[key] === true) {
      delete state.protectedTabIds[key];
      changed += 1;
    }
  }

  if (changed > 0) {
    await HiberTab.setSessionState(state);
  }

  return { changed, protected: nextValue };
};


HiberTab.getWindowTabProtectionSummary = async function getWindowTabProtectionSummary(windowId) {
  await HiberTab.ensureInitialized();

  if (!HiberTab.isUsableWindowId(windowId)) {
    return { trackableCount: 0, protectedCount: 0 };
  }

  const settings = await HiberTab.getSettings();
  const state = await HiberTab.getSessionState();
  const tabs = await browser.tabs.query({ windowId });
  let trackableCount = 0;
  let protectedCount = 0;

  for (const tab of tabs || []) {
    if (!HiberTab.shouldTrackTab(tab, settings)) {
      continue;
    }

    trackableCount += 1;
    if (state.protectedTabIds[String(tab.id)] === true) {
      protectedCount += 1;
    }
  }

  return { trackableCount, protectedCount };
};

HiberTab.getNextWindowTabProtectionValue = async function getNextWindowTabProtectionValue(windowId) {
  const summary = await HiberTab.getWindowTabProtectionSummary(windowId);
  return summary.protectedCount === 0;
};
