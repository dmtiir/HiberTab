"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.LAZY_TAB_LOAD_PACING = Object.freeze({
  fastDispatchEpochSize: 32,
  fastLargeDispatchEpochSize: 48,
  fastLargeQueueThreshold: 80,
  fastDispatchEpochYieldMs: 25,
  fastFailureEpochYieldMs: 0,
  slowMaxLoadingTabsInWindow: 10,
  slowCapacityPollMs: 100,
  slowCapacityForceReconcileMs: 12000,
  slowLoadingReservationMaxAgeMs: 30000,
  slowLoadingReservationStatusLagGraceMs: 1000,
  cancelPollMs: 50
});

HiberTab.lazyLoadLoadingTabIdsByWindowId = new Map();
HiberTab.lazyLoadLoadingTabUpdatedAtByTabId = new Map();
HiberTab.lazyLoadCapacityWaitersByWindowId = new Map();

HiberTab.getLazyLoadSpeedProfile = function getLazyLoadSpeedProfile(options = {}) {
  const profile = options && typeof options.speedProfile === "string"
    ? options.speedProfile
    : options && typeof options.tabLoadingSpeedProfile === "string"
      ? options.tabLoadingSpeedProfile
      : null;

  if (typeof HiberTab.sanitizeTabLoadingSpeedProfile === "function") {
    return HiberTab.sanitizeTabLoadingSpeedProfile(profile);
  }

  if (profile === HiberTab.TAB_LOADING_SPEED_SLOW || profile === HiberTab.TAB_LOADING_SPEED_FAST) {
    return profile;
  }

  return HiberTab.TAB_LOADING_SPEED_FAST || "fast";
};

HiberTab.isLazyLoadSlowProfile = function isLazyLoadSlowProfile(profile) {
  return profile === HiberTab.TAB_LOADING_SPEED_SLOW || profile === "slow";
};


HiberTab.isLazyLoadTaskSlow = function isLazyLoadTaskSlow(task) {
  return HiberTab.isLazyLoadSlowProfile(task && task.speedProfile);
};

HiberTab.isLazyLoadTaskUserCancelable = function isLazyLoadTaskUserCancelable(task) {
  return HiberTab.isLazyLoadTaskSlow(task) === true;
};

HiberTab.isLazyLoadActiveInWindowUserCancelable = function isLazyLoadActiveInWindowUserCancelable(windowId) {
  return HiberTab.isLazyLoadActiveInWindow(windowId) === true &&
    HiberTab.isLazyLoadTaskUserCancelable(HiberTab.activeLazyLoadTask) === true;
};

HiberTab.shouldTrackLazyLoadLoadingCapacity = function shouldTrackLazyLoadLoadingCapacity(task) {
  return HiberTab.isLazyLoadTaskSlow(task) === true;
};

HiberTab.getLazyLoadDispatchEpochSize = function getLazyLoadDispatchEpochSize(totalTabs) {
  const policy = HiberTab.LAZY_TAB_LOAD_PACING;
  const queueSize = Math.max(0, Number(totalTabs) || 0);
  const largeQueueThreshold = Math.max(0, Number(policy.fastLargeQueueThreshold) || 0);

  if (largeQueueThreshold > 0 && queueSize >= largeQueueThreshold) {
    return Math.max(1, Number(policy.fastLargeDispatchEpochSize) || 1);
  }

  return Math.max(1, Number(policy.fastDispatchEpochSize) || 1);
};

HiberTab.waitAfterLazyLoadDispatchEpoch = async function waitAfterLazyLoadDispatchEpoch(task, result, processedCount, totalCount) {
  if (HiberTab.isLazyLoadTaskCanceled(task)) {
    return;
  }

  if (processedCount >= totalCount) {
    return;
  }

  const policy = HiberTab.LAZY_TAB_LOAD_PACING;
  let delayMs = Math.max(0, Number(policy.fastDispatchEpochYieldMs) || 0);

  if (result && result.failed > 0) {
    delayMs = Math.max(delayMs, Math.max(0, Number(policy.fastFailureEpochYieldMs) || 0));
  }

  await HiberTab.delayLazyLoadMs(task, delayMs);
};

HiberTab.waitBeforeLazyLoadSlowStep = async function waitBeforeLazyLoadSlowStep(task) {
  await HiberTab.waitForLazyLoadWindowCapacity(task);
};

