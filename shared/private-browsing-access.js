"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.getPrivateBrowsingAccess = async function getPrivateBrowsingAccess() {
  if (typeof browser === "undefined"
      || !browser.extension
      || typeof browser.extension.isAllowedIncognitoAccess !== "function") {
    return Object.freeze({ supported: false, allowed: false });
  }

  try {
    const allowed = await browser.extension.isAllowedIncognitoAccess();
    return Object.freeze({ supported: true, allowed: allowed === true });
  } catch (_error) {
    return Object.freeze({ supported: false, allowed: false });
  }
};
