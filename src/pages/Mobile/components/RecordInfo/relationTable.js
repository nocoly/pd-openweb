export function isPagedRelationTable(control = {}) {
  const advancedSetting = control.advancedSetting || {};
  return (
    control.type === 29 &&
    control.enumDefault === 2 &&
    [2, 5, 6].includes(parseInt(advancedSetting.originShowType || advancedSetting.showtype, 10)) &&
    !advancedSetting.layercontrolid &&
    advancedSetting.h5showtype === '3'
  );
}
