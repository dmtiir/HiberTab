"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.handleRuntimeMessageWithoutQueue = async function handleRuntimeMessageWithoutQueue(message) {
  switch (message.type) {
    case "cancel-tab-loading-in-window":
      return HiberTab.cancelTabLoadingInCurrentWindowFromCommand();

    default:
      return { ok: false, error: "Unknown message type" };
  }
};

HiberTab.refreshI18nAndContextMenu = async function refreshI18nAndContextMenu() {
  const localeChanged = await HiberTab.ensureI18nLoaded();

  if (localeChanged === true) {
    const settings = await HiberTab.getSettings();
    await HiberTab.syncContextMenuVisibility(settings);
  }

  return {
    ok: true,
    localeChanged,
    locale: HiberTab.i18nState.locale,
    uiLanguage: HiberTab.i18nState.uiLanguage
  };
};

HiberTab.handleRuntimeMessage = async function handleRuntimeMessage(message) {
  switch (message.type) {
    case "refresh-i18n":
      return HiberTab.refreshI18nAndContextMenu();

    case "private-access-refreshed": {
      const settings = await HiberTab.getSettings();
      await HiberTab.syncContextMenuVisibility(settings);
      return { ok: true };
    }

    case "get-settings":
      return HiberTab.getSettings();

    case "set-settings": {
      const previousSettings = await HiberTab.getSettings();
      const filteredSettings = HiberTab.filterSettings(message.settings);
      await HiberTab.setSettings(filteredSettings);
      await HiberTab.applySettingsSideEffects(previousSettings, filteredSettings);
      return { ok: true };
    }

    case "get-popup-state":
      return HiberTab.getToolbarPopupState();

    case "set-current-tab-protection":
      return HiberTab.setCurrentTabProtectionFromCommand(message.protected === true);

    case "discard-all-inactive":
      return HiberTab.discardAllInactiveFromCommand();

    case "discard-all-unprotected-inactive":
      return HiberTab.discardAllUnprotectedInactiveFromCommand();

    case "discard-inactive-in-window":
      return HiberTab.discardInactiveInCurrentWindowFromCommand();

    case "discard-unprotected-inactive-in-window":
      return HiberTab.discardUnprotectedInactiveInCurrentWindowFromCommand();

    case "discard-audible-tabs-in-window":
      return HiberTab.discardAudibleTabsInCurrentWindowFromCommand();

    case "discard-other-windows":
      return HiberTab.discardOtherWindowsFromCommand();

    case "discard-unprotected-other-windows":
      return HiberTab.discardUnprotectedOtherWindowsFromCommand();

    case "clear-all-tab-protections": {
      const currentTab = await HiberTab.getActiveCurrentWindowTab();
      const result = await HiberTab.clearAllTabProtections();
      await HiberTab.updateContextMenuProtectionCommandState(currentTab);
      await HiberTab.updateContextMenuInfoState();
      return result;
    }

    case "set-current-window-tabs-protection":
      return HiberTab.setCurrentWindowTabsProtectionFromCommand(message.protected === true);

    case "load-all-tabs-in-window":
      return HiberTab.loadAllTabsInCurrentWindowFromCommand();

    case "mute-audible-tabs-in-window":
      return HiberTab.muteAudibleTabsInCurrentWindowFromCommand();

    case "unmute-muted-tabs-in-window":
      return HiberTab.unmuteMutedTabsInCurrentWindowFromCommand();

    case "open-options":
      if (browser.runtime.openOptionsPage) {
        await browser.runtime.openOptionsPage();
      }
      return { ok: true };

    default:
      return { ok: false, error: "Unknown message type" };
  }
};
