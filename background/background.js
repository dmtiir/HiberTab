"use strict";

browser.runtime.onInstalled.addListener(() => {
  HiberTab.enqueueOperation(async () => {
    const settings = await HiberTab.getSettings();
    await HiberTab.createOrUpdateAlarm();

    if (HiberTab.isSessionTrackingEnabled(settings)) {
      await HiberTab.ensureInitialized(true);
    } else {
      await HiberTab.ensureDisabledSessionState(true, settings);
    }

    await HiberTab.syncFocusedNormalWindowState();
    await HiberTab.syncContextMenuVisibility(settings);
    await HiberTab.scheduleMinimizedWindowInactiveDiscard("installed");
    await HiberTab.scheduleAutoLoadFocusedWindowTabs("installed");
  }).catch(HiberTab.logError);
});

browser.runtime.onStartup.addListener(() => {
  HiberTab.enqueueOperation(async () => {
    const settings = await HiberTab.getSettings();
    await HiberTab.createOrUpdateAlarm();

    if (HiberTab.isSessionTrackingEnabled(settings)) {
      await HiberTab.ensureInitialized(true);
    } else {
      await HiberTab.ensureDisabledSessionState(false, settings);
    }

    await HiberTab.syncFocusedNormalWindowState();
    await HiberTab.syncContextMenuVisibility(settings);
    await HiberTab.scheduleMinimizedWindowInactiveDiscard("startup");
    await HiberTab.scheduleAutoLoadFocusedWindowTabs("startup");
  }).catch(HiberTab.logError);
});

browser.alarms.onAlarm.addListener((alarm) => {
  if (HiberTab.isCheckAlarmName(alarm.name)) {
    HiberTab.enqueueOperation(() => HiberTab.discardInactiveTabs()).catch(HiberTab.logError);
    return;
  }

  if (HiberTab.isAutoLoadFocusedWindowAlarmName(alarm.name)) {
    // Intentional fast-path outside operationQueue: auto-load can be a long lazy-load
    // task, especially in the slow profile. The LazyLoadScheduler owns lazy-load
    // busy/takeover state; putting this path into operationQueue would block
    // unrelated runtime/background operations while tabs are being loaded.
    HiberTab.handleAutoLoadFocusedWindowAlarm().catch(HiberTab.logError);
  }
});

browser.tabs.onActivated.addListener((activeInfo) => {
  HiberTab.enqueueOperation(async () => {
    await HiberTab.handleTabActivated(activeInfo);
    const activeTab = await HiberTab.safeGetTab(activeInfo.tabId);
    await HiberTab.updateContextMenuProtectionCommandState(activeTab);
    await HiberTab.updateContextMenuLoadCommandState(activeTab);
  }).catch(HiberTab.logError);
});

browser.tabs.onCreated.addListener((tab) => {
  HiberTab.enqueueOperation(() => HiberTab.handleTabCreated(tab)).catch(HiberTab.logError);
});

browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  HiberTab.handleLazyLoadTabUpdated(tabId, changeInfo, tab);

  if (!changeInfo || (!changeInfo.mutedInfo && changeInfo.audible === undefined)) {
    return;
  }

  HiberTab.enqueueOperation(() => HiberTab.handleTabAudioStateChanged(tabId, changeInfo, tab)).catch(HiberTab.logError);
});

browser.tabs.onRemoved.addListener((tabId, removeInfo) => {
  HiberTab.removeLazyLoadLoadingTabFromAllWindows(tabId);
  HiberTab.enqueueOperation(() => HiberTab.handleTabRemoved(tabId, removeInfo)).catch(HiberTab.logError);
});

browser.tabs.onDetached.addListener((tabId, detachInfo) => {
  if (detachInfo && HiberTab.isUsableWindowId(detachInfo.oldWindowId)) {
    HiberTab.removeLazyLoadLoadingTab(detachInfo.oldWindowId, tabId);
  }

  HiberTab.enqueueOperation(() => HiberTab.handleTabDetached(tabId, detachInfo)).catch(HiberTab.logError);
});

browser.tabs.onAttached.addListener((tabId, attachInfo) => {
  if (attachInfo && HiberTab.isUsableWindowId(attachInfo.newWindowId)) {
    HiberTab.signalLazyLoadCapacityChanged(attachInfo.newWindowId);
  }

  HiberTab.enqueueOperation(() => HiberTab.handleTabAttached(tabId, attachInfo)).catch(HiberTab.logError);
});

