"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.activeLazyLoadTask = null;
HiberTab.nextLazyLoadTaskId = 1;

HiberTab.LAZY_LOAD_SOURCE = Object.freeze({
  MANUAL: "manual",
  AUTO_FOCUSED_WINDOW: "auto-focused-window"
});

HiberTab.LAZY_LOAD_CANCEL_REASON = Object.freeze({
  USER: "user",
  FOCUS_LOST: "focus-lost",
  MANUAL_OVERRIDE: "manual-override",
  SETTING_DISABLED: "setting-disabled",
  WINDOW_REMOVED: "window-removed",
  ERROR: "error"
});

HiberTab.LAZY_LOAD_TAB_STATUS = Object.freeze({
  STARTED: "started",
  SKIPPED: "skipped",
  FAILED: "failed",
  CANCELED: "canceled"
});

HiberTab.loadAllTabsInWindow = async function loadAllTabsInWindow(windowId) {
  return HiberTab.loadAllTabsInWindowWithOptions(windowId, {
    source: HiberTab.LAZY_LOAD_SOURCE.MANUAL,
    cancelOnFocusLost: false
  });
};

HiberTab.loadAllTabsInWindowWithOptions = async function loadAllTabsInWindowWithOptions(windowId, options = {}) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    return HiberTab.createEmptyLoadResult();
  }

  const startOptions = HiberTab.normalizeLazyLoadStartOptions(options);
  if (startOptions.requireFocusedAtStart === true && await HiberTab.isFocusedWindow(windowId) !== true) {
    return HiberTab.createCanceledLoadResult(HiberTab.LAZY_LOAD_CANCEL_REASON.FOCUS_LOST);
  }

  if (startOptions.cancelOnFocusLost === true && await HiberTab.isFocusedWindow(windowId) !== true) {
    return HiberTab.createCanceledLoadResult(HiberTab.LAZY_LOAD_CANCEL_REASON.FOCUS_LOST);
  }

  if (HiberTab.hasActiveLazyLoadTask()) {
    return HiberTab.createBusyLoadResult();
  }

  const settings = HiberTab.normalizeSettings(await HiberTab.getSettings());
  const task = HiberTab.createLazyLoadTask(windowId, {
    ...startOptions,
    speedProfile: settings.tabLoadingSpeedProfile
  });
  HiberTab.activeLazyLoadTask = task;

  if (typeof HiberTab.tryUpdateCurrentContextMenuCommandState === "function") {
    await HiberTab.tryUpdateCurrentContextMenuCommandState();
  }

  try {
    if (await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
      return HiberTab.createCanceledLoadResult(task.cancelReason);
    }

    let tabs;
    try {
      tabs = await browser.tabs.query({ windowId });
    } catch (_error) {
      task.canceled = true;
      task.cancelReason = HiberTab.LAZY_LOAD_CANCEL_REASON.WINDOW_REMOVED;
      return HiberTab.createCanceledLoadResult(task.cancelReason);
    }

    if (await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
      return HiberTab.createCanceledLoadResult(task.cancelReason);
    }

    const tabIds = [];
    for (const tab of tabs || []) {
      if (HiberTab.isLazyWindowLoadCandidateForTask(tab, task)) {
        tabIds.push(tab.id);
      }
    }

    return await HiberTab.loadTabsLazily(tabIds, {
      ...startOptions,
      lazyLoadTask: task
    });
  } finally {
    if (HiberTab.activeLazyLoadTask && HiberTab.activeLazyLoadTask.taskId === task.taskId) {
      HiberTab.activeLazyLoadTask = null;
    }
  }
};

HiberTab.normalizeLazyLoadStartOptions = function normalizeLazyLoadStartOptions(options = {}) {
  return {
    source: typeof options.source === "string" ? options.source : HiberTab.LAZY_LOAD_SOURCE.MANUAL,
    cancelOnFocusLost: options && options.cancelOnFocusLost === false ? false : true,
    requireFocusedAtStart: options && options.requireFocusedAtStart === true,
    speedProfile: HiberTab.getLazyLoadSpeedProfile(options)
  };
};

