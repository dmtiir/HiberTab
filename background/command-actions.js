"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.setCurrentTabProtectionFromCommand = async function setCurrentTabProtectionFromCommand(protectedValue) {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return { ok: false, protected: false };
  }

  const result = await HiberTab.setTabProtection(currentTab.id, protectedValue === true);
  await HiberTab.updateContextMenuProtectionCommandState(currentTab);
  await HiberTab.updateContextMenuInfoState();
  return result;
};

HiberTab.discardAllInactiveFromCommand = async function discardAllInactiveFromCommand() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  const result = HiberTab.hasUsableTabId(currentTab)
    ? await HiberTab.discardAllExceptTab(currentTab.id)
    : await HiberTab.discardAllExceptTab(null);

  await HiberTab.updateContextMenuInfoState();
  return result;
};


HiberTab.discardInactiveInCurrentWindowFromCommand = async function discardInactiveInCurrentWindowFromCommand() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const result = await HiberTab.discardInactiveTabsInWindow(currentTab.windowId);
  await HiberTab.updateContextMenuInfoState();
  return result;
};

HiberTab.discardUnprotectedInactiveInCurrentWindowFromCommand = async function discardUnprotectedInactiveInCurrentWindowFromCommand() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const result = await HiberTab.discardUnprotectedInactiveTabsInWindow(currentTab.windowId);
  await HiberTab.updateContextMenuInfoState();
  return result;
};

HiberTab.discardAudibleTabsInCurrentWindowFromCommand = async function discardAudibleTabsInCurrentWindowFromCommand() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const result = await HiberTab.discardAudibleTabsInWindow(currentTab.windowId);
  await HiberTab.updateContextMenuInfoState();
  return result;
};

HiberTab.discardAllUnprotectedInactiveFromCommand = async function discardAllUnprotectedInactiveFromCommand() {
  const settings = await HiberTab.getSettings();
  const activeWindowId = await HiberTab.getSoftManualDiscardActiveWindowId(settings);
  const result = await HiberTab.discardAllUnprotectedInactiveTabs(null, activeWindowId);
  await HiberTab.updateContextMenuInfoState();
  return result;
};

HiberTab.discardOtherWindowsFromCommand = async function discardOtherWindowsFromCommand() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const result = await HiberTab.discardOtherWindows(currentTab.windowId);
  await HiberTab.updateContextMenuInfoState();
  return result;
};

HiberTab.discardUnprotectedOtherWindowsFromCommand = async function discardUnprotectedOtherWindowsFromCommand() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return HiberTab.createEmptyDiscardResult();
  }

  const result = await HiberTab.discardUnprotectedOtherWindows(currentTab.windowId);
  await HiberTab.updateContextMenuInfoState();
  return result;
};

HiberTab.setCurrentWindowTabsProtectionFromCommand = async function setCurrentWindowTabsProtectionFromCommand(protectedValue) {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return { changed: 0, protected: protectedValue === true };
  }

  const result = await HiberTab.setWindowTabProtections(currentTab.windowId, protectedValue === true);
  await HiberTab.updateContextMenuProtectionCommandState(currentTab);
  await HiberTab.updateContextMenuInfoState();
  return result;
};

HiberTab.loadAllTabsInCurrentWindowFromCommand = async function loadAllTabsInCurrentWindowFromCommand() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return HiberTab.createEmptyLoadResult();
  }

  const result = await HiberTab.loadAllTabsInWindow(currentTab.windowId);
  await HiberTab.updateContextMenuInfoState();
  await HiberTab.updateContextMenuLoadCommandState(currentTab);
  return result;
};


HiberTab.cancelTabLoadingInCurrentWindowFromCommand = async function cancelTabLoadingInCurrentWindowFromCommand() {
  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return { canceled: false };
  }

  const result = HiberTab.cancelLazyLoadInWindow(currentTab.windowId);
  await HiberTab.updateContextMenuLoadCommandState(currentTab);
  return result;
};
