import React from 'react';
import _ from 'lodash';
import { Flex, Tooltip } from 'ming-ui/antd-components';
import { formatSummaryName } from 'statistics/common/reportDataUtils';
import { formatrChartValue } from './common';

function SummaryItem({ summary, metricList, hideEmptyValue, large }) {
  const count = formatrChartValue(summary.sum, false, metricList, undefined, hideEmptyValue);
  const originalCount = summary.sum?.toLocaleString();
  return (
    <Flex align="baseline" gap={4}>
      <span>{formatSummaryName(summary)}:</span>
      <Tooltip title={originalCount == count ? null : originalCount}>
        <span className={large ? 'count Font22' : 'count'}>{large ? count || 0 : count}</span>
      </Tooltip>
    </Flex>
  );
}

export default function ChartSummary({ summary, metricList, multiple = false, hideEmptyValue = true }) {
  const itemProps = { metricList, hideEmptyValue, large: multiple };
  return (
    <Flex wrap gap="0 10px" className="summaryWrap">
      {multiple && 'all' in summary ? (
        <>
          {summary.all && <SummaryItem {...itemProps} summary={summary} />}
          {(summary.controlList || []).map(item => (
            <SummaryItem
              {...itemProps}
              key={item.controlId}
              summary={{
                ...item,
                name: item.name || _.find(metricList, { controlId: item.controlId })?.controlName,
              }}
            />
          ))}
        </>
      ) : (
        <SummaryItem {...itemProps} summary={summary} />
      )}
    </Flex>
  );
}
