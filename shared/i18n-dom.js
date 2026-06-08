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

HiberTab.renderI18nCodeMarkup = function renderI18nCodeMarkup(node, message) {
  node.textContent = "";

  const codeTagPattern = /<code>(.*?)<\/code>/gs;
  let cursor = 0;
  let match;
  let foundCodeTag = false;

  while ((match = codeTagPattern.exec(message)) !== null) {
    foundCodeTag = true;

    if (match.index > cursor) {
      node.appendChild(document.createTextNode(message.slice(cursor, match.index)));
    }

    const codeNode = document.createElement("code");
    codeNode.textContent = match[1];
    node.appendChild(codeNode);

    cursor = codeTagPattern.lastIndex;
  }

  if (cursor < message.length) {
    node.appendChild(document.createTextNode(message.slice(cursor)));
  }

  if (!foundCodeTag) {
    node.textContent = message;
  }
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
    const message = HiberTab.i18nOr(key, node.textContent || "");
    if (HiberTab.isI18nHtmlKeyAllowed(key)) {
      HiberTab.renderI18nCodeMarkup(node, message);
    } else {
      node.textContent = message;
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