HiberTab.waitForLazyLoadWindowCapacity = async function waitForLazyLoadWindowCapacity(task) {
  if (HiberTab.isLazyLoadTaskCanceled(task)) {
    return;
  }

  const maxLoadingTabs = HiberTab.getLazyLoadMaxLoadingTabsInWindow(task);
  if (maxLoadingTabs <= 0 || !task || !HiberTab.isUsableWindowId(task.windowId)) {
    return;
  }

  let capacityWaitStartedAt = Date.now();
  const pollMs = HiberTab.getLazyLoadCapacityPollMs();
  const forceReconcileMs = HiberTab.getLazyLoadCapacityForceReconcileMs();

  while (HiberTab.isLazyLoadTaskCanceled(task) !== true) {
    if (typeof HiberTab.ensureLazyLoadTaskCanContinue === "function" && await HiberTab.ensureLazyLoadTaskCanContinue(task) !== true) {
      return;
    }

    const loadingTabsInWindow = await HiberTab.countLoadingTabsInWindow(task.windowId, task);
    if (loadingTabsInWindow < maxLoadingTabs) {
      return;
    }

    if (forceReconcileMs > 0 && Date.now() - capacityWaitStartedAt >= forceReconcileMs) {
      await HiberTab.forceReconcileLazyLoadLoadingTabsInWindow(task.windowId, task);
      capacityWaitStartedAt = Date.now();
      continue;
    }

    await HiberTab.waitForLazyLoadCapacitySignal(task, pollMs);
  }
};

HiberTab.countLoadingTabsInWindow = async function countLoadingTabsInWindow(windowId, task = null) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    return 0;
  }

  await HiberTab.reconcileStaleLazyLoadLoadingTabsInWindow(windowId, task);

  try {
    const tabs = await browser.tabs.query({ windowId });
    return HiberTab.syncLoadingTabsInWindowFromTabs(windowId, tabs);
  } catch (_error) {
    return HiberTab.getCachedLoadingTabsInWindowCount(windowId);
  }
};

HiberTab.forceReconcileLazyLoadLoadingTabsInWindow = async function forceReconcileLazyLoadLoadingTabsInWindow(windowId, task = null) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    return 0;
  }

  await HiberTab.reconcileStaleLazyLoadLoadingTabsInWindow(windowId, task);

  try {
    const tabs = await browser.tabs.query({ windowId });
    return HiberTab.syncLoadingTabsInWindowFromTabs(windowId, tabs);
  } catch (_error) {
    return HiberTab.getCachedLoadingTabsInWindowCount(windowId);
  }
};

HiberTab.syncLoadingTabsInWindowFromTabs = function syncLoadingTabsInWindowFromTabs(windowId, tabs) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    return 0;
  }

  const previousLoadingTabIds = HiberTab.lazyLoadLoadingTabIdsByWindowId.get(windowId);
  const loadingTabIds = new Set();
  const now = Date.now();

  for (const tab of tabs || []) {
    if (tab && HiberTab.isUsableTabId(tab.id) && tab.status === "loading") {
      loadingTabIds.add(tab.id);
      HiberTab.lazyLoadLoadingTabUpdatedAtByTabId.set(tab.id, now);
    }
  }

  if (previousLoadingTabIds) {
    const graceMs = HiberTab.getLazyLoadLoadingReservationStatusLagGraceMs();
    for (const tabId of previousLoadingTabIds) {
      if (loadingTabIds.has(tabId) === true) {
        continue;
      }

      const updatedAt = HiberTab.lazyLoadLoadingTabUpdatedAtByTabId.get(tabId) || 0;
      if (graceMs > 0 && now - updatedAt < graceMs) {
        loadingTabIds.add(tabId);
        continue;
      }

      HiberTab.lazyLoadLoadingTabUpdatedAtByTabId.delete(tabId);
    }
  }

  if (loadingTabIds.size > 0) {
    HiberTab.lazyLoadLoadingTabIdsByWindowId.set(windowId, loadingTabIds);
  } else {
    HiberTab.lazyLoadLoadingTabIdsByWindowId.delete(windowId);
  }

  return loadingTabIds.size;
};

HiberTab.getCachedLoadingTabsInWindowCount = function getCachedLoadingTabsInWindowCount(windowId) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    return 0;
  }

  const loadingTabIds = HiberTab.lazyLoadLoadingTabIdsByWindowId.get(windowId);
  return loadingTabIds ? loadingTabIds.size : 0;
};

