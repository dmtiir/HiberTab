"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.DEFAULT_LOCALE = "en";

HiberTab.SUPPORTED_LOCALES = Object.freeze([
  "en",
  "ru",
  "es",
  "fr",
  "de",
  "pt_BR",
  "zh_CN",
  "ja",
  "ko",
  "tr",
  "pl",
  "nl",
  "uk",
  "cs",
  "ro",
  "hi",
  "id",
  "vi",
  "sv",
  "ar",
  "th",
  "hu",
  "el",
  "fi",
  "nb",
  "da",
  "ca",
  "he"
]);

HiberTab.LOCALE_ALIASES = Object.freeze({
  "en-us": "en",
  "en-gb": "en",

  "es-es": "es",
  "es-mx": "es",

  "zh": "zh_CN",
  "zh-cn": "zh_CN",
  "zh-hans": "zh_CN",
  "zh-hans-cn": "zh_CN",

  "pt": "pt_BR",
  "pt-br": "pt_BR",
  "pt-pt": "pt_BR",

  "no": "nb",
  "nb-no": "nb",

  "iw": "he"
});

HiberTab.RTL_LOCALES = Object.freeze([
  "ar",
  "he"
]);

HiberTab.i18nState = {
  loaded: false,
  loading: null,
  locale: HiberTab.DEFAULT_LOCALE,
  uiLanguage: "",
  messages: null
};

HiberTab.normalizeI18nLanguageCode = function normalizeI18nLanguageCode(languageCode) {
  return String(languageCode || "").replace("_", "-").toLowerCase();
};

HiberTab.isSupportedLocale = function isSupportedLocale(locale) {
  return HiberTab.SUPPORTED_LOCALES.includes(locale);
};

HiberTab.resolveSupportedLocale = function resolveSupportedLocale(candidate) {
  if (!candidate) {
    return "";
  }

  if (HiberTab.isSupportedLocale(candidate)) {
    return candidate;
  }

  const alias = HiberTab.LOCALE_ALIASES[candidate];
  if (alias && HiberTab.isSupportedLocale(alias)) {
    return alias;
  }

  return "";
};

HiberTab.getI18nLocaleForUiLanguage = function getI18nLocaleForUiLanguage(uiLanguage) {
  const normalized = HiberTab.normalizeI18nLanguageCode(uiLanguage);
  const language = normalized.split("-")[0];

  return HiberTab.resolveSupportedLocale(normalized) ||
    HiberTab.resolveSupportedLocale(language) ||
    HiberTab.DEFAULT_LOCALE;
};

HiberTab.isRtlLocale = function isRtlLocale(locale) {
  return HiberTab.RTL_LOCALES.includes(locale);
};

HiberTab.getCurrentI18nTarget = function getCurrentI18nTarget() {
  const uiLanguage = typeof browser !== "undefined" && browser.i18n &&
    typeof browser.i18n.getUILanguage === "function"
    ? browser.i18n.getUILanguage()
    : "";

  return {
    uiLanguage: uiLanguage || "",
    locale: HiberTab.getI18nLocaleForUiLanguage(uiLanguage)
  };
};

HiberTab.ensureI18nLoaded = async function ensureI18nLoaded() {
  const target = HiberTab.getCurrentI18nTarget();

  if (HiberTab.i18nState.loaded === true &&
    HiberTab.i18nState.locale === target.locale &&
    HiberTab.i18nState.uiLanguage === target.uiLanguage) {
    return false;
  }

  if (HiberTab.i18nState.loading) {
    await HiberTab.i18nState.loading;

    if (HiberTab.i18nState.loaded === true &&
      HiberTab.i18nState.locale === target.locale &&
      HiberTab.i18nState.uiLanguage === target.uiLanguage) {
      return false;
    }
  }

  HiberTab.i18nState.loading = (async () => {
    const messages = await HiberTab.loadI18nMessages(target.locale);

    HiberTab.i18nState.uiLanguage = target.uiLanguage;
    HiberTab.i18nState.locale = target.locale;
    HiberTab.i18nState.messages = messages;
    HiberTab.i18nState.loaded = true;
    return true;
  })();

  try {
    return await HiberTab.i18nState.loading;
  } finally {
    HiberTab.i18nState.loading = null;
  }
};

HiberTab.loadI18nMessages = async function loadI18nMessages(locale) {
  const url = browser.runtime.getURL(`_locales/${locale}/messages.json`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Unable to load locale messages: ${locale}`);
  }

  return response.json();
};

HiberTab.i18n = function i18n(messageName, substitutions = undefined) {
  if (!messageName) {
    return "";
  }

  const entry = HiberTab.i18nState.messages && HiberTab.i18nState.messages[messageName];
  if (entry && typeof entry.message === "string") {
    return HiberTab.applyI18nSubstitutions(entry, substitutions);
  }

  if (typeof browser !== "undefined" && browser.i18n && typeof browser.i18n.getMessage === "function") {
    const message = substitutions === undefined
      ? browser.i18n.getMessage(messageName)
      : browser.i18n.getMessage(messageName, substitutions);

    return message || "";
  }

  return "";
};

HiberTab.applyI18nSubstitutions = function applyI18nSubstitutions(entry, substitutions = undefined) {
  const values = Array.isArray(substitutions)
    ? substitutions
    : substitutions === undefined
      ? []
      : [substitutions];

  const placeholders = entry.placeholders || {};
  return entry.message.replace(/\$([A-Za-z0-9_]+)\$/g, (match, name) => {
    const placeholder = placeholders[name];
    if (!placeholder || typeof placeholder.content !== "string") {
      return match;
    }

    const indexMatch = placeholder.content.match(/^\$(\d+)$/);
    if (!indexMatch) {
      return placeholder.content;
    }

    const index = Number(indexMatch[1]) - 1;
    return values[index] !== undefined ? String(values[index]) : "";
  });
};

HiberTab.i18nOr = function i18nOr(messageName, fallback, substitutions = undefined) {
  const message = HiberTab.i18n(messageName, substitutions);
  return message || fallback;
};
