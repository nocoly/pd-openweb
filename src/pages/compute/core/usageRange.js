import moment from 'moment';

const format = 'YYYY-MM-DD';
export const beijingToday = () => moment().utcOffset(480).format(format);

export const presetRange = (preset, today = beijingToday()) => {
  const start = moment.utc(today);
  let end = start.clone().subtract(1, 'day');

  switch (preset) {
    case 'yesterday':
      start.subtract(1, 'day');
      break;
    case 'thisWeek':
      start.startOf('isoWeek');
      break;
    case 'lastWeek':
      start.subtract(1, 'week').startOf('isoWeek');
      end = start.clone().endOf('isoWeek');
      break;
    case 'thisMonth':
      start.startOf('month');
      break;
    case 'lastMonth':
      start.subtract(1, 'month').startOf('month');
      end = start.clone().endOf('month');
      break;
    case '6m':
    case '12m':
      start.subtract(parseInt(preset, 10), 'months');
      break;
    default:
      start.subtract(Number(preset), 'days');
  }

  return { from: start.format(format), to: end.format(format) };
};

export const rangeDays = ({ from, to }) => moment.utc(to).diff(moment.utc(from), 'days') + 1;

export const validRange = (range, today = beijingToday()) =>
  moment.utc(range.from, format, true).isValid() &&
  moment.utc(range.to, format, true).isValid() &&
  range.from >= '2000-01-01' &&
  range.to < today &&
  rangeDays(range) > 0 &&
  rangeDays(range) <= 366;