HiberTab.createLazyLoadTask = function createLazyLoadTask(windowId, options = {}) {
  const normalizedOptions = HiberTab.normalizeLazyLoadStartOptions(options);
  return {
    taskId: HiberTab.nextLazyLoadTaskId++,
    windowId,
    source: normalizedOptions.source,
    cancelOnFocusLost: normalizedOptions.cancelOnFocusLost,
    requireFocusedAtStart: normalizedOptions.requireFocusedAtStart,
    speedProfile: normalizedOptions.speedProfile,
    canceled: false,
    cancelReason: null,
    startedAt: Date.now()
  };
};

HiberTab.hasActiveLazyLoadTask = function hasActiveLazyLoadTask() {
  return Boolean(HiberTab.activeLazyLoadTask);
};

HiberTab.isLazyLoadActiveInWindow = function isLazyLoadActiveInWindow(windowId) {
  return HiberTab.isUsableWindowId(windowId) &&
    Boolean(HiberTab.activeLazyLoadTask) &&
    HiberTab.activeLazyLoadTask.windowId === windowId;
};

HiberTab.cancelActiveLazyLoad = function cancelActiveLazyLoad(reason = HiberTab.LAZY_LOAD_CANCEL_REASON.USER) {
  const task = HiberTab.activeLazyLoadTask;
  if (!task) {
    return { canceled: false, reason: null };
  }

  HiberTab.cancelLazyLoadTask(task, reason);
  return { canceled: true, reason };
};


HiberTab.isActiveLazyLoadTaskAutoFocusedWindow = function isActiveLazyLoadTaskAutoFocusedWindow() {
  return Boolean(HiberTab.activeLazyLoadTask) &&
    HiberTab.activeLazyLoadTask.source === HiberTab.LAZY_LOAD_SOURCE.AUTO_FOCUSED_WINDOW;
};

HiberTab.cancelActiveAutoFocusedWindowLazyLoad = function cancelActiveAutoFocusedWindowLazyLoad(reason = HiberTab.LAZY_LOAD_CANCEL_REASON.SETTING_DISABLED) {
  if (!HiberTab.isActiveLazyLoadTaskAutoFocusedWindow()) {
    return { canceled: false, reason: null };
  }

  return HiberTab.cancelActiveLazyLoad(reason);
};

HiberTab.cancelLazyLoadInWindow = function cancelLazyLoadInWindow(windowId) {
  if (!HiberTab.isUsableWindowId(windowId) || !HiberTab.isLazyLoadActiveInWindow(windowId)) {
    return { canceled: false, reason: null };
  }

  if (HiberTab.isLazyLoadActiveInWindowUserCancelable(windowId) !== true) {
    return { canceled: false, reason: "not-cancelable" };
  }

  return HiberTab.cancelActiveLazyLoad(HiberTab.LAZY_LOAD_CANCEL_REASON.USER);
};

HiberTab.isLazyLoadTaskCanceled = function isLazyLoadTaskCanceled(task) {
  return Boolean(task && task.canceled === true);
};

HiberTab.cancelLazyLoadTask = function cancelLazyLoadTask(task, reason = HiberTab.LAZY_LOAD_CANCEL_REASON.USER) {
  if (!task) {
    return false;
  }

  task.canceled = true;
  task.cancelReason = reason || HiberTab.LAZY_LOAD_CANCEL_REASON.USER;

  return true;
};

HiberTab.ensureLazyLoadTaskCanContinue = async function ensureLazyLoadTaskCanContinue(task) {
  if (HiberTab.isLazyLoadTaskCanceled(task)) {
    return false;
  }

  if (task && task.cancelOnFocusLost === true && await HiberTab.isFocusedWindow(task.windowId) !== true) {
    HiberTab.cancelLazyLoadTask(task, HiberTab.LAZY_LOAD_CANCEL_REASON.FOCUS_LOST);
    return false;
  }

  return true;
};

