"use strict";

const nodes = {
  commandsTabButton: document.getElementById("commandsTabButton"),
  settingsTabButton: document.getElementById("settingsTabButton"),
  statusLine: document.getElementById("statusLine"),
  commandsPanel: document.getElementById("commandsPanel"),
  settingsPanel: document.getElementById("settingsPanel"),
  discardAllInactive: document.getElementById("discardAllInactive"),
  discardAllUnprotectedInactive: document.getElementById("discardAllUnprotectedInactive"),
  discardInactiveInWindow: document.getElementById("discardInactiveInWindow"),
  discardUnprotectedInactiveInWindow: document.getElementById("discardUnprotectedInactiveInWindow"),
  discardAudibleTabsInWindow: document.getElementById("discardAudibleTabsInWindow"),
  discardOtherWindows: document.getElementById("discardOtherWindows"),
  discardUnprotectedOtherWindows: document.getElementById("discardUnprotectedOtherWindows"),
  clearProtections: document.getElementById("clearProtections"),
  windowTabsProtection: document.getElementById("windowTabsProtection"),
  loadAllTabsInWindow: document.getElementById("loadAllTabsInWindow"),
  cancelTabLoadingInWindow: document.getElementById("cancelTabLoadingInWindow"),
  muteAudibleTabsInWindow: document.getElementById("muteAudibleTabsInWindow"),
  unmuteMutedTabsInWindow: document.getElementById("unmuteMutedTabsInWindow"),
  protectCurrentTab: document.getElementById("protectCurrentTab"),
  autoDiscardEnabled: document.getElementById("autoDiscardEnabled"),
  loadedTabsLimiterEnabled: document.getElementById("loadedTabsLimiterEnabled"),
  unloadMinimizedWindowInactiveTabsEnabled: document.getElementById("unloadMinimizedWindowInactiveTabsEnabled"),
  unloadWhenBrowserInactiveEnabled: document.getElementById("unloadWhenBrowserInactiveEnabled"),
  discardAfterMinutes: document.getElementById("discardAfterMinutes"),
  maxLoadedTabsLimit: document.getElementById("maxLoadedTabsLimit"),
  checkPeriodMinutes: document.getElementById("checkPeriodMinutes"),
  browserInactiveUnloadAfterMinutes: document.getElementById("browserInactiveUnloadAfterMinutes"),
  autoLoadFocusedWindowTabsEnabled: document.getElementById("autoLoadFocusedWindowTabsEnabled"),
  tabLoadingSpeedProfile: document.getElementById("tabLoadingSpeedProfile"),
  skipPrivateTabs: document.getElementById("skipPrivateTabs"),
  skipPrivateTabsRow: document.getElementById("skipPrivateTabsRow"),
  skipPinnedTabs: document.getElementById("skipPinnedTabs"),
  skipAudibleTabs: document.getElementById("skipAudibleTabs"),
  skipActiveWindowTabs: document.getElementById("skipActiveWindowTabs"),
  recentlyUsedTabsProtectionEnabled: document.getElementById("recentlyUsedTabsProtectionEnabled"),
  recentlyUsedProtectedTabLimit: document.getElementById("recentlyUsedProtectedTabLimit"),
  recentlyUsedProtectedTabLimitLabel: document.getElementById("recentlyUsedProtectedTabLimitLabel"),
  recentlyUsedProtectedTabLimitRow: document.getElementById("recentlyUsedProtectedTabLimitRow"),
  openOptions: document.getElementById("openOptions"),
  message: document.getElementById("message")
};

let isRendering = false;
let operationGeneration = 0;
let privateBrowsingAccess = { supported: false, allowed: false };
let transientMessageTimerId = null;
let currentWindowTabsProtectionMode = "none";

init().catch(showError);

