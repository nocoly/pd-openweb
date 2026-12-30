import range from 'lodash/range';
import moment from 'moment';

const DATE_UNITS = ['year', 'month', 'day', 'hour', 'minute', 'second'];
const TIME_UNIT_LIMITS = { hour: 23, minute: 59, second: 59 };
const TIME_UNIT_GETTERS = { hour: 'getHours', minute: 'getMinutes', second: 'getSeconds' };
const toPickerOption = value => ({ label: String(value).padStart(2, '0'), value: String(value) });

export const normalizeMinuteStep = value => {
  const step = parseInt(value || '1');
  return Number.isNaN(step) ? 1 : Math.max(step, 1);
};

/** 不支持的选择精度统一回退到 second。 */
export const normalizePrecision = precision => {
  const normalizedPrecision = precision || 'second';
  return DATE_UNITS.includes(normalizedPrecision) ? normalizedPrecision : 'second';
};

/** 将 Date、Moment 或受支持的字符串转换为 Date，无效值返回 null。 */
export const normalizeDate = value => {
  if (!value) return null;

  const parsedValue =
    typeof value === 'string'
      ? moment(
          value,
          [moment.ISO_8601, 'YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD HH:mm', 'YYYY-MM-DD', 'HH:mm:ss', 'HH:mm'],
          true,
        )
      : moment(value);
  const date = value instanceof Date ? new Date(value.getTime()) : parsedValue.toDate();
  return Number.isNaN(date.getTime()) ? null : date;
};

/** 根据选择精度将边界扩展到对应时间单位的开始或结束。 */
export const normalizeBoundary = (value, precision, type) => {
  const date = normalizeDate(value);
  if (!date) return null;

  const unit = normalizePrecision(precision);
  return moment(date)[type === 'max' ? 'endOf' : 'startOf'](unit).toDate();
};

/** 获取日期模式从 year 到指定精度需要显示的列。 */
export const getDateUnits = precision => {
  const normalizedPrecision = normalizePrecision(precision);
  return DATE_UNITS.slice(0, DATE_UNITS.indexOf(normalizedPrecision) + 1);
};

