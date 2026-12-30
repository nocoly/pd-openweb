import React, { useState } from 'react';
import styled from 'styled-components';
import { LoadDiv, ScrollView } from 'ming-ui';
import { Alert, Flex } from 'ming-ui/antd-components';
import { presetRange, rangeDays, validRange } from '../../core/usageRange';
import PageHeading from '../PageHeading';
import BillingRules from './BillingRules';
import { formatCredits } from './format';
import RangeFilter from './RangeFilter';
import ResourceBoard from './ResourceBoard';
import UsageChart from './UsageChart';

const Content = styled(Flex)`
  padding: 24px 32px 48px;
  color: var(--color-text-primary);
  .usagePanel,
  .metricCard {
    min-width: 0;
    background: var(--color-background-primary);
    border: 1px solid var(--color-border-secondary);
    border-radius: 8px;
  }
  .usagePanel {
    padding: 18px 20px;
  }
  .metricCard {
    padding: 16px 16px 8px;
    height: 100%;
  }
  .metricCard:not(.metricWide) {
    display: flex;
    flex-direction: column;
    .resourceFigure {
      margin-block-start: auto;
    }
  }
  .visitLegend {
    margin-block: 8px;
    i {
      width: 6px;
      height: 6px;
      border-radius: 1px;
    }
  }
  .chartCaption {
    margin-block-end: 4px;
  }
  .usageTotal {
    font-size: 24px;
    font-weight: 600;
  }
  .metricWide {
    display: grid;
    grid-template-columns: 200px minmax(0, 1fr);
    gap: 24px;
    align-items: center;
  }
  @media (max-width: 1200px) {
    .metricWide {
      display: block;
    }
  }
  @media (max-width: 640px) {
    padding: 16px;
  }
`;

export const UsageReport = ({ data, range, granularity, resourcesLoading, children }) => {
  const { totalCreditUnits, buckets } = data;
  const unpriced = totalCreditUnits == null ? [] : buckets.filter(bucket => bucket.totalCreditUnits == null);
  const missingDates = unpriced.filter(bucket => bucket.status === 'unavailable').map(bucket => bucket.date);
  const consumptionTitle = { day: _l('每日消耗'), week: _l('每周消耗'), month: _l('每月消耗') }[granularity];
  return (
    <>
      {!!missingDates.length && (
        <Alert showIcon type="info" title={_l('%0 没有可计入的用量。', missingDates.join('、'))} />
      )}
      <Flex vertical gap={48}>
        <Flex component="section" className="usagePanel" vertical gap={8}>
          {rangeDays(range) >= 30 && <h2 className="Font15 mp0">{consumptionTitle}</h2>}
          <span className="textSecondary">{unpriced.length ? _l('已结算日期合计') : _l('所选期间总消耗')}</span>
          <Flex align="baseline" gap={8}>
            <strong className="usageTotal">{totalCreditUnits == null ? '–' : formatCredits(totalCreditUnits)}</strong>
            {totalCreditUnits != null && <span>{_l('信用点')}</span>}
          </Flex>
          <UsageChart buckets={buckets} metric="credits" label={_l('总消耗')} unit={_l('信用点')} />
        </Flex>
        {resourcesLoading ? <LoadDiv /> : <ResourceBoard data={data} granularity={granularity} />}
        {children}
      </Flex>
    </>
  );
};

const Consumption = ({ description, children }) => {
  const [range, setRange] = useState(() => presetRange('7'));
  const [granularity, setGranularity] = useState('day');
  return (
    <ScrollView
      element="main"
      className="flex minWidth0 bgPrimary"
      options={{ overflow: { x: 'hidden' } }}
      aria-label={_l('用量与消费')}
    >
      <Content vertical gap={16}>
        <PageHeading title={_l('用量与消费')} description={description} extra={<BillingRules />} />
        <RangeFilter range={range} granularity={granularity} onRange={setRange} onGranularity={setGranularity} />
        {validRange(range) && children(range, granularity)}
      </Content>
    </ScrollView>
  );
};

export default Consumption;