async function init() {
  await HiberTab.localizeDocument();
  await browser.runtime.sendMessage({ type: "refresh-i18n" });
  privateBrowsingAccess = await HiberTab.getPrivateBrowsingAccess();
  HiberTab.applySettingsPanelPrivateBrowsingAccessState(nodes, privateBrowsingAccess);
  HiberTab.renderSelectOptions(nodes.discardAfterMinutes, HiberTab.DISCARD_TIME_OPTIONS);
  HiberTab.renderSelectOptions(nodes.checkPeriodMinutes, HiberTab.CHECK_PERIOD_OPTIONS);
  HiberTab.renderSelectOptions(nodes.browserInactiveUnloadAfterMinutes, HiberTab.DISCARD_TIME_OPTIONS);
  HiberTab.renderSelectOptions(nodes.tabLoadingSpeedProfile, HiberTab.TAB_LOADING_SPEED_PROFILE_OPTIONS);
  HiberTab.renderSelectOptions(nodes.recentlyUsedProtectedTabLimit, HiberTab.RECENTLY_USED_PROTECTED_TAB_LIMIT_OPTIONS);

  nodes.discardAllInactive.addEventListener("click", () => runCommand("discard-all-inactive").catch(showError));
  nodes.discardAllUnprotectedInactive.addEventListener("click", () => runCommand("discard-all-unprotected-inactive").catch(showError));
  nodes.discardInactiveInWindow.addEventListener("click", () => runCommand("discard-inactive-in-window").catch(showError));
  nodes.discardUnprotectedInactiveInWindow.addEventListener("click", () => runCommand("discard-unprotected-inactive-in-window").catch(showError));
  nodes.discardAudibleTabsInWindow.addEventListener("click", () => runCommand("discard-audible-tabs-in-window").catch(showError));
  nodes.discardOtherWindows.addEventListener("click", () => runCommand("discard-other-windows").catch(showError));
  nodes.discardUnprotectedOtherWindows.addEventListener("click", () => runCommand("discard-unprotected-other-windows").catch(showError));
  nodes.clearProtections.addEventListener("click", () => runCommand("clear-all-tab-protections").catch(showError));
  nodes.windowTabsProtection.addEventListener("change", () => {
    setCurrentWindowTabsProtection(getNextWindowTabsProtectionValue()).catch(showError);
  });
  nodes.loadAllTabsInWindow.addEventListener("click", () => runCommand("load-all-tabs-in-window").catch(showError));
  nodes.cancelTabLoadingInWindow.addEventListener("click", () => runCommand("cancel-tab-loading-in-window").catch(showError));
  nodes.muteAudibleTabsInWindow.addEventListener("click", () => runCommand("mute-audible-tabs-in-window").catch(showError));
  nodes.unmuteMutedTabsInWindow.addEventListener("click", () => runCommand("unmute-muted-tabs-in-window").catch(showError));
  nodes.protectCurrentTab.addEventListener("change", () => {
    setCurrentTabProtection(nodes.protectCurrentTab.checked).catch(showError);
  });

  bindSettingsControls();

  nodes.commandsTabButton.addEventListener("click", () => selectPopupTab("commands"));
  nodes.settingsTabButton.addEventListener("click", () => selectPopupTab("settings"));
  nodes.openOptions.addEventListener("click", () => openOptions().catch(showError));

  document.addEventListener("click", clearMessageOnUserAction, true);
  document.addEventListener("change", clearMessageOnUserAction, true);

  await refresh();
}

function selectPopupTab(tabKey) {
  const settingsSelected = tabKey === "settings";

  nodes.commandsTabButton.classList.toggle("active", !settingsSelected);
  nodes.commandsTabButton.setAttribute("aria-selected", settingsSelected ? "false" : "true");
  nodes.settingsTabButton.classList.toggle("active", settingsSelected);
  nodes.settingsTabButton.setAttribute("aria-selected", settingsSelected ? "true" : "false");

  nodes.commandsPanel.classList.toggle("active", !settingsSelected);
  nodes.commandsPanel.hidden = settingsSelected;
  nodes.settingsPanel.classList.toggle("active", settingsSelected);
  nodes.settingsPanel.hidden = !settingsSelected;
  nodes.openOptions.hidden = !settingsSelected;
}

async function refresh(generation = null) {
  const state = await browser.runtime.sendMessage({ type: "get-popup-state" });
  if (generation !== null && !isCurrentOperation(generation)) {
    return;
  }

  render(state);
}

