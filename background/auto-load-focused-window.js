"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.AUTO_LOAD_FOCUSED_WINDOW = Object.freeze({
  debounceMs: 500
});

HiberTab.clearAutoLoadFocusedWindowTimer = async function clearAutoLoadFocusedWindowTimer() {
  try {
    await browser.alarms.clear(HiberTab.AUTO_LOAD_FOCUSED_WINDOW_ALARM_NAME);
  } catch (_error) {
    // Ignore alarm clear failures; the alarm handler re-checks settings/focus before loading.
  }
};

HiberTab.scheduleAutoLoadFocusedWindowTabs = async function scheduleAutoLoadFocusedWindowTabs(reason = "focus-changed") {
  const settings = await HiberTab.getSettings();
  if (settings.autoLoadFocusedWindowTabsEnabled !== true) {
    await HiberTab.clearAutoLoadFocusedWindowTimer();
    return false;
  }

  const focusedWindow = await HiberTab.getFocusedNormalWindow();
  if (!HiberTab.isUsableWindowId(focusedWindow && focusedWindow.id)) {
    await HiberTab.clearAutoLoadFocusedWindowTimer();
    return false;
  }

  await HiberTab.clearAutoLoadFocusedWindowTimer();
  await browser.alarms.create(HiberTab.AUTO_LOAD_FOCUSED_WINDOW_ALARM_NAME, {
    when: Date.now() + HiberTab.AUTO_LOAD_FOCUSED_WINDOW.debounceMs
  });

  HiberTab.pendingAutoLoadFocusedWindowReason = reason;
  return true;
};

HiberTab.handleAutoLoadFocusedWindowAlarm = async function handleAutoLoadFocusedWindowAlarm() {
  const reason = typeof HiberTab.pendingAutoLoadFocusedWindowReason === "string"
    ? HiberTab.pendingAutoLoadFocusedWindowReason
    : "debounced-focus";
  HiberTab.pendingAutoLoadFocusedWindowReason = null;
  return HiberTab.startAutoLoadFocusedWindowTabs(reason);
};

HiberTab.startAutoLoadFocusedWindowTabs = async function startAutoLoadFocusedWindowTabs(reason = "focus-changed") {
  const settings = await HiberTab.getSettings();
  if (settings.autoLoadFocusedWindowTabsEnabled !== true) {
    return HiberTab.createEmptyLoadResult();
  }

  const currentTab = await HiberTab.getActiveFocusedWindowTab();
  if (!HiberTab.hasUsableTabId(currentTab)) {
    return HiberTab.createEmptyLoadResult();
  }

  if (await HiberTab.hasLazyLoadCandidatesInWindow(currentTab.windowId) !== true) {
    return HiberTab.createEmptyLoadResult();
  }

  return HiberTab.runLazyLoadScheduledOperation(
    () => HiberTab.loadAllTabsInWindowWithOptions(currentTab.windowId, {
      source: HiberTab.LAZY_LOAD_SOURCE.AUTO_FOCUSED_WINDOW,
      cancelOnFocusLost: false,
      requireFocusedAtStart: true,
      autoLoadReason: reason
    }),
    {
      source: HiberTab.LAZY_LOAD_SOURCE.AUTO_FOCUSED_WINDOW,
      allowManualTakeover: false
    }
  );
};

HiberTab.hasLazyLoadCandidatesInWindow = async function hasLazyLoadCandidatesInWindow(windowId) {
  if (!HiberTab.isUsableWindowId(windowId) || await HiberTab.isFocusedWindow(windowId) !== true) {
    return false;
  }

  try {
    const tabs = await browser.tabs.query({ windowId });
    return (tabs || []).some((tab) => HiberTab.isLazyWindowLoadCandidate(tab));
  } catch (_error) {
    return false;
  }
};

HiberTab.handleAutoLoadFocusedWindowSettingChanged = async function handleAutoLoadFocusedWindowSettingChanged(previousSettings, nextSettings) {
  const wasEnabled = previousSettings && previousSettings.autoLoadFocusedWindowTabsEnabled === true;
  const isEnabled = nextSettings && nextSettings.autoLoadFocusedWindowTabsEnabled === true;

  if (wasEnabled === isEnabled) {
    return false;
  }

  if (isEnabled === true) {
    return HiberTab.scheduleAutoLoadFocusedWindowTabs("setting-enabled");
  }

  await HiberTab.clearAutoLoadFocusedWindowTimer();
  HiberTab.cancelActiveAutoFocusedWindowLazyLoad(HiberTab.LAZY_LOAD_CANCEL_REASON.SETTING_DISABLED);
  return true;
};

HiberTab.isAutoLoadFocusedWindowAlarmName = function isAutoLoadFocusedWindowAlarmName(alarmName) {
  return alarmName === HiberTab.AUTO_LOAD_FOCUSED_WINDOW_ALARM_NAME;
};
