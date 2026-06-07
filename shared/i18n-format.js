"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.getOptionLabel = function getOptionLabel(option) {
  return HiberTab.i18nOr(option.labelKey, option.label || String(option.value));
};

HiberTab.getOptionMenuTitle = function getOptionMenuTitle(option) {
  return HiberTab.i18nOr(option.menuTitleKey, option.menuTitle || HiberTab.getOptionLabel(option));
};

HiberTab.formatTabsCount = function formatTabsCount(count) {
  return HiberTab.i18nOr("tabsCount", `${count} tabs`, String(count));
};

HiberTab.formatDiscardedCount = function formatDiscardedCount(count) {
  return HiberTab.i18nOr("discardedCount", `Discarded: ${count}`, String(count));
};


HiberTab.formatLabelWithValue = function formatLabelWithValue(label, value) {
  return `${label}: ${value}`;
};


HiberTab.formatLoadingStartedCount = function formatLoadingStartedCount(count) {
  return HiberTab.i18nOr("loadingStartedCount", `Loading started: ${count}`, String(count));
};

HiberTab.formatLoadingResult = function formatLoadingResult(result) {
  const started = Math.max(0, Number(result && result.started) || 0);
  const failed = Math.max(0, Number(result && result.failed) || 0);
  const canceled = Boolean(result && result.canceled === true);
  const busy = Boolean(result && result.busy === true);


  if (busy === true) {
    return HiberTab.i18nOr("tabLoadingAlreadyRunning", "Tab loading is already running");
  }

  if (canceled === true && failed > 0) {
    return HiberTab.i18nOr(
      "loadingCanceledStartedAndFailedCount",
      `Loading canceled. Started: ${started}, failed: ${failed}`,
      [String(started), String(failed)]
    );
  }

  if (canceled === true) {
    return HiberTab.i18nOr(
      "loadingCanceledStartedCount",
      `Loading canceled. Started: ${started}`,
      String(started)
    );
  }

  if (started > 0 && failed > 0) {
    return HiberTab.i18nOr(
      "loadingStartedAndFailedCount",
      `Loading started: ${started}, failed: ${failed}`,
      [String(started), String(failed)]
    );
  }

  if (started > 0) {
    return HiberTab.formatLoadingStartedCount(started);
  }

  if (failed > 0) {
    return HiberTab.i18nOr("loadingFailedCount", `Could not load tabs: ${failed} failed`, String(failed));
  }

  return HiberTab.i18nOr("noUnloadedTabsFound", "No unloaded tabs found");
};


HiberTab.formatAudioCommandResult = function formatAudioCommandResult(type, result) {
  const changed = Math.max(0, Number(result && result.changed) || 0);
  const failed = Math.max(0, Number(result && result.failed) || 0);

  if (type === "mute-audible-tabs-in-window") {
    if (changed > 0 && failed > 0) {
      return HiberTab.i18nOr(
        "audibleTabsMutedAndFailedCount",
        `Muted audible tabs: ${changed}, failed: ${failed}`,
        [String(changed), String(failed)]
      );
    }

    if (changed > 0) {
      return HiberTab.i18nOr("audibleTabsMutedCount", `Muted audible tabs: ${changed}`, String(changed));
    }

    if (failed > 0) {
      return HiberTab.i18nOr("audibleTabsMuteFailedCount", `Could not mute audible tabs: ${failed}`, String(failed));
    }

    return HiberTab.i18nOr("noAudibleTabsFound", "No audible tabs found");
  }

  if (type === "unmute-muted-tabs-in-window") {
    if (changed > 0 && failed > 0) {
      return HiberTab.i18nOr(
        "mutedTabsUnmutedAndFailedCount",
        `Unmuted tabs: ${changed}, failed: ${failed}`,
        [String(changed), String(failed)]
      );
    }

    if (changed > 0) {
      return HiberTab.i18nOr("mutedTabsUnmutedCount", `Unmuted tabs: ${changed}`, String(changed));
    }

    if (failed > 0) {
      return HiberTab.i18nOr("mutedTabsUnmuteFailedCount", `Could not unmute tabs: ${failed}`, String(failed));
    }

    return HiberTab.i18nOr("noMutedTabsFound", "No muted tabs found in this window");
  }

  return HiberTab.i18nOr("done", "Done");
};


HiberTab.formatCancelTabLoadingResult = function formatCancelTabLoadingResult(result) {
  if (result && result.canceled === true) {
    return HiberTab.i18nOr("tabLoadingCanceled", "Tab loading canceled");
  }

  return HiberTab.i18nOr("noTabLoadingInWindow", "No tab loading in this window");
};
