const PARAM_NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

export const SOURCE_FIELD_KEYS = [
  'extendSourceId',
  'ipControlId',
  'browserControlId',
  'deviceControlId',
  'systemControlId',
];

export function getLinkParams(extendDatas) {
  const params = safeParse(extendDatas?.linkParams, 'array');
  return Array.isArray(params) ? params : [];
}

export function getParamNameError(name) {
  if (name === 'source') return _l('source 已用于来源渠道，请使用其他参数名称。');
  if (!name) return _l('请输入参数名称');
  return PARAM_NAME.test(name) ? '' : _l('参数名称需以英文字母开头，仅支持字母、数字和下划线');
}

// 仅转换有效映射，系统自动记录字段优先，避免历史冲突配置覆盖来源及设备信息。
export function getLinkParamControls(settings, search) {
  const query = new URLSearchParams(search);
  const occupied = new Set([
    ...SOURCE_FIELD_KEYS.map(key => settings[key]),
    ...Object.values(settings.weChatSetting?.fieldMaps || {}),
  ]);
  return getLinkParams(settings.extendDatas).reduce((result, { name, controlId }) => {
    const control = settings.originalControls.find(item => item.controlId === controlId && item.type === 2);
    if (!control || occupied.has(controlId) || getParamNameError(name)) return result;
    occupied.add(controlId);
    result.push({
      controlId,
      controlName: control.controlName,
      type: control.type,
      value: query.get(name) || '',
    });
    return result;
  }, []);
}
