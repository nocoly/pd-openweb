import moment from 'moment';
import { rangeDays } from '../../core/usageRange';
import { RESOURCE } from '../../core/usageResources';

export const readAccessDays = (data, range) => {
  const unavailable = _l('网站访问和接口调用暂时无法读取');

  if (data?.status !== 'available' || data.from !== range.from || data.to !== range.to) {
    throw new Error(data?.error || unavailable);
  }

  const length = rangeDays(range);
  const counts = [data.websiteVisits, data.backendCalls].map(points => {
    if (!Array.isArray(points) || points.length !== length) throw new Error(unavailable);
    return new Map(points.map(point => [point?.date, point?.value]));
  });
  const day = moment.utc(range.from);
  return Array.from({ length }, () => {
    const date = day.format('YYYY-MM-DD');
    day.add(1, 'day');
    const values = counts.map(series => series.get(date));
    if (values.some(value => typeof value !== 'string' || !/^\d+$/.test(value))) throw new Error(unavailable);
    return { date, value: BigInt(values[0]) + BigInt(values[1]) };
  });
};

// 网站访问和后端调用都计入普通访问，与网关分项共用图例和汇总逻辑。
export const accessResource = (days, granularity) => {
  const key = RESOURCE.standardCalls;
  if (!days) return { key, status: 'incomplete', total: null, points: [] };

  const sums = new Map();
  let total = BigInt(0);

  for (const { date, value } of days) {
    const bucket =
      granularity === 'day'
        ? date
        : moment
            .utc(date)
            .startOf(granularity === 'week' ? 'isoWeek' : 'month')
            .format('YYYY-MM-DD');
    sums.set(bucket, (sums.get(bucket) ?? BigInt(0)) + value);
    total += value;
  }

  return { key, total: String(total), points: Array.from(sums, ([date, value]) => ({ date, value: String(value) })) };
};