function render(state) {
  const settings = HiberTab.normalizeSettings(state && state.settings);

  isRendering = true;
  try {
    nodes.statusLine.textContent = state && state.statusTitle
      ? state.statusTitle
      : HiberTab.i18nOr("popupStatusLoading", "Loading state…");

    nodes.protectCurrentTab.checked = Boolean(state && state.currentTabProtected);
    nodes.protectCurrentTab.disabled = !(state && state.currentTabTrackable);
    applyWindowTabsProtectionState(state && state.commandAvailability);

    HiberTab.applySettingsPanelPrivateBrowsingAccessState(nodes, privateBrowsingAccess);
    HiberTab.applySettingsPanelRecentlyUsedProtectionState(nodes, settings);
    HiberTab.applySettingsPanelDependentControlState(nodes, settings);
    renderLoadedTabsLimitOptions(settings.maxLoadedTabsLimit);
    for (const binding of HiberTab.POPUP_SETTINGS_CONTROL_BINDINGS) {
      HiberTab.writeSettingsControlValue(binding, nodes[binding.nodeKey], settings);
    }

    applyCommandAvailability(state && state.commandAvailability);
  } finally {
    isRendering = false;
  }
}

function bindSettingsControls() {
  for (const binding of HiberTab.POPUP_SETTINGS_CONTROL_BINDINGS) {
    nodes[binding.nodeKey].addEventListener("change", () => {
      if (binding.settingKey === "allowPrivateTabs" && !privateBrowsingAccess.allowed) {
        return;
      }

      const patch = HiberTab.readSettingsPatchFromControl(binding, nodes[binding.nodeKey]);
      setSettings(patch).catch(showError);
    });
  }
}

function applyCommandAvailability(availability) {
  const normalized = availability || {};

  nodes.discardAllInactive.disabled = normalized.discardAllInactive !== true;
  nodes.discardAllUnprotectedInactive.disabled = normalized.discardAllUnprotectedInactive !== true;
  nodes.discardInactiveInWindow.disabled = normalized.discardInactiveInWindow !== true;
  nodes.discardUnprotectedInactiveInWindow.disabled = normalized.discardUnprotectedInactiveInWindow !== true;
  nodes.discardAudibleTabsInWindow.disabled = normalized.discardAudibleTabsInWindow !== true;
  nodes.discardOtherWindows.disabled = normalized.discardOtherWindows !== true;
  nodes.discardUnprotectedOtherWindows.disabled = normalized.discardUnprotectedOtherWindows !== true;
  nodes.clearProtections.disabled = normalized.clearProtections !== true;
  applyWindowTabsProtectionState(normalized);
  nodes.loadAllTabsInWindow.disabled = normalized.loadAllTabsInWindow !== true;
  nodes.cancelTabLoadingInWindow.disabled = normalized.cancelTabLoadingInWindow !== true;
  nodes.muteAudibleTabsInWindow.disabled = normalized.muteAudibleTabsInWindow !== true;
  nodes.unmuteMutedTabsInWindow.disabled = normalized.unmuteMutedTabsInWindow !== true;
}

function applyWindowTabsProtectionState(availability) {
  const normalized = availability || {};
  const isAvailable = normalized.windowTabsProtectionAvailable === true;
  const isAllProtected = normalized.windowTabsProtectionActive === true;

  currentWindowTabsProtectionMode = isAllProtected ? "all" : "none";

  nodes.windowTabsProtection.disabled = !isAvailable;
  nodes.windowTabsProtection.checked = isAllProtected;
  nodes.windowTabsProtection.indeterminate = false;
}

function getNextWindowTabsProtectionValue() {
  return currentWindowTabsProtectionMode === "none";
}

function renderLoadedTabsLimitOptions(currentLimit) {
  nodes.maxLoadedTabsLimit.textContent = "";
  let hasCurrent = false;

  for (const option of HiberTab.LOADED_TABS_LIMIT_OPTIONS) {
    const optionNode = document.createElement("option");
    optionNode.value = String(option.value);
    optionNode.textContent = HiberTab.getOptionLabel(option);
    nodes.maxLoadedTabsLimit.appendChild(optionNode);
    if (option.value === currentLimit) {
      hasCurrent = true;
    }
  }

  if (!hasCurrent) {
    const currentNode = document.createElement("option");
    currentNode.value = String(currentLimit);
    currentNode.textContent = HiberTab.formatTabsCount(currentLimit);
    nodes.maxLoadedTabsLimit.appendChild(currentNode);
  }
}