HiberTab.reconcileStaleLazyLoadLoadingTabsInWindow = async function reconcileStaleLazyLoadLoadingTabsInWindow(windowId, task = null) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    return 0;
  }

  const maxAgeMs = HiberTab.getLazyLoadLoadingReservationMaxAgeMs();
  if (maxAgeMs <= 0) {
    return HiberTab.getCachedLoadingTabsInWindowCount(windowId);
  }

  const loadingTabIds = HiberTab.lazyLoadLoadingTabIdsByWindowId.get(windowId);
  if (!loadingTabIds || loadingTabIds.size <= 0) {
    return 0;
  }

  const now = Date.now();
  const staleTabIds = [];
  for (const tabId of loadingTabIds) {
    const updatedAt = HiberTab.lazyLoadLoadingTabUpdatedAtByTabId.get(tabId) || 0;
    if (now - updatedAt >= maxAgeMs) {
      staleTabIds.push(tabId);
    }
  }

  for (const tabId of staleTabIds) {
    if (HiberTab.isLazyLoadTaskCanceled(task)) {
      break;
    }

    const tab = await HiberTab.safeGetTab(tabId);
    if (tab && tab.windowId === windowId && tab.status === "loading") {
      HiberTab.lazyLoadLoadingTabUpdatedAtByTabId.set(tabId, Date.now());
    } else {
      HiberTab.removeLazyLoadLoadingTab(windowId, tabId);
    }
  }

  return HiberTab.getCachedLoadingTabsInWindowCount(windowId);
};

HiberTab.handleLazyLoadTabUpdated = function handleLazyLoadTabUpdated(tabId, changeInfo, tab) {
  if (!HiberTab.isUsableTabId(tabId) || !changeInfo) {
    return;
  }

  const status = typeof changeInfo.status === "string" ? changeInfo.status : null;
  const discarded = changeInfo.discarded === true;
  if (!status && discarded !== true) {
    return;
  }

  const windowId = tab && tab.windowId;
  if (!HiberTab.isUsableWindowId(windowId)) {
    if (status !== "loading" || discarded === true) {
      HiberTab.removeLazyLoadLoadingTabFromAllWindows(tabId);
    }
    return;
  }

  if (status === "loading" && discarded !== true) {
    HiberTab.addLazyLoadLoadingTab(windowId, tabId);
    return;
  }

  HiberTab.removeLazyLoadLoadingTab(windowId, tabId);
};

HiberTab.addLazyLoadLoadingTab = function addLazyLoadLoadingTab(windowId, tabId) {
  if (!HiberTab.isUsableWindowId(windowId) || !HiberTab.isUsableTabId(tabId)) {
    return;
  }

  let loadingTabIds = HiberTab.lazyLoadLoadingTabIdsByWindowId.get(windowId);
  if (!loadingTabIds) {
    loadingTabIds = new Set();
    HiberTab.lazyLoadLoadingTabIdsByWindowId.set(windowId, loadingTabIds);
  }

  loadingTabIds.add(tabId);
  HiberTab.lazyLoadLoadingTabUpdatedAtByTabId.set(tabId, Date.now());
};

HiberTab.removeLazyLoadLoadingTab = function removeLazyLoadLoadingTab(windowId, tabId) {
  if (!HiberTab.isUsableWindowId(windowId) || !HiberTab.isUsableTabId(tabId)) {
    return;
  }

  const loadingTabIds = HiberTab.lazyLoadLoadingTabIdsByWindowId.get(windowId);
  if (!loadingTabIds || loadingTabIds.delete(tabId) !== true) {
    return;
  }

  HiberTab.lazyLoadLoadingTabUpdatedAtByTabId.delete(tabId);

  if (loadingTabIds.size <= 0) {
    HiberTab.lazyLoadLoadingTabIdsByWindowId.delete(windowId);
  }

  HiberTab.signalLazyLoadCapacityChanged(windowId);
};

HiberTab.removeLazyLoadLoadingTabFromAllWindows = function removeLazyLoadLoadingTabFromAllWindows(tabId) {
  if (!HiberTab.isUsableTabId(tabId)) {
    return;
  }

  for (const [windowId, loadingTabIds] of HiberTab.lazyLoadLoadingTabIdsByWindowId.entries()) {
    if (loadingTabIds && loadingTabIds.delete(tabId) === true) {
      HiberTab.lazyLoadLoadingTabUpdatedAtByTabId.delete(tabId);
      if (loadingTabIds.size <= 0) {
        HiberTab.lazyLoadLoadingTabIdsByWindowId.delete(windowId);
      }
      HiberTab.signalLazyLoadCapacityChanged(windowId);
    }
  }
};

