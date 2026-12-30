import moment from 'moment';

export const DATE_FORMAT = 'YYYY-MM-DD';
export const DATE_TIME_FORMAT = 'YYYY-MM-DD HH:mm';
// 按 moment 的周日到周六顺序，对应接口以周一为最低位的星期位掩码。
const WEEK_DAY_BITS = [64, 1, 2, 4, 8, 16, 32];

const addDay = days => moment().add(days, 'day').format('MM/DD/YYYY');

const getWeekDay = value => {
  const weekDays = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7 };
  return weekDays[value];
};

const getDateFromMessage = message => {
  if (!message) return null;

  const dateReg =
    /(今天)|(明天)|(后天)|下周([一二三四五六日])|周([一二三四五六日])|(([0-9]{2,4})年)?([0-9]{1,2})月([0-9]{1,2})[日,号]|([0-9]{1,2})[日,号]|([0-9]{1,2}[号,日])|([0-9]{1,2})[.]([0-9]{1,2})/g;
  const dateResult = dateReg.exec(message);
  let date = null;

  if (dateResult?.[1]) {
    date = addDay(0);
  } else if (dateResult?.[2]) {
    date = addDay(1);
  } else if (dateResult?.[3]) {
    date = addDay(2);
  } else if (dateResult?.[4]) {
    const targetDay = getWeekDay(dateResult[4]);
    date = addDay(-moment().day() + 7 + targetDay);
  } else if (dateResult?.[5]) {
    date = addDay(getWeekDay(dateResult[5]) - moment().day());
  } else if (dateResult?.[8] && dateResult?.[9]) {
    date = `${dateResult[8]}/${dateResult[9]}/${dateResult[7] || moment().year()}`;
  } else if (dateResult?.[10]) {
    date = `${moment().month() + 1}/${dateResult[10]}/${moment().year()}`;
  } else if (dateResult?.[12] && dateResult?.[13]) {
    date = `${dateResult[12]}/${dateResult[13]}/${moment().year()}`;
  }

  if (!date) return null;

  const timeReg = /(([上下])午)?([0-9]{1,2})点([0-9]{1,2})?|([0-9]{1,2}):([0-9]{1,2})/;
  const timeResult = timeReg.exec(message);
  let hour = 0;
  let minute = 0;

  if (timeResult?.[3]) {
    hour = Number(timeResult[3]);
    minute = Number(timeResult[4] || 0);
    if (timeResult[2] === '下' && hour < 12) hour += 12;
    if (timeResult[2] === '上' && hour === 12) hour = 0;
  } else if (timeResult?.[5]) {
    hour = Number(timeResult[5]);
    minute = Number(timeResult[6]);
  }

  const dateTime = moment(date, 'MM/DD/YYYY').hour(hour).minute(minute).second(0).millisecond(0);
  return dateTime.isValid() ? dateTime : null;
};

const getDefaultStart = () => {
  const now = moment().second(0).millisecond(0);
  return now.minute() < 30 ? now.minute(30) : now.add(1, 'hour').startOf('hour');
};

export const getInitialDateRange = settings => {
  const start = moment(settings.Start);
  const end = moment(settings.End);

  if (start.isValid() && end.isValid()) return [start, end];
  if (start.isValid()) return [start, start.clone().add(1, 'hour')];
  if (end.isValid()) return [end.clone().subtract(1, 'hour'), end];

  const messageStart = getDateFromMessage(settings.Message);
  const defaultStart = messageStart || getDefaultStart();
  return [defaultStart, defaultStart.clone().add(1, 'hour')];
};

export const getRepeatWeekDay = (repeatConfig, start) => {
  const weekDays = repeatConfig.weekDays.length ? repeatConfig.weekDays : [WEEK_DAY_BITS[moment(start).day()]];
  return weekDays.reduce((result, value) => result + Number(value), 0);
};

export const adjustRepeatWeekDayByTimezone = (weekDay, start, timezone) => {
  const beijingDay = moment(start).utcOffset(8).format('YYYY-MM-DD');
  const currentDay = moment(start)
    .utcOffset((timezone / 60) * -1)
    .format('YYYY-MM-DD');
  const diffDay = moment(beijingDay).diff(moment(currentDay), 'day');

  if (!diffDay) return weekDay;

  return weekDay
    .toString(2)
    .split('')
    .reduce((result, value, index, values) => {
      if (value !== '1') return result;

      let square = values.length - index - 1 + diffDay;
      if (square > 6) square -= 7;
      if (square < 0) square += 7;
      return result + Math.pow(2, square);
    }, 0);
};

export const getWeekDayOptions = () =>
  WEEK_DAY_BITS.map((value, day) => ({
    label: moment().day(day).format('dd'),
    value,
  }));

const getWeekDayBit = date => WEEK_DAY_BITS[moment(date).day()];

export const getDefaultRepeatConfig = start => ({
  type: '1',
  interval: 1,
  weekDays: [getWeekDayBit(start)],
  endType: '0',
  count: 1,
  untilDate: moment(start).startOf('day'),
});

export const getRepeatUnit = type => {
  switch (type) {
    case '0':
      return _l('天');
    case '1':
      return _l('周');
    case '2':
      return _l('月');
    case '3':
      return _l('年');
    default:
      return '';
  }
};

export const getRepeatSummary = (config, start) => {
  const intervalText = config.interval === 1 ? '' : ` ${config.interval} `;
  let message = '';

  if (config.type === '0') {
    message = `${_l('每')}${intervalText}${_l('天')}`;
  } else if (config.type === '1') {
    const selectedWeekDays = (config.weekDays.length ? config.weekDays : [getWeekDayBit(start)])
      .map(value => WEEK_DAY_BITS.indexOf(value))
      .filter(day => day >= 0)
      .sort((a, b) => a - b);

    message = `${_l('每')}${intervalText}${_l('周')} `;
    if (
      selectedWeekDays.length === 5 &&
      selectedWeekDays[0] === 1 &&
      selectedWeekDays[selectedWeekDays.length - 1] === 5
    ) {
      message += _l('在 工作日');
    } else {
      message += `${_l('星期')}${selectedWeekDays.map(day => moment().day(day).format('dd')).join('、')}`;
    }
  } else if (config.type === '2') {
    message = _l('每%0月 在第 %1 天', intervalText, moment(start).format('DD'));
  } else {
    message = _l('每%0年 在 %1', intervalText, moment(start).format(_l('MM月DD日')));
  }

  if (config.endType === '1') {
    message += `，${_l('共 %0 次', config.count)}`;
  } else if (config.endType === '2') {
    message += `，${_l('截止到 %0', moment(config.untilDate).format(_l('YYYY年MM月DD日')))}`;
  }

  return message;
};