async function setSettings(settings) {
  if (isRendering) {
    return;
  }

  const generation = beginOperation();
  await browser.runtime.sendMessage({ type: "set-settings", settings });
  if (!isCurrentOperation(generation)) {
    return;
  }

  await refresh(generation);
}

async function setCurrentTabProtection(protectedValue) {
  if (isRendering) {
    return;
  }

  const generation = beginOperation();
  await browser.runtime.sendMessage({ type: "set-current-tab-protection", protected: protectedValue });
  if (!isCurrentOperation(generation)) {
    return;
  }

  await refresh(generation);
}

async function setCurrentWindowTabsProtection(protectedValue) {
  if (isRendering) {
    return;
  }

  const generation = beginOperation();
  await browser.runtime.sendMessage({ type: "set-current-window-tabs-protection", protected: protectedValue });
  if (!isCurrentOperation(generation)) {
    return;
  }

  await refresh(generation);
}

async function runCommand(type) {
  const generation = beginOperation();
  applyTransientCommandAvailability(type);
  const message = { type };
  const result = await browser.runtime.sendMessage(message);
  if (!isCurrentOperation(generation)) {
    return;
  }

  if (result && Number(result.discarded) > 0) {
    showMessage(HiberTab.formatDiscardedCount(result.discarded), generation);
  } else if (isLoadTabsCommandType(type)) {
    showMessage(HiberTab.formatLoadingResult(result), generation);
  } else if (isAudioCommandType(type)) {
    showMessage(HiberTab.formatAudioCommandResult(type, result), generation);
  } else if (type === "cancel-tab-loading-in-window") {
    showMessage(HiberTab.formatCancelTabLoadingResult(result), generation);
  } else if (type === "clear-all-tab-protections") {
    showMessage(HiberTab.i18nOr("protectionCleared", "Protection cleared"), generation);
  } else {
    showMessage(HiberTab.i18nOr("done", "Done"), generation);
  }

  await refresh(generation);
}


function applyTransientCommandAvailability(type) {
  if (isLoadTabsCommandType(type)) {
    nodes.loadAllTabsInWindow.disabled = true;
    nodes.cancelTabLoadingInWindow.disabled = nodes.tabLoadingSpeedProfile.value !== HiberTab.TAB_LOADING_SPEED_SLOW;
  } else if (type === "cancel-tab-loading-in-window") {
    nodes.cancelTabLoadingInWindow.disabled = true;
  }
}

function isLoadTabsCommandType(type) {
  return type === "load-all-tabs-in-window";
}

function isAudioCommandType(type) {
  return type === "mute-audible-tabs-in-window" ||
    type === "unmute-muted-tabs-in-window";
}

async function openOptions() {
  await browser.runtime.sendMessage({ type: "open-options" });
  window.close();
}

function beginOperation() {
  operationGeneration += 1;
  return operationGeneration;
}

function isCurrentOperation(generation) {
  return generation === operationGeneration;
}

function showMessage(message, generation = null) {
  if (generation !== null && !isCurrentOperation(generation)) {
    return;
  }

  clearTransientMessageTimer();
  nodes.message.textContent = formatInfoMessage(message);
  transientMessageTimerId = setTimeout(() => {
    if (generation === null || isCurrentOperation(generation)) {
      nodes.message.textContent = "";
    }
    transientMessageTimerId = null;
  }, 1000);
}

function formatInfoMessage(message) {
  const prefix = HiberTab.i18nOr("infoMessagePrefix", "Info:");
  return `${prefix} ${message}`;
}

function clearMessageOnUserAction() {
  if (nodes.message.textContent !== "") {
    clearTransientMessageTimer();
    nodes.message.textContent = "";
  }
}

function clearTransientMessageTimer() {
  if (transientMessageTimerId !== null) {
    clearTimeout(transientMessageTimerId);
    transientMessageTimerId = null;
  }
}

function showError(error) {
  console.error(error);
  beginOperation();
  clearTransientMessageTimer();
  nodes.message.textContent = HiberTab.i18nOr("errorDetails", "Error. Details are in the extension console.");
}
