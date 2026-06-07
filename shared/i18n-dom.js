"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.I18N_HTML_KEYS = Object.freeze([
  "aboutConfigStepOpen",
  "aboutConfigStepRestoreOnDemand",
  "aboutConfigStepPinnedOnDemand",
  "whyNotInExtensionParagraph2",
  "startupRulesParagraph3",
  "unloadedTabAppearanceStepOpenConfig",
  "unloadedTabAppearanceStepEnablePref",
  "unloadedTabAppearanceStepOpenSupport",
  "unloadedTabAppearanceStepOpenProfile",
  "unloadedTabAppearanceStepCreateChrome",
  "unloadedTabAppearanceStepCreateFile",
  "unloadedTabAppearanceOptionalParagraph2"
]);

HiberTab.isI18nHtmlKeyAllowed = function isI18nHtmlKeyAllowed(key) {
  return HiberTab.I18N_HTML_KEYS.includes(key);
};

HiberTab.localizeDocument = async function localizeDocument(root = document) {
  const localeChanged = await HiberTab.ensureI18nLoaded();

  if (root === document && document.documentElement) {
    document.documentElement.lang = HiberTab.i18nState.locale;
    document.documentElement.dir = HiberTab.isRtlLocale(HiberTab.i18nState.locale) ? "rtl" : "ltr";
  }

  for (const node of root.querySelectorAll("[data-i18n]")) {
    node.textContent = HiberTab.i18nOr(node.dataset.i18n, node.textContent || "");
  }

  for (const node of root.querySelectorAll("[data-i18n-html]")) {
    const key = node.dataset.i18nHtml;
    if (HiberTab.isI18nHtmlKeyAllowed(key)) {
      node.innerHTML = HiberTab.i18nOr(key, node.innerHTML || "");
    } else {
      node.textContent = HiberTab.i18nOr(key, node.textContent || "");
    }
  }

  const localizedAttributes = [
    ["data-i18n-title", "title"],
    ["data-i18n-aria-label", "aria-label"],
    ["data-i18n-placeholder", "placeholder"]
  ];

  for (const [dataAttribute, targetAttribute] of localizedAttributes) {
    for (const node of root.querySelectorAll(`[${dataAttribute}]`)) {
      const key = node.getAttribute(dataAttribute);
      const message = HiberTab.i18n(key);
      if (message) {
        node.setAttribute(targetAttribute, message);
      }
    }
  }

  return localeChanged;
};
