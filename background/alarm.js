"use strict";

HiberTab.createOrUpdateAlarm = async function createOrUpdateAlarm() {
  const settings = await HiberTab.getSettings();

  await browser.alarms.clear(HiberTab.CHECK_ALARM_NAME);

  if (!HiberTab.isAutomaticWorkEnabled(settings)) {
    return { active: false };
  }

  const periodInMinutes = HiberTab.sanitizeCheckPeriod(settings.checkPeriodMinutes);
  await browser.alarms.create(HiberTab.CHECK_ALARM_NAME, {
    periodInMinutes
  });

  return { active: true, periodInMinutes };
};

HiberTab.isCheckAlarmName = function isCheckAlarmName(alarmName) {
  return alarmName === HiberTab.CHECK_ALARM_NAME;
};