browser.windows.onRemoved.addListener((windowId) => {
  HiberTab.clearLazyLoadLoadingTabsInWindow(windowId);

  if (HiberTab.isLazyLoadActiveInWindow(windowId)) {
    HiberTab.cancelActiveLazyLoad(HiberTab.LAZY_LOAD_CANCEL_REASON.WINDOW_REMOVED);
  }

  HiberTab.clearFocusedNormalWindowIfRemoved(windowId);

  HiberTab.enqueueOperation(async () => {
    await HiberTab.handleWindowRemoved(windowId);
    await HiberTab.scheduleMinimizedWindowInactiveDiscard("window-removed");
    if (!HiberTab.isUsableWindowId(HiberTab.focusedNormalWindowId)) {
      await HiberTab.clearAutoLoadFocusedWindowTimer();
    }
  }).catch(HiberTab.logError);
});

browser.windows.onFocusChanged.addListener((windowId) => {
  HiberTab.cancelLazyLoadOnFocusChanged(windowId);

  HiberTab.enqueueOperation(async () => {
    const focusedWindow = await HiberTab.updateFocusedNormalWindowStateFromFocusEvent(windowId);
    await HiberTab.handleWindowFocusChanged(windowId);
    const currentTab = await HiberTab.getActiveCurrentWindowTab();
    await HiberTab.updateContextMenuProtectionCommandState(currentTab);
    await HiberTab.updateContextMenuLoadCommandState(currentTab);
    await HiberTab.scheduleMinimizedWindowInactiveDiscard("focus-changed");

    if (HiberTab.isUsableWindowId(focusedWindow && focusedWindow.id)) {
      await HiberTab.scheduleAutoLoadFocusedWindowTabs("focus-changed");
    } else {
      await HiberTab.clearAutoLoadFocusedWindowTimer();
    }
  }).catch(HiberTab.logError);
});


if (browser.windows && browser.windows.onBoundsChanged) {
  browser.windows.onBoundsChanged.addListener((_windowInfo) => {
    HiberTab.enqueueOperation(() => HiberTab.scheduleMinimizedWindowInactiveDiscard("bounds-changed")).catch(HiberTab.logError);
  });
}

browser.menus.onClicked.addListener((info, tab) => {
  if (info && info.menuItemId === HiberTab.MENU.CANCEL_TAB_LOADING_IN_WINDOW) {
    HiberTab.handleMenuClickedWithoutQueue(info, tab).catch(HiberTab.logError);
    return;
  }

  if (info && HiberTab.isLazyLoadMenuItemId(info.menuItemId)) {
    HiberTab.runLazyLoadScheduledOperation(
      () => HiberTab.handleMenuClicked(info, tab),
      { source: HiberTab.LAZY_LOAD_SOURCE.MANUAL, allowManualTakeover: true }
    ).catch(HiberTab.logError);
    return;
  }

  HiberTab.enqueueOperation(() => HiberTab.handleMenuClicked(info, tab)).catch(HiberTab.logError);
});

if (browser.menus && browser.menus.onShown) {
  browser.menus.onShown.addListener((_info, tab) => {
    // Intentional fast-path outside operationQueue: Firefox asks for menu state
    // immediately before showing the tab context menu. Queuing this can make
    // enabled/checked state stale for the menu that is about to open.
    HiberTab.updateContextMenuCommandStateForShown(tab).catch(HiberTab.logError);
  });
}


browser.runtime.onMessage.addListener((message) => {
  if (!message || typeof message.type !== "string") {
    return false;
  }

  if (message.type === "cancel-tab-loading-in-window") {
    return HiberTab.handleRuntimeMessageWithoutQueue(message).catch((error) => {
      HiberTab.logError(error);
      throw error;
    });
  }

  if (HiberTab.isLazyLoadRuntimeMessageType(message.type)) {
    return HiberTab.runLazyLoadScheduledOperation(
      () => HiberTab.handleRuntimeMessage(message),
      { source: HiberTab.LAZY_LOAD_SOURCE.MANUAL, allowManualTakeover: true }
    ).catch((error) => {
      HiberTab.logError(error);
      throw error;
    });
  }

  return HiberTab.enqueueOperation(() => HiberTab.handleRuntimeMessage(message)).catch((error) => {
    HiberTab.logError(error);
    throw error;
  });
});
