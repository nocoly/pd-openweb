import moment from 'moment';
import { getDateToEn } from 'src/utils/domain/control/date';
import { dateConvertToUserZone } from 'src/utils/platform/runtime/timeZone';
import { getCurrentProject } from './project';

/** 按组织格式展示日期；配置对象支持用户时区及回退格式，旧位置参数保持原有行为。 */
export const formatProjectDate = (value, projectId, options, displayDateFormat) => {
  if (!value) return '';

  const {
    timeFormat = '',
    dateFormat,
    fallbackFormat,
    toUserZone = false,
  } = options && typeof options === 'object'
    ? options
    : { timeFormat: options || '', dateFormat: displayDateFormat, fallbackFormat: 'YYYY-MM-DD' };
  const date = toUserZone ? dateConvertToUserZone(value) : value;
  const showDateFormat = dateFormat || getCurrentProject(projectId).dateFormat || fallbackFormat;
  if (!showDateFormat) return date;

  const format = `${showDateFormat.replace(/#EN#$/, '')}${timeFormat ? ` ${timeFormat}` : ''}`;
  return getDateToEn(format, date, showDateFormat);
};

/** 保留简略时间规则，仅在原来的往年完整日期分支使用组织格式。 */
export const formatProjectTimeSpan = (value, projectId) => {
  const dateFormat = getCurrentProject(projectId).dateFormat;

  // createTimeSpan 使用昨天所在年份判断月日分支，保持元旦边界一致。
  if (dateFormat && moment(value).isBefore(moment().subtract(1, 'day'), 'year')) {
    return formatProjectDate(value, projectId, 'HH:mm', dateFormat);
  }

  return createTimeSpan(value);
};
