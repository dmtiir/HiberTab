"use strict";

var nodes = {
  settingsTabButton: document.getElementById("settingsTabButton"),
  startupLoadingTabButton: document.getElementById("startupLoadingTabButton"),
  unloadedTabAppearanceTabButton: document.getElementById("unloadedTabAppearanceTabButton"),
  hotkeysTabButton: document.getElementById("hotkeysTabButton"),
  infoTabButton: document.getElementById("infoTabButton"),
  settingsPanel: document.getElementById("settingsPanel"),
  startupLoadingPanel: document.getElementById("startupLoadingPanel"),
  unloadedTabAppearancePanel: document.getElementById("unloadedTabAppearancePanel"),
  hotkeysPanel: document.getElementById("hotkeysPanel"),
  infoPanel: document.getElementById("infoPanel"),
  versionLabel: document.getElementById("versionLabel"),
  autoDiscardEnabled: document.getElementById("autoDiscardEnabled"),
  discardAfterMinutes: document.getElementById("discardAfterMinutes"),
  checkPeriodMinutes: document.getElementById("checkPeriodMinutes"),
  loadedTabsLimiterEnabled: document.getElementById("loadedTabsLimiterEnabled"),
  maxLoadedTabsLimit: document.getElementById("maxLoadedTabsLimit"),
  unloadMinimizedWindowInactiveTabsEnabled: document.getElementById("unloadMinimizedWindowInactiveTabsEnabled"),
  unloadWhenBrowserInactiveEnabled: document.getElementById("unloadWhenBrowserInactiveEnabled"),
  browserInactiveUnloadAfterMinutes: document.getElementById("browserInactiveUnloadAfterMinutes"),
  autoLoadFocusedWindowTabsEnabled: document.getElementById("autoLoadFocusedWindowTabsEnabled"),
  skipPinnedTabs: document.getElementById("skipPinnedTabs"),
  skipAudibleTabs: document.getElementById("skipAudibleTabs"),
  skipActiveWindowTabs: document.getElementById("skipActiveWindowTabs"),
  recentlyUsedTabsProtectionEnabled: document.getElementById("recentlyUsedTabsProtectionEnabled"),
  recentlyUsedProtectedTabLimit: document.getElementById("recentlyUsedProtectedTabLimit"),
  recentlyUsedProtectedTabLimitLabel: document.getElementById("recentlyUsedProtectedTabLimitLabel"),
  recentlyUsedProtectedTabLimitRow: document.getElementById("recentlyUsedProtectedTabLimitRow"),
  skipPrivateTabs: document.getElementById("skipPrivateTabs"),
  skipPrivateTabsRow: document.getElementById("skipPrivateTabsRow"),
  showInContextMenu: document.getElementById("showInContextMenu"),
  hotkeysCommandsList: document.getElementById("hotkeysCommandsList"),
  hotkeysSettingsList: document.getElementById("hotkeysSettingsList"),
  hotkeysStatus: document.getElementById("hotkeysStatus"),
  reset: document.getElementById("reset"),
  status: document.getElementById("status")
};

var isRendering = false;
var saveGeneration = 0;
var statusTimer = 0;
var lastRenderedMaxLoadedTabsLimit = null;
var pendingMaxLoadedTabsLimit = null;
var privateBrowsingAccess = { supported: false, allowed: false };
var capturingHotkeyCommandName = "";
var hotkeysStatusTimer = 0;

init().catch(showError);

async function init() {
  await refreshPrivateBrowsingAccess();
  await refreshLocalization(true);
  bindExternalSettingsChangeListener();

  nodes.settingsTabButton.addEventListener("click", () => {
    showTab("settings");
  });
  nodes.startupLoadingTabButton.addEventListener("click", () => {
    showTab("startupLoading");
  });
  nodes.unloadedTabAppearanceTabButton.addEventListener("click", () => {
    showTab("unloadedTabAppearance");
  });
  nodes.hotkeysTabButton.addEventListener("click", () => {
    showTab("hotkeys");
    refreshHotkeys().catch(showError);
  });
  nodes.infoTabButton.addEventListener("click", () => {
    showTab("info");
  });

  window.addEventListener("focus", () => {
    refreshExternalOptionsState().catch(showError);
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      refreshExternalOptionsState().catch(showError);
    }
  });

  bindAutosaveSettingsControls();

  nodes.maxLoadedTabsLimit.addEventListener("change", () => {
    commitLoadedTabsLimitInput().catch(showError);
  });
  nodes.maxLoadedTabsLimit.addEventListener("blur", () => {
    commitLoadedTabsLimitInput().catch(showError);
  });
  nodes.maxLoadedTabsLimit.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") {
      return;
    }

    event.preventDefault();
    commitLoadedTabsLimitInput().catch(showError);
  });


  document.addEventListener("keydown", handleHotkeyCaptureKeyDown, true);
  window.addEventListener("blur", () => {
    cancelHotkeyCapture(false);
  });

  nodes.reset.addEventListener("click", () => {
    resetSettings().catch(showError);
  });
}


