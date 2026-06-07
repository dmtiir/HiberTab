"use strict";

HiberTab.buildStatsMenuState = async function buildStatsMenuState(settings, state) {
  await HiberTab.ensureI18nLoaded();
  const tabs = await browser.tabs.query({});
  const liveTrackedTabIds = new Set();
  let loaded = 0;
  let unloaded = 0;
  let protectedCount = 0;

  for (const tab of tabs) {
    if (!HiberTab.hasUsableTabId(tab)) {
      continue;
    }

    if (!HiberTab.shouldTrackTab(tab, settings)) {
      continue;
    }

    const tabKey = String(tab.id);
    liveTrackedTabIds.add(tabKey);

    if (tab.discarded === true) {
      unloaded += 1;
    } else {
      loaded += 1;
    }

    if (state.protectedTabIds[tabKey] === true) {
      protectedCount += 1;
    }
  }

  const stateChanged = HiberTab.removeObjectKeysNotInSet(state.protectedTabIds, liveTrackedTabIds);

  const limiterText = settings.loadedTabsLimiterEnabled === true
    ? String(settings.maxLoadedTabsLimit)
    : HiberTab.i18nOr("offShort", "Off");

  const title = HiberTab.i18nOr("statsEnabled", `Loaded ${loaded}, Discarded ${unloaded}, Protected ${protectedCount}, Limit: ${limiterText}`, [
    String(loaded),
    String(unloaded),
    String(protectedCount),
    limiterText
  ]);

  return {
    title,
    protectedCount,
    stateChanged
  };
};
