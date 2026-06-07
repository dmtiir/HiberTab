"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.getToolbarPopupState = async function getToolbarPopupState() {
  await HiberTab.refreshI18nAndContextMenu();
  await HiberTab.syncContextMenuPrivateAccessState();

  const settings = await HiberTab.getSettings();
  if (HiberTab.isSessionTrackingEnabled(settings)) {
    await HiberTab.ensureInitialized();
  } else {
    await HiberTab.ensureDisabledSessionState(false, settings);
  }
  const state = await HiberTab.getSessionState();
  const stats = await HiberTab.buildStatsMenuState(settings, state);
  if (stats.stateChanged === true) {
    await HiberTab.setSessionState(state);
  }

  const currentTab = await HiberTab.getActiveCurrentWindowTab();
  const currentTabTrackable = HiberTab.shouldTrackTab(currentTab, settings);
  const currentTabProtected = currentTabTrackable
    ? state.protectedTabIds[String(currentTab.id)] === true
    : false;
  const commandAvailability = await HiberTab.buildTabCommandAvailability(currentTab, settings, state);

  return {
    settings,
    statusTitle: stats.title,
    currentTabProtected,
    currentTabTrackable,
    commandAvailability
  };
};

