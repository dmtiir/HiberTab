"use strict";

var HiberTab = globalThis.HiberTab || (globalThis.HiberTab = {});

HiberTab.DISCARD_TIME_OPTIONS = Object.freeze([
  Object.freeze({ value: 0.5, labelKey: "timeHalfLabel", menuTitleKey: "timeHalfMenu" }),
  Object.freeze({ value: 1, labelKey: "time1Label", menuTitleKey: "time1Menu" }),
  Object.freeze({ value: 2, labelKey: "time2Label", menuTitleKey: "time2Menu" }),
  Object.freeze({ value: 5, labelKey: "time5Label", menuTitleKey: "time5Menu" }),
  Object.freeze({ value: 10, labelKey: "time10Label", menuTitleKey: "time10Menu" }),
  Object.freeze({ value: 15, labelKey: "time15Label", menuTitleKey: "time15Menu" }),
  Object.freeze({ value: 20, labelKey: "time20Label", menuTitleKey: "time20Menu" }),
  Object.freeze({ value: 30, labelKey: "time30Label", menuTitleKey: "time30Menu" }),
  Object.freeze({ value: 60, labelKey: "time60Label", menuTitleKey: "time60Menu" })
]);

HiberTab.CHECK_PERIOD_OPTIONS = Object.freeze([
  Object.freeze({ value: 0.5, labelKey: "timeHalfLabel", menuTitleKey: "timeHalfMenu" }),
  Object.freeze({ value: 1, labelKey: "time1Label", menuTitleKey: "time1Menu" }),
  Object.freeze({ value: 2, labelKey: "time2Label", menuTitleKey: "time2Menu" }),
  Object.freeze({ value: 5, labelKey: "time5Label", menuTitleKey: "time5Menu" }),
  Object.freeze({ value: 10, labelKey: "time10Label", menuTitleKey: "time10Menu" }),
  Object.freeze({ value: 15, labelKey: "time15Label", menuTitleKey: "time15Menu" }),
  Object.freeze({ value: 20, labelKey: "time20Label", menuTitleKey: "time20Menu" }),
  Object.freeze({ value: 30, labelKey: "time30Label", menuTitleKey: "time30Menu" }),
  Object.freeze({ value: 60, labelKey: "time60Label", menuTitleKey: "time60Menu" })
]);


HiberTab.LOADED_TABS_LIMIT_OPTIONS = Object.freeze([
  Object.freeze({ value: 10, labelKey: "tabs10Label", menuTitle: "10" }),
  Object.freeze({ value: 15, labelKey: "tabs15Label", menuTitle: "15" }),
  Object.freeze({ value: 20, labelKey: "tabs20Label", menuTitle: "20" }),
  Object.freeze({ value: 30, labelKey: "tabs30Label", menuTitle: "30" }),
  Object.freeze({ value: 40, labelKey: "tabs40Label", menuTitle: "40" }),
  Object.freeze({ value: 50, labelKey: "tabs50Label", menuTitle: "50" }),
  Object.freeze({ value: 60, labelKey: "tabs60Label", menuTitle: "60" }),
  Object.freeze({ value: 70, labelKey: "tabs70Label", menuTitle: "70" }),
  Object.freeze({ value: 80, labelKey: "tabs80Label", menuTitle: "80" }),
  Object.freeze({ value: 90, labelKey: "tabs90Label", menuTitle: "90" }),
  Object.freeze({ value: 100, labelKey: "tabs100Label", menuTitle: "100" }),
  Object.freeze({ value: 150, labelKey: "tabs150Label", menuTitle: "150" }),
  Object.freeze({ value: 200, labelKey: "tabs200Label", menuTitle: "200" }),
  Object.freeze({ value: 300, labelKey: "tabs300Label", menuTitle: "300" }),
  Object.freeze({ value: 400, labelKey: "tabs400Label", menuTitle: "400" }),
  Object.freeze({ value: 500, labelKey: "tabs500Label", menuTitle: "500" }),
  Object.freeze({ value: 600, labelKey: "tabs600Label", menuTitle: "600" }),
  Object.freeze({ value: 700, labelKey: "tabs700Label", menuTitle: "700" })
]);


HiberTab.RECENTLY_USED_PROTECTED_TAB_LIMIT_OPTIONS = Object.freeze([
  Object.freeze({ value: 3, label: "3" }),
  Object.freeze({ value: 5, label: "5" }),
  Object.freeze({ value: 10, label: "10" }),
  Object.freeze({ value: 15, label: "15" }),
  Object.freeze({ value: 20, label: "20" }),
  Object.freeze({ value: 30, label: "30" }),
  Object.freeze({ value: 50, label: "50" })
]);

HiberTab.RECENTLY_USED_PROTECTED_TAB_LIMIT_VALUES = Object.freeze(
  HiberTab.RECENTLY_USED_PROTECTED_TAB_LIMIT_OPTIONS.map((option) => option.value)
);

HiberTab.LOADED_TABS_LIMIT_VALUES = Object.freeze(HiberTab.LOADED_TABS_LIMIT_OPTIONS.map((option) => option.value));

HiberTab.DISCARD_TIME_VALUES = Object.freeze(HiberTab.DISCARD_TIME_OPTIONS.map((option) => option.value));

HiberTab.CHECK_PERIOD_VALUES = Object.freeze(HiberTab.CHECK_PERIOD_OPTIONS.map((option) => option.value));



HiberTab.TAB_LOADING_SPEED_PROFILE_OPTIONS = Object.freeze([
  Object.freeze({ value: "fast", labelKey: "tabLoadingSpeedFast", menuTitleKey: "tabLoadingSpeedFast" }),
  Object.freeze({ value: "slow", labelKey: "tabLoadingSpeedSlow", menuTitleKey: "tabLoadingSpeedSlow" })
]);

HiberTab.getOptionByValue = function getOptionByValue(options, value) {
  for (const option of options) {
    if (option.value === value) {
      return option;
    }
  }

  return Object.freeze({ value, label: String(value), menuTitle: String(value) });
};