/** 仅限制滚轮渲染范围；选中年份变化后移动窗口，不改变业务 min/max。 */
export const getDatePanelRange = (year, min, max) => {
  const start = new Date(0);
  start.setFullYear(year - 100, 0, 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(0);
  end.setFullYear(year + 100, 11, 31);
  end.setHours(23, 59, 59, 999);

  return {
    min: min && min > start ? min : start,
    max: max && max < end ? max : end,
  };
};

/** 获取纯时间模式需要显示的列。 */
export const getTimeUnits = precision => {
  const normalizedPrecision = normalizePrecision(precision);
  const units = ['hour'];

  if (['minute', 'second'].includes(normalizedPrecision)) units.push('minute');
  if (normalizedPrecision === 'second') units.push('second');

  return units;
};

/** 生成日期面板初始值并收敛到 min/max。 */
export const getInitialDate = ({ value, minuteStep, min, max }) => {
  let date = normalizeDate(value);

  if (!date) {
    date = minuteStep ? moment().set({ minute: 0, second: 0 }).toDate() : new Date();
  }

  if (min && date < min) return new Date(min.getTime());
  if (max && date > max) return new Date(max.getTime());
  return date;
};

/** 日期模式适当加宽年和日/周列。 */
export const getColumnTemplate = (units, mode) =>
  units.map(unit => (mode !== 'time' && ['year', 'day'].includes(unit) ? '1.42fr' : '1fr')).join(' ');

const matchesBoundaryHour = (boundary, date, ignoreDate) =>
  boundary &&
  date &&
  boundary.getHours() === date.getHours() &&
  (ignoreDate ||
    (boundary.getFullYear() === date.getFullYear() &&
      boundary.getMonth() === date.getMonth() &&
      boundary.getDate() === date.getDate()));

/** 标准分钟按 00 起算；范围内没有步长点时保留起始边界。 */
export const getSelectableMinutes = ({ date, minuteStep, min, max, ignoreDate = false }) => {
  const step = normalizeMinuteStep(minuteStep);
  const lower = matchesBoundaryHour(min, date, ignoreDate) ? min.getMinutes() : 0;
  const upper = matchesBoundaryHour(max, date, ignoreDate) ? max.getMinutes() : 59;
  const values = range(0, 60, step).filter(minute => minute >= lower && minute <= upper);

  return values.length || lower > upper ? values : [lower];
};

/** 将统一的分钟规则转换为 DatePickerView filter。 */
export const getDateMinuteFilter = ({ minuteStep, min, max }) => {
  if (normalizeMinuteStep(minuteStep) === 1) return undefined;

  return (minute, context = {}) => getSelectableMinutes({ date: context.date, minuteStep, min, max }).includes(minute);
};

/** 读取 Date 对象中指定时间单位的数值。 */
const getUnitValue = (date, unit) => date[TIME_UNIT_GETTERS[unit]]();

const matchesSelectedPrefix = (boundary, units, selected, unitIndex, date) =>
  units.slice(0, unitIndex).every((unit, index) => {
    const selectedValue = selected[index] === undefined ? getUnitValue(date, unit) : Number(selected[index]);
    return getUnitValue(boundary, unit) === selectedValue;
  });

/** 为纯时间 PickerView 生成应用边界和步长后的选项列。 */
export const getTimeColumns = ({ units, selected = [], date, min, max, minuteStep = 1 }) =>
  units.map((unit, unitIndex) => {
    const lower = min && matchesSelectedPrefix(min, units, selected, unitIndex, date) ? getUnitValue(min, unit) : 0;
    const upper =
      max && matchesSelectedPrefix(max, units, selected, unitIndex, date)
        ? getUnitValue(max, unit)
        : TIME_UNIT_LIMITS[unit];
    const step = unit === 'minute' ? normalizeMinuteStep(minuteStep) : 1;
    const values = range(0, TIME_UNIT_LIMITS[unit] + 1, step).filter(value => value >= lower && value <= upper);

    // 边界区间内没有标准步长点时，仍需提供起始边界供选择。
    return (values.length || lower > upper ? values : [lower]).map(toPickerOption);
  });

/** 将 Date 转换成 PickerView 使用的字符串数组。 */
export const getTimePickerValue = (date, units) => units.map(unit => String(getUnitValue(date, unit)));

const getTimeValue = date => date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();

export const isRangeInvalid = ({ min, max, ignoreDate = false }) =>
  !!min && !!max && (ignoreDate ? getTimeValue(min) > getTimeValue(max) : min > max);

const copyTime = (date, source) => {
  const result = new Date(date.getTime());
  result.setHours(source.getHours(), source.getMinutes(), source.getSeconds(), source.getMilliseconds());
  return result;
};

const clampToRange = ({ date, min, max, ignoreDate }) => {
  const value = ignoreDate ? getTimeValue(date) : date.getTime();
  const minValue = min && (ignoreDate ? getTimeValue(min) : min.getTime());
  const maxValue = max && (ignoreDate ? getTimeValue(max) : max.getTime());

  if (min && value < minValue) return ignoreDate ? copyTime(date, min) : new Date(min.getTime());
  if (max && value > maxValue) return ignoreDate ? copyTime(date, max) : new Date(max.getTime());
  return date;
};

/** 生成按边界和分钟步长收敛后的初始值。 */
export const getInitialTime = ({ value, precision = 'minute', minuteStep, min, max, ignoreDate = false }) => {
  const sourceDate = normalizeDate(value) || new Date();
  const sourceValue = ignoreDate ? getTimeValue(sourceDate) : sourceDate.getTime();
  const maxValue = max && (ignoreDate ? getTimeValue(max) : max.getTime());
  const clampedFromMax = max && sourceValue > maxValue;
  const date = clampToRange({ date: sourceDate, min, max, ignoreDate });
  const step = normalizeMinuteStep(minuteStep);
  if (step === 1 || !['minute', 'second'].includes(precision)) return date;

  const selectableMinutes = getSelectableMinutes({ date, minuteStep: step, min, max, ignoreDate });
  if (!selectableMinutes.length) return date;

  const currentMinute = date.getMinutes();
  const selectedMinute = selectableMinutes.filter(minute => minute <= currentMinute).pop() ?? selectableMinutes[0];
  if (selectedMinute === currentMinute) return date;

  const result = new Date(date.getTime());
  result.setMinutes(selectedMinute);
  if (selectedMinute > currentMinute) result.setSeconds(0, 0);
  if (selectedMinute < currentMinute && clampedFromMax) result.setSeconds(59, 999);
  return result;
};

/** 将 PickerView 返回的时分秒合并回原日期。 */
export const getDateFromTimePickerValue = (selected, units, sourceDate) => {
  const date = new Date(sourceDate.getTime());

  units.forEach((unit, index) => {
    if (selected[index] === null || selected[index] === undefined) return;

    const value = Number(selected[index]);
    if (Number.isNaN(value)) return;

    if (unit === 'hour') date.setHours(value);
    if (unit === 'minute') date.setMinutes(value);
    if (unit === 'second') date.setSeconds(value);
  });

  return date;
};