HiberTab.cancelLazyLoadOnFocusChanged = function cancelLazyLoadOnFocusChanged(focusedWindowId) {
  const task = HiberTab.activeLazyLoadTask;
  if (!task || task.cancelOnFocusLost !== true) {
    return { canceled: false, reason: null };
  }

  if (HiberTab.isUsableWindowId(focusedWindowId) && focusedWindowId === task.windowId) {
    return { canceled: false, reason: null };
  }

  HiberTab.cancelLazyLoadTask(task, HiberTab.LAZY_LOAD_CANCEL_REASON.FOCUS_LOST);
  return { canceled: true, reason: HiberTab.LAZY_LOAD_CANCEL_REASON.FOCUS_LOST };
};

HiberTab.isLazyWindowLoadCandidate = function isLazyWindowLoadCandidate(tab) {
  return HiberTab.hasUsableTabId(tab) &&
    tab.active !== true &&
    tab.discarded === true;
};

HiberTab.isLazyWindowLoadCandidateForTask = function isLazyWindowLoadCandidateForTask(tab, task) {
  return HiberTab.isLazyWindowLoadCandidate(tab) &&
    Boolean(task) &&
    tab.windowId === task.windowId;
};

HiberTab.loadTabsLazily = async function loadTabsLazily(tabIds, options = {}) {
  const task = options && options.lazyLoadTask;
  if (HiberTab.isLazyLoadTaskSlow(task)) {
    return HiberTab.loadTabsLazilySlow(tabIds, options);
  }

  return HiberTab.loadTabsLazilyFast(tabIds, options);
};

HiberTab.loadTabsLazilyFast = async function loadTabsLazilyFast(tabIds, options = {}) {
  const task = options && options.lazyLoadTask;
  const result = HiberTab.createLoadResult({
    requested: Array.isArray(tabIds) ? tabIds.length : 0
  });

  if (!Array.isArray(tabIds) || tabIds.length <= 0) {
    return result;
  }

  const totalCount = tabIds.length;
  const epochSize = HiberTab.getLazyLoadDispatchEpochSize(totalCount);

  for (let startIndex = 0; startIndex < totalCount; startIndex += epochSize) {
    if (await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
      HiberTab.markLoadResultCanceled(result, task && task.cancelReason);
      break;
    }

    const epochTabIds = tabIds.slice(startIndex, startIndex + epochSize);
    const statuses = await Promise.all(epochTabIds.map((tabId) => HiberTab.loadLazyWindowTabWithoutActivation(tabId, options)));

    for (const status of statuses) {
      if (status === HiberTab.LAZY_LOAD_TAB_STATUS.STARTED) {
        result.started += 1;
      } else if (status === HiberTab.LAZY_LOAD_TAB_STATUS.SKIPPED) {
        result.skipped += 1;
      } else if (status === HiberTab.LAZY_LOAD_TAB_STATUS.CANCELED) {
        HiberTab.markLoadResultCanceled(result, task && task.cancelReason);
      } else {
        result.failed += 1;
      }
    }

    if (result.canceled === true || await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
      HiberTab.markLoadResultCanceled(result, task && task.cancelReason);
      break;
    }

    await HiberTab.waitAfterLazyLoadDispatchEpoch(task, result, Math.min(startIndex + epochSize, totalCount), totalCount);
  }

  return result;
};

