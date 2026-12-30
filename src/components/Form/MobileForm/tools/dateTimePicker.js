import { getDynamicValue } from '../../core/formUtils';

/** 兼容历史数据中不足五位的纯数字日期时间值。 */
export const isInvalidDateTimeValue = value => /^\d+$/.test(String(value)) && String(value).length < 5;

/** 根据表单数据解析日期、时间字段配置的动态最小值或最大值。 */
export const getDynamicBoundaryValue = ({ source, formData, masterData, control }) => {
  if (!source) return null;

  return getDynamicValue(formData, { ...control, advancedSetting: { defsource: source } }, masterData);
};
