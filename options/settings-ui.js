"use strict";

function bindAutosaveSettingsControls() {
  for (const binding of HiberTab.OPTIONS_AUTOSAVE_CONTROL_BINDINGS) {
    nodes[binding.nodeKey].addEventListener("change", () => {
      if (binding.settingKey === "allowPrivateTabs" && !privateBrowsingAccess.allowed) {
        return;
      }

      const patch = HiberTab.readSettingsPatchFromControl(binding, nodes[binding.nodeKey]);
      savePartialSettings(patch).catch(showError);
    });
  }
}

function renderSettings(settings) {
  const normalized = HiberTab.normalizeSettings(settings);

  isRendering = true;
  try {
    HiberTab.applySettingsPanelPrivateBrowsingAccessState(nodes, privateBrowsingAccess);
    HiberTab.applySettingsPanelRecentlyUsedProtectionState(nodes, normalized);
    HiberTab.applySettingsPanelDependentControlState(nodes, normalized);
    for (const binding of HiberTab.OPTIONS_SETTINGS_CONTROL_BINDINGS) {
      HiberTab.writeSettingsControlValue(binding, nodes[binding.nodeKey], normalized);
    }
    lastRenderedMaxLoadedTabsLimit = normalized.maxLoadedTabsLimit;
    pendingMaxLoadedTabsLimit = null;
  } finally {
    isRendering = false;
  }
}

async function savePartialSettings(partialSettings) {
  if (isRendering) {
    return;
  }

  const generation = ++saveGeneration;
  await browser.runtime.sendMessage({
    type: "set-settings",
    settings: partialSettings
  });

  const settings = await browser.runtime.sendMessage({ type: "get-settings" });
  if (generation !== saveGeneration) {
    return;
  }

  renderSettings(settings);
}

async function resetSettings() {
  const generation = ++saveGeneration;
  pendingMaxLoadedTabsLimit = null;
  await browser.runtime.sendMessage({
    type: "set-settings",
    settings: HiberTab.DEFAULT_SETTINGS
  });

  const settings = await browser.runtime.sendMessage({ type: "get-settings" });
  if (generation !== saveGeneration) {
    return;
  }

  renderSettings(settings);
}

async function commitLoadedTabsLimitInput() {
  if (isRendering) {
    return;
  }

  const sanitized = HiberTab.sanitizeMaxLoadedTabsLimit(nodes.maxLoadedTabsLimit.value);
  nodes.maxLoadedTabsLimit.value = String(sanitized);

  if (pendingMaxLoadedTabsLimit === sanitized || lastRenderedMaxLoadedTabsLimit === sanitized) {
    return;
  }

  pendingMaxLoadedTabsLimit = sanitized;
  try {
    await savePartialSettings({ maxLoadedTabsLimit: sanitized });
  } finally {
    if (pendingMaxLoadedTabsLimit === sanitized) {
      pendingMaxLoadedTabsLimit = null;
    }
  }
}