async function refreshPrivateBrowsingAccess() {
  privateBrowsingAccess = await HiberTab.getPrivateBrowsingAccess();
  await notifyPrivateAccessRefreshed();
}

async function notifyPrivateAccessRefreshed() {
  try {
    await browser.runtime.sendMessage({ type: "private-access-refreshed" });
  } catch (_error) {
    // Background sync is best-effort for context menu visibility.
  }
}

async function refreshExternalOptionsState() {
  await refreshPrivateBrowsingAccess();
  await refreshLocalization();
  const settings = await browser.runtime.sendMessage({ type: "get-settings" });
  renderSettings(settings);
  if (nodes.hotkeysPanel.classList.contains("active")) {
    await refreshHotkeys();
  }
}

function bindExternalSettingsChangeListener() {
  if (!browser.storage || !browser.storage.onChanged) {
    return;
  }

  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || hasSettingsStorageChange(changes) !== true) {
      return;
    }

    refreshSettingsFromExternalChange().catch(showError);
  });
}

function hasSettingsStorageChange(changes) {
  if (!changes || typeof changes !== "object") {
    return false;
  }

  for (const key of HiberTab.SETTING_KEYS) {
    if (changes[key] !== undefined) {
      return true;
    }
  }

  return false;
}

async function refreshSettingsFromExternalChange() {
  await refreshPrivateBrowsingAccess();
  const settings = await browser.runtime.sendMessage({ type: "get-settings" });
  renderSettings(settings);
  if (nodes.hotkeysPanel.classList.contains("active")) {
    await refreshHotkeys();
  }
}


async function refreshLocalization(forceRender = false) {
  const localeChanged = await HiberTab.localizeDocument();

  if (localeChanged !== true && forceRender !== true) {
    return;
  }

  renderVersion();
  HiberTab.renderSelectOptions(nodes.discardAfterMinutes, HiberTab.DISCARD_TIME_OPTIONS);
  HiberTab.renderSelectOptions(nodes.checkPeriodMinutes, HiberTab.CHECK_PERIOD_OPTIONS);
  HiberTab.renderSelectOptions(nodes.browserInactiveUnloadAfterMinutes, HiberTab.DISCARD_TIME_OPTIONS);
  HiberTab.renderSelectOptions(nodes.recentlyUsedProtectedTabLimit, HiberTab.RECENTLY_USED_PROTECTED_TAB_LIMIT_OPTIONS);
  await browser.runtime.sendMessage({ type: "refresh-i18n" });

  const settings = await browser.runtime.sendMessage({ type: "get-settings" });
  renderSettings(settings);
}

function renderVersion() {
  const version = typeof HiberTab.VERSION === "string" && HiberTab.VERSION.length > 0
    ? HiberTab.VERSION
    : "";

  nodes.versionLabel.textContent = version ? `v${version}` : "";
  document.title = version
    ? HiberTab.i18nOr("optionsDocumentTitleWithVersion", `HiberTab ${version} — settings`, version)
    : HiberTab.i18nOr("optionsDocumentTitle", "HiberTab — settings");
}

function showTab(tabName) {
  const tabs = [
    { name: "settings", button: nodes.settingsTabButton, panel: nodes.settingsPanel },
    { name: "startupLoading", button: nodes.startupLoadingTabButton, panel: nodes.startupLoadingPanel },
    { name: "unloadedTabAppearance", button: nodes.unloadedTabAppearanceTabButton, panel: nodes.unloadedTabAppearancePanel },
    { name: "hotkeys", button: nodes.hotkeysTabButton, panel: nodes.hotkeysPanel },
    { name: "info", button: nodes.infoTabButton, panel: nodes.infoPanel }
  ];

  for (const tab of tabs) {
    const isActive = tab.name === tabName;
    tab.button.classList.toggle("active", isActive);
    tab.button.setAttribute("aria-selected", isActive ? "true" : "false");
    tab.panel.classList.toggle("active", isActive);
    tab.panel.hidden = !isActive;
  }
}

function showStatus(message, autoClear) {
  nodes.status.textContent = message;

  if (statusTimer) {
    clearTimeout(statusTimer);
    statusTimer = 0;
  }

  if (autoClear === true) {
    statusTimer = setTimeout(() => {
      if (nodes.status.textContent === message) {
        nodes.status.textContent = "";
      }
    }, 1600);
  }
}

function showError(error) {
  console.error(error);
  ++saveGeneration;
  pendingMaxLoadedTabsLimit = null;
  showStatus(HiberTab.i18nOr("optionsSaveError", "Could not save settings. Details are in the extension console."), false);
}
