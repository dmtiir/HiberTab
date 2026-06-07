"use strict";

HiberTab.applySettingsSideEffects = async function applySettingsSideEffects(previousSettings, changedSettings) {
  const nextSettings = await HiberTab.getSettings();
  const wasSessionTrackingEnabled = HiberTab.isSessionTrackingEnabled(previousSettings);
  const isSessionTrackingEnabled = HiberTab.isSessionTrackingEnabled(nextSettings);

  if (HiberTab.hasAlarmRelevantSettingsChange(previousSettings, nextSettings, changedSettings)) {
    await HiberTab.createOrUpdateAlarm();
  }

  if (changedSettings && changedSettings.showInContextMenu !== undefined) {
    await HiberTab.syncContextMenuVisibility(nextSettings);
  } else if (HiberTab.hasContextMenuSettingsChange(previousSettings, nextSettings, changedSettings)) {
    await HiberTab.updateContextMenuSettingsState(nextSettings);
  }

  if (changedSettings && changedSettings.unloadMinimizedWindowInactiveTabsEnabled !== undefined) {
    if (nextSettings.unloadMinimizedWindowInactiveTabsEnabled === true) {
      await HiberTab.scheduleMinimizedWindowInactiveDiscard("setting-enabled");
    } else {
      HiberTab.clearScheduledMinimizedWindowInactiveDiscard();
    }
  }

  if (changedSettings && changedSettings.autoLoadFocusedWindowTabsEnabled !== undefined) {
    await HiberTab.handleAutoLoadFocusedWindowSettingChanged(previousSettings, nextSettings);
  }

  if (wasSessionTrackingEnabled !== isSessionTrackingEnabled) {
    if (isSessionTrackingEnabled === true) {
      await HiberTab.ensureInitialized(true);
    } else {
      await HiberTab.ensureDisabledSessionState(true, nextSettings);
    }

    return;
  }

  if (HiberTab.hasSessionTrackingSettingsChange(previousSettings, nextSettings, changedSettings)) {
    if (isSessionTrackingEnabled === true) {
      await HiberTab.ensureInitialized(true);
    } else {
      await HiberTab.ensureDisabledSessionState(true, nextSettings);
    }
  }
};

HiberTab.hasAlarmRelevantSettingsChange = function hasAlarmRelevantSettingsChange(previousSettings, nextSettings, changedSettings) {
  if (!changedSettings) {
    return false;
  }

  return (
    (changedSettings.autoDiscardEnabled !== undefined &&
      previousSettings.autoDiscardEnabled !== nextSettings.autoDiscardEnabled) ||
    (changedSettings.loadedTabsLimiterEnabled !== undefined &&
      previousSettings.loadedTabsLimiterEnabled !== nextSettings.loadedTabsLimiterEnabled) ||
    (changedSettings.unloadMinimizedWindowInactiveTabsEnabled !== undefined &&
      previousSettings.unloadMinimizedWindowInactiveTabsEnabled !== nextSettings.unloadMinimizedWindowInactiveTabsEnabled) ||
    (changedSettings.unloadWhenBrowserInactiveEnabled !== undefined &&
      previousSettings.unloadWhenBrowserInactiveEnabled !== nextSettings.unloadWhenBrowserInactiveEnabled) ||
    (changedSettings.checkPeriodMinutes !== undefined &&
      previousSettings.checkPeriodMinutes !== nextSettings.checkPeriodMinutes)
  );
};

HiberTab.hasSessionTrackingSettingsChange = function hasSessionTrackingSettingsChange(previousSettings, nextSettings, changedSettings) {
  if (!changedSettings) {
    return false;
  }

  return (
    (changedSettings.allowPrivateTabs !== undefined &&
      previousSettings.allowPrivateTabs !== nextSettings.allowPrivateTabs) ||
    (changedSettings.recentlyUsedTabsProtectionEnabled !== undefined &&
      previousSettings.recentlyUsedTabsProtectionEnabled !== nextSettings.recentlyUsedTabsProtectionEnabled) ||
    (changedSettings.unloadWhenBrowserInactiveEnabled !== undefined &&
      previousSettings.unloadWhenBrowserInactiveEnabled !== nextSettings.unloadWhenBrowserInactiveEnabled)
  );
};
