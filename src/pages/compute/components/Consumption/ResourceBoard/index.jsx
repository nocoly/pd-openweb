import React, { memo } from 'react';
import { Icon } from 'ming-ui';
import { Button, Col, Flex, Popover, Row } from 'ming-ui/antd-components';
import { getUsageMetricGroups } from '../../../core/config';
import { getMetricResources, getResourceTotal, RESOURCE } from '../../../core/usageResources';
import UsageDates from '../../UsageDates';
import { formatResource } from '../format';
import UsageChart from '../UsageChart';

const ResourceBoard = ({ data, granularity }) => {
  const period = { day: _l('每日用量'), week: _l('每周用量'), month: _l('每月用量') }[granularity];
  return (
    <Flex component="section" vertical gap={16}>
      <Flex align="center" wrap gap={8}>
        <h2 className="Font15 mp0">{_l('资源用量')}</h2>
        <span className="textSecondary">
          {['incomplete', 'failed'].includes(data.resourceStatus)
            ? _l('仅显示已确认的用量')
            : _l('所选日期范围内的累计用量')}
        </span>
        <UsageDates dates={data.unconfirmedUsageDates} />
      </Flex>
      {getUsageMetricGroups().map(group => (
        <Flex vertical gap={8} key={group.id}>
          <strong className="Font13">{group.label}</strong>
          <Row gutter={[16, 16]}>
            {group.metrics.map(metric => {
              const snapshot = metric.id === RESOURCE.siteStorage;
              const sources = getMetricResources(data.resources, metric.id);
              const value = getResourceTotal(sources);
              const largeTraffic = metric.id === RESOURCE.outflow && value >= 1024;
              const partial =
                data.resourceStatus === 'failed' && sources.some(source => source.status === 'incomplete');
              const chartCaption = snapshot
                ? { day: _l('每日存储量'), week: _l('每周存储量'), month: _l('每月存储量') }[granularity]
                : period;
              return (
                <Col key={metric.id} xs={24} xl={24 / group.metrics.length}>
                  <article className={snapshot ? 'metricCard metricWide' : 'metricCard'}>
                    <Flex vertical gap={4}>
                      <Flex align="center" gap={4}>
                        <span>{metric.label}</span>
                        <Popover trigger="click" content={metric.note}>
                          <Button
                            type="text"
                            size="small"
                            aria-label={_l('%0说明', metric.label)}
                            icon={<Icon icon="info_outline" />}
                          />
                        </Popover>
                      </Flex>
                      <Flex gap={8} align="baseline">
                        <strong className="usageTotal">
                          {value == null ? '–' : formatResource(metric.id, largeTraffic ? value / 1024 : value)}
                        </strong>
                        {value != null && (
                          <span className="textSecondary">{largeTraffic ? _l('GB') : metric.unit}</span>
                        )}
                      </Flex>
                      {!partial && snapshot && <span className="textTertiary Font12">{_l('最新存储量')}</span>}
                      {!partial && metric.id === 'visits' && (
                        <span className="textTertiary Font12">{_l('期间合计')}</span>
                      )}
                      {partial && (
                        <span className="textTertiary Font12">
                          {value == null
                            ? _l('用量待确认')
                            : snapshot
                              ? _l('最近已确认的存储量')
                              : _l('已确认用量小计')}
                        </span>
                      )}
                    </Flex>
                    {!!sources[0]?.points?.length && (
                      <div className="resourceFigure">
                        <UsageChart
                          caption={chartCaption}
                          sources={sources}
                          metric={metric.id}
                          label={metric.label}
                          unit={metric.unit}
                        />
                      </div>
                    )}
                  </article>
                </Col>
              );
            })}
          </Row>
        </Flex>
      ))}
    </Flex>
  );
};

export default memo(ResourceBoard);
