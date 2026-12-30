import moment from 'moment';
import { isTimeStyle } from 'src/utils/domain/control/type';

const parseDate = value => {
  if (typeof value !== 'string' || !value.trim()) return null;
  // 输入已转换为用户时区的墙上时间，避免再次套用浏览器本地时区（含夏令时）。
  const date = moment.utc(value, [moment.ISO_8601, 'YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD HH:mm'], true);
  return date.isValid() ? date : null;
};

// 不包含较早日期，包含较晚日期；整周直接计数，避免长时间跨度逐日遍历。
const countWorkDays = (earlier, later, dayOff) => {
  const days = later.diff(earlier, 'days');
  const weeks = Math.floor(days / 7);
  const rest = days % 7;
  const workDaysPerWeek = Array.from({ length: 7 }, (_, day) => day).filter(day => !dayOff.includes(day)).length;
  let count = weeks * workDaysPerWeek;

  for (let offset = 1; offset <= rest; offset++) {
    if (!dayOff.includes((earlier.day() + offset) % 7)) count++;
  }

  return count;
};

export const getPlanTimeDifference = (actual, planned, actualControl, planControl, viewConfig) => {
  const actualDate = parseDate(actual);
  const planDate = parseDate(planned);
  if (!actualDate || !planDate) return null;

  if (viewConfig.onlyWorkDay) {
    actualDate.startOf('day');
    planDate.startOf('day');
    const direction = actualDate.isBefore(planDate) ? -1 : 1;
    const earlier = direction < 0 ? actualDate : planDate;
    const later = direction < 0 ? planDate : actualDate;
    return { value: direction * countWorkDays(earlier, later, viewConfig.dayOff || []), unit: 'workday' };
  }

  if (isTimeStyle(actualControl) && isTimeStyle(planControl)) {
    const hours = actualDate.diff(planDate, 'hours');
    return Math.abs(hours) < 24 ? { value: hours, unit: 'hour' } : { value: Math.trunc(hours / 24), unit: 'day' };
  }

  return { value: actualDate.startOf('day').diff(planDate.startOf('day'), 'days'), unit: 'day' };
};

const formatDuration = ({ value, unit }) => {
  const amount = Math.abs(value);
  if (unit === 'workday') return _l('%0 个工作日', amount);
  if (unit === 'hour') return _l('%0 小时', amount);
  return _l('%0 天', amount);
};

const formatRange = (startTime, endTime) => {
  const start = parseDate(startTime);
  const end = parseDate(endTime);
  if (!start && !end) return _l('未填写');
  const crossYear = start && end && start.year() !== end.year();

  const formatDate = (date, value, isEnd) => {
    if (!date) return _l('未填写');
    const hasTime = value.includes(' ') || value.includes('T');
    const dateFormat = crossYear ? 'YYYY/M/D' : isEnd && start?.isSame(end, 'month') && !hasTime ? 'D' : 'M/D';
    return date.format(`${dateFormat}${hasTime ? ' HH:mm' : ''}`);
  };

  return `${formatDate(start, startTime)}~${formatDate(end, endTime, true)}`;
};

export const getPlanDeviation = (row, viewConfig, now) => {
  if (!viewConfig.enablePlanTime || !row.planTime) return null;
  const { startTime: planStart, endTime: planEnd } = row.planTime;
  const { startControl, endControl, planStartControl, planEndControl } = viewConfig;
  const actualStart = row.startTime;
  const actualEnd = row.endTime;
  const start = parseDate(actualStart);
  const end = parseDate(actualEnd);
  const plannedStart = parseDate(planStart);
  const plannedEnd = parseDate(planEnd);
  if (!plannedStart || !plannedEnd || plannedEnd.isBefore(plannedStart)) return null;

  const result = { planRange: formatRange(planStart, planEnd), status: '', tone: 'neutral', process: '', badge: '' };
  const startDiff = getPlanTimeDifference(actualStart, planStart, startControl, planStartControl, viewConfig);

  if (startDiff?.value) {
    result.process =
      startDiff.value < 0 ? _l('提前 %0开始', formatDuration(startDiff)) : _l('延后 %0开始', formatDuration(startDiff));
  }

  if (!start && end) result.actualRange = formatRange(actualStart, actualEnd);

  if (end) {
    if (start && end.isBefore(start)) return { ...result, process: '' };
    const endDiff = getPlanTimeDifference(actualEnd, planEnd, endControl, planEndControl, viewConfig);
    // 完成状态按字段精度比较，不能使用取整后的小时数或工作日数判断是否延期。
    const compareUnit = isTimeStyle(endControl) && isTimeStyle(planEndControl) ? 'minute' : 'day';
    const isLate = end.isAfter(plannedEnd, compareUnit);
    const isEarly = end.isBefore(plannedEnd, compareUnit);

    if (!isLate && !isEarly) {
      result.status = _l('按计划完成');
    } else {
      result.tone = isLate ? 'error' : 'success';

      if (endDiff.value) {
        result.status = isLate
          ? _l('延期 %0完成', formatDuration(endDiff))
          : _l('提前 %0完成', formatDuration(endDiff));
        result.badge = isLate ? _l('延期 %0', formatDuration(endDiff)) : _l('提前 %0', formatDuration(endDiff));
      } else {
        result.status = isLate ? _l('延期完成') : _l('提前完成');
        result.badge = isLate ? _l('延期') : _l('提前');
      }
    }

    return result;
  }

  result.actualRange = formatRange(actualStart, actualEnd);
  const today = parseDate(now);
  if (!today) return result;
  // 未完成状态按用户所在时区的自然日判断，提示时长仍保留字段精度和工作日口径。
  const endDiff = getPlanTimeDifference(now, planEnd, planEndControl, planEndControl, viewConfig);

  if (start) {
    if (today.isAfter(plannedEnd, 'day')) {
      result.status = _l('已超计划 %0未完成', formatDuration(endDiff));
      result.badge = _l('超期 %0', formatDuration(endDiff));
      result.tone = 'error';
    } else if (today.isBefore(plannedEnd, 'day')) {
      result.status = _l('剩余 %0', formatDuration(endDiff));
    } else {
      result.status = _l('计划今天完成');
      result.tone = 'warning';
    }
  } else {
    const startDiff = getPlanTimeDifference(now, planStart, planStartControl, planStartControl, viewConfig);

    if (today.isAfter(plannedEnd, 'day')) {
      result.status = _l('已超计划 %0未开始', formatDuration(endDiff));
      result.tone = 'error';
    } else if (today.isSame(plannedEnd, 'day')) {
      result.status = _l('计划今天完成');
      result.tone = 'warning';
    } else if (today.isBefore(plannedStart, 'day')) {
      result.status = _l('%0后开始', formatDuration(startDiff));
    } else if (today.isSame(plannedStart, 'day')) {
      result.status = _l('计划今天开始');
      result.tone = 'warning';
    } else {
      result.status = _l('尚未开始');
    }
  }

  return result;
};