HiberTab.clearLazyLoadLoadingTabsInWindow = function clearLazyLoadLoadingTabsInWindow(windowId) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    return;
  }

  const loadingTabIds = HiberTab.lazyLoadLoadingTabIdsByWindowId.get(windowId);
  if (!loadingTabIds) {
    return;
  }

  for (const tabId of loadingTabIds) {
    HiberTab.lazyLoadLoadingTabUpdatedAtByTabId.delete(tabId);
  }

  HiberTab.lazyLoadLoadingTabIdsByWindowId.delete(windowId);
  HiberTab.signalLazyLoadCapacityChanged(windowId);
};

HiberTab.signalLazyLoadCapacityChanged = function signalLazyLoadCapacityChanged(windowId) {
  if (!HiberTab.isUsableWindowId(windowId)) {
    return;
  }

  const waiters = HiberTab.lazyLoadCapacityWaitersByWindowId.get(windowId);
  if (!waiters || waiters.size <= 0) {
    return;
  }

  HiberTab.lazyLoadCapacityWaitersByWindowId.delete(windowId);
  for (const resolve of waiters) {
    resolve();
  }
};

HiberTab.waitForLazyLoadCapacitySignal = function waitForLazyLoadCapacitySignal(task, timeoutMs) {
  if (!task || !HiberTab.isUsableWindowId(task.windowId) || HiberTab.isLazyLoadTaskCanceled(task)) {
    return Promise.resolve();
  }

  const waitMs = Math.max(10, Number(timeoutMs) || 100);

  return new Promise((resolve) => {
    let settled = false;

    const finish = () => {
      if (settled === true) {
        return;
      }

      settled = true;
      const waiters = HiberTab.lazyLoadCapacityWaitersByWindowId.get(task.windowId);
      if (waiters) {
        waiters.delete(finish);
        if (waiters.size <= 0) {
          HiberTab.lazyLoadCapacityWaitersByWindowId.delete(task.windowId);
        }
      }
      resolve();
    };

    let waiters = HiberTab.lazyLoadCapacityWaitersByWindowId.get(task.windowId);
    if (!waiters) {
      waiters = new Set();
      HiberTab.lazyLoadCapacityWaitersByWindowId.set(task.windowId, waiters);
    }

    waiters.add(finish);
    setTimeout(finish, waitMs);
  });
};

HiberTab.getLazyLoadMaxLoadingTabsInWindow = function getLazyLoadMaxLoadingTabsInWindow() {
  const policy = HiberTab.LAZY_TAB_LOAD_PACING;
  return Math.max(0, Number(policy.slowMaxLoadingTabsInWindow) || 0);
};

HiberTab.getLazyLoadCapacityPollMs = function getLazyLoadCapacityPollMs() {
  const policy = HiberTab.LAZY_TAB_LOAD_PACING;
  return Math.max(10, Number(policy.slowCapacityPollMs) || 100);
};

HiberTab.getLazyLoadCapacityForceReconcileMs = function getLazyLoadCapacityForceReconcileMs() {
  const policy = HiberTab.LAZY_TAB_LOAD_PACING;
  return Math.max(0, Number(policy.slowCapacityForceReconcileMs) || 0);
};

HiberTab.getLazyLoadLoadingReservationMaxAgeMs = function getLazyLoadLoadingReservationMaxAgeMs() {
  const policy = HiberTab.LAZY_TAB_LOAD_PACING;
  return Math.max(0, Number(policy.slowLoadingReservationMaxAgeMs) || 0);
};

HiberTab.getLazyLoadLoadingReservationStatusLagGraceMs = function getLazyLoadLoadingReservationStatusLagGraceMs() {
  const policy = HiberTab.LAZY_TAB_LOAD_PACING;
  return Math.max(0, Number(policy.slowLoadingReservationStatusLagGraceMs) || 0);
};

HiberTab.delayLazyLoadMs = function delayLazyLoadMs(task, ms) {
  const durationMs = Math.max(0, Number(ms) || 0);
  if (durationMs <= 0 || HiberTab.isLazyLoadTaskCanceled(task)) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const startedAt = Date.now();
    const pollMs = Math.max(10, Number(HiberTab.LAZY_TAB_LOAD_PACING.cancelPollMs) || 50);

    const tick = () => {
      if (HiberTab.isLazyLoadTaskCanceled(task)) {
        resolve();
        return;
      }

      const elapsedMs = Date.now() - startedAt;
      const remainingMs = durationMs - elapsedMs;
      if (remainingMs <= 0) {
        resolve();
        return;
      }

      setTimeout(tick, Math.min(pollMs, remainingMs));
    };

    setTimeout(tick, Math.min(pollMs, durationMs));
  });
};