HiberTab.loadTabsLazilySlow = async function loadTabsLazilySlow(tabIds, options = {}) {
  const task = options && options.lazyLoadTask;
  const result = HiberTab.createLoadResult({
    requested: Array.isArray(tabIds) ? tabIds.length : 0
  });

  if (!Array.isArray(tabIds) || tabIds.length <= 0) {
    return result;
  }

  for (let index = 0; index < tabIds.length; index += 1) {
    if (await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
      HiberTab.markLoadResultCanceled(result, task && task.cancelReason);
      break;
    }

    const tabId = tabIds[index];
    const tabBeforeCapacityWait = await HiberTab.safeGetTab(tabId);
    if (await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
      HiberTab.markLoadResultCanceled(result, task && task.cancelReason);
      break;
    }

    let status;
    if (!HiberTab.isLazyWindowLoadCandidateForTask(tabBeforeCapacityWait, task)) {
      status = HiberTab.LAZY_LOAD_TAB_STATUS.SKIPPED;
    } else {
      await HiberTab.waitBeforeLazyLoadSlowStep(task);
      if (await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
        HiberTab.markLoadResultCanceled(result, task && task.cancelReason);
        break;
      }

      status = await HiberTab.loadLazyWindowTabWithoutActivation(tabId, options);
    }

    if (status === HiberTab.LAZY_LOAD_TAB_STATUS.STARTED) {
      result.started += 1;
    } else if (status === HiberTab.LAZY_LOAD_TAB_STATUS.SKIPPED) {
      result.skipped += 1;
    } else if (status === HiberTab.LAZY_LOAD_TAB_STATUS.CANCELED) {
      HiberTab.markLoadResultCanceled(result, task && task.cancelReason);
      break;
    } else {
      result.failed += 1;
    }

    if (await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
      HiberTab.markLoadResultCanceled(result, task && task.cancelReason);
      break;
    }
  }

  return result;
};

HiberTab.loadLazyWindowTabWithoutActivation = async function loadLazyWindowTabWithoutActivation(tabId, options = {}) {
  const task = options && options.lazyLoadTask;
  if (await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
    return HiberTab.LAZY_LOAD_TAB_STATUS.CANCELED;
  }

  if (!HiberTab.isUsableTabId(tabId)) {
    return HiberTab.LAZY_LOAD_TAB_STATUS.FAILED;
  }

  const currentTab = await HiberTab.safeGetTab(tabId);
  if (await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
    return HiberTab.LAZY_LOAD_TAB_STATUS.CANCELED;
  }

  if (!HiberTab.isLazyWindowLoadCandidateForTask(currentTab, task)) {
    return HiberTab.LAZY_LOAD_TAB_STATUS.SKIPPED;
  }

  const reloaded = await HiberTab.reloadTabWithoutActivation(tabId);
  if (reloaded === true) {
    if (HiberTab.shouldTrackLazyLoadLoadingCapacity(task) === true &&
      task &&
      HiberTab.isUsableWindowId(task.windowId) &&
      typeof HiberTab.addLazyLoadLoadingTab === "function") {
      HiberTab.addLazyLoadLoadingTab(task.windowId, tabId);
    }

    return HiberTab.LAZY_LOAD_TAB_STATUS.STARTED;
  }

  if (await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
    return HiberTab.LAZY_LOAD_TAB_STATUS.CANCELED;
  }

  return HiberTab.LAZY_LOAD_TAB_STATUS.FAILED;
};

HiberTab.reloadTabWithoutActivation = async function reloadTabWithoutActivation(tabId) {
  if (!HiberTab.isUsableTabId(tabId)) {
    return false;
  }

  try {
    await browser.tabs.reload(tabId);
    return true;
  } catch (error) {
    if (typeof HiberTab.logError === "function") {
      HiberTab.logError(error);
    }
    return false;
  }
};


HiberTab.createLoadResult = function createLoadResult(overrides = {}) {
  return {
    requested: 0,
    started: 0,
    skipped: 0,
    failed: 0,
    canceled: false,
    busy: false,
    reason: null,
    ...overrides
  };
};

HiberTab.createEmptyLoadResult = function createEmptyLoadResult() {
  return HiberTab.createLoadResult();
};

HiberTab.createBusyLoadResult = function createBusyLoadResult() {
  return HiberTab.createLoadResult({
    busy: true,
    reason: "busy"
  });
};


HiberTab.createCanceledLoadResult = function createCanceledLoadResult(reason = HiberTab.LAZY_LOAD_CANCEL_REASON.USER) {
  return HiberTab.createLoadResult({
    canceled: true,
    reason
  });
};

HiberTab.markLoadResultCanceled = function markLoadResultCanceled(result, reason = HiberTab.LAZY_LOAD_CANCEL_REASON.USER) {
  if (!result) {
    return;
  }

  result.canceled = true;
  result.reason = reason || HiberTab.LAZY_LOAD_CANCEL_REASON.USER;
};
