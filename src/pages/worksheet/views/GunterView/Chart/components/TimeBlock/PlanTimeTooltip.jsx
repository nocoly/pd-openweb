import React from 'react';
import cx from 'classnames';
import { Flex } from 'ming-ui/antd-components';

export default function PlanTimeTooltip({ deviation }) {
  const { planRange, status, tone, process } = deviation;
  return (
    <Flex vertical gap={8} className="gunterPlanTooltip">
      <div>{_l('计划 %0', planRange)}</div>
      {(status || process) && (
        <Flex vertical>
          {status && <div className={cx('planStatus', tone)}>{status}</div>}
          {process && <div className="planStatus neutral">{process}</div>}
        </Flex>
      )}
    </Flex>
  );
}
