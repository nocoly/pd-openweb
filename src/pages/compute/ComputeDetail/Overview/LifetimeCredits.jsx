import React, { useCallback } from 'react';
import moment from 'moment';
import { LoadDiv } from 'ming-ui';
import { Flex } from 'ming-ui/antd-components';
import adminApi from '../../api/admin';
import { formatCredits } from '../../components/Consumption/format';
import { beijingToday } from '../../core/usageRange';
import { DetailCard } from '../components/DetailPage';
import useDetailRequest from '../core/useDetailRequest';

export default function LifetimeCredits({ app }) {
  const created = app.createdAt && moment(app.createdAt, moment.ISO_8601, true);
  const start = created && created.isValid() ? created.utcOffset(480).format('YYYY-MM-DD') : '';
  const from = start > '2000-01-01' ? start : '2000-01-01';
  const yesterday = moment.utc(beijingToday()).subtract(1, 'day').format('YYYY-MM-DD');
  const load = useCallback(
    async (org, options) => {
      let units = BigInt(0);
      let through = '';
      // 每次最多查询 366 个账日，只累计已出账的日金额。
      const cursor = moment.utc(from);

      while (cursor.format('YYYY-MM-DD') <= yesterday) {
        const first = cursor.format('YYYY-MM-DD');
        const last = cursor.add(365, 'days').format('YYYY-MM-DD');
        const data = await adminApi.getAppUsageDetails(
          {
            org,
            app: app.name,
            from: first,
            to: last < yesterday ? last : yesterday,
            granularity: 'day',
          },
          options,
        );
        if (options.abortController.signal.aborted) return;
        for (const bucket of data.buckets) {
          if (bucket.totalCreditUnits == null) continue;
          units += BigInt(bucket.totalCreditUnits);
          if (bucket.date > through) through = bucket.date;
        }

        cursor.add(1, 'day');
      }

      return { units, through };
    },
    [app.name, from, yesterday],
  );
  const { data, loading, error } = useDetailRequest(from <= yesterday ? load : null);
  const note =
    from > yesterday
      ? _l('尚无已结束账日')
      : error
        ? _l('获取失败，请稍后重试')
        : data?.through && _l('截至 %0', data.through);
  return (
    <DetailCard vertical gap={8}>
      <span className="textSecondary">{_l('累计信用点消耗')}</span>
      <Flex align="center" gap={8} wrap>
        {loading ? <LoadDiv /> : <strong className="Font20">{data?.through ? formatCredits(data.units) : '—'}</strong>}
        {note && <span className="Font12 textSecondary">{note}</span>}
      </Flex>
    </DetailCard>
  );
}
