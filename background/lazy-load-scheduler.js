"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.lazyLoadSchedulerRunning = false;
HiberTab.lazyLoadSchedulerTakeoverPending = false;

HiberTab.LAZY_LOAD_SCHEDULER_WAIT = Object.freeze({
  takeoverTimeoutMs: 2500,
  pollMs: 50
});

HiberTab.isLazyLoadSchedulerBusy = function isLazyLoadSchedulerBusy() {
  return HiberTab.lazyLoadSchedulerRunning === true || HiberTab.hasActiveLazyLoadTask();
};

HiberTab.runLazyLoadScheduledOperation = function runLazyLoadScheduledOperation(operation, options = {}) {
  const schedulerOptions = HiberTab.normalizeLazyLoadSchedulerOptions(options);

  if (HiberTab.isLazyLoadSchedulerBusy()) {
    if (HiberTab.canTakeOverAutoLazyLoadTask(schedulerOptions)) {
      return HiberTab.runLazyLoadScheduledTakeover(operation, schedulerOptions);
    }

    return Promise.resolve(HiberTab.createBusyLoadResult());
  }

  return HiberTab.startLazyLoadScheduledOperation(operation);
};

HiberTab.normalizeLazyLoadSchedulerOptions = function normalizeLazyLoadSchedulerOptions(options = {}) {
  return {
    source: typeof options.source === "string" ? options.source : HiberTab.LAZY_LOAD_SOURCE.MANUAL,
    allowManualTakeover: options && options.allowManualTakeover === true
  };
};

HiberTab.canTakeOverAutoLazyLoadTask = function canTakeOverAutoLazyLoadTask(options = {}) {
  return options.allowManualTakeover === true &&
    options.source === HiberTab.LAZY_LOAD_SOURCE.MANUAL &&
    HiberTab.lazyLoadSchedulerTakeoverPending !== true &&
    HiberTab.isActiveLazyLoadTaskAutoFocusedWindow();
};

HiberTab.runLazyLoadScheduledTakeover = async function runLazyLoadScheduledTakeover(operation, options = {}) {
  if (HiberTab.lazyLoadSchedulerTakeoverPending === true) {
    return HiberTab.createBusyLoadResult();
  }

  HiberTab.lazyLoadSchedulerTakeoverPending = true;

  try {
    HiberTab.cancelActiveAutoFocusedWindowLazyLoad(HiberTab.LAZY_LOAD_CANCEL_REASON.MANUAL_OVERRIDE);
    const idle = await HiberTab.waitForLazyLoadSchedulerIdle(
      HiberTab.LAZY_LOAD_SCHEDULER_WAIT.takeoverTimeoutMs,
      HiberTab.LAZY_LOAD_SCHEDULER_WAIT.pollMs
    );

    if (idle !== true || HiberTab.isLazyLoadSchedulerBusy()) {
      return HiberTab.createBusyLoadResult();
    }

    return await HiberTab.startLazyLoadScheduledOperation(operation);
  } finally {
    HiberTab.lazyLoadSchedulerTakeoverPending = false;
  }
};

HiberTab.waitForLazyLoadSchedulerIdle = function waitForLazyLoadSchedulerIdle(timeoutMs, pollMs) {
  const timeout = Math.max(0, Number(timeoutMs) || 0);
  const poll = Math.max(10, Number(pollMs) || 50);
  const startedAt = Date.now();

  return new Promise((resolve) => {
    const tick = () => {
      if (HiberTab.isLazyLoadSchedulerBusy() !== true) {
        resolve(true);
        return;
      }

      if (Date.now() - startedAt >= timeout) {
        resolve(false);
        return;
      }

      setTimeout(tick, poll);
    };

    tick();
  });
};

HiberTab.startLazyLoadScheduledOperation = async function startLazyLoadScheduledOperation(operation) {
  if (HiberTab.isLazyLoadSchedulerBusy()) {
    return HiberTab.createBusyLoadResult();
  }

  HiberTab.lazyLoadSchedulerRunning = true;

  try {
    await HiberTab.tryUpdateCurrentContextMenuCommandState();
    return await operation();
  } finally {
    HiberTab.lazyLoadSchedulerRunning = false;
    await HiberTab.tryUpdateCurrentContextMenuCommandState();
  }
};

HiberTab.isLazyLoadRuntimeMessageType = function isLazyLoadRuntimeMessageType(type) {
  return type === "load-all-tabs-in-window";
};

HiberTab.isLazyLoadMenuItemId = function isLazyLoadMenuItemId(menuItemId) {
  return menuItemId === HiberTab.MENU.LOAD_ALL_TABS_IN_WINDOW;
};

