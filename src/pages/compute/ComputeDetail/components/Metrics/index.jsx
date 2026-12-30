import React, { useCallback, useEffect, useRef, useState } from 'react';
import moment from 'moment';
import { LoadDiv } from 'ming-ui';
import { Col, Flex, Row, Select, theme } from 'ming-ui/antd-components';
import adminApi from '../../../api/admin';
import useDetailRequest from '../../core/useDetailRequest';
import { DetailCard } from '../DetailPage';

const Curve = ({ points, title, color, unit, range, from, to }) => {
  const container = useRef(null);
  const { token } = theme.useToken();
  useEffect(() => {
    const root = container.current;
    const styles = getComputedStyle(root);
    const text = styles.getPropertyValue('--color-text-secondary').trim();
    let disposed = false;
    let plot;
    import('@antv/g2plot').then(({ Line }) => {
      if (disposed) return;
      const start = Date.parse(from);
      const end = range === 'today' ? start + 86400000 : Date.parse(to);
      const daily = range === '7d' || range === '30d';
      plot = new Line(root, {
        data: points.map(({ time, value }) => ({ time: time * 1000, value })),
        xField: 'time',
        yField: 'value',
        height: 170,
        animation: false,
        color: styles.color,
        padding: [12, 12, 24, 24],
        meta: {
          time: {
            type: 'time',
            min: Number.isFinite(start) ? start : undefined,
            max: Number.isFinite(end) ? end : undefined,
            nice: false,
            formatter: time =>
              range === 'today' && Number(time) === end
                ? '24:00'
                : moment(Number(time))
                    .utcOffset(480)
                    .format(daily ? 'MM-DD' : 'HH:mm'),
          },
          value: { alias: title, min: 0 },
        },
        connectNulls: false,
        xAxis: {
          tickCount: 5,
          label: {
            style: { fill: text },
            autoRotate: false,
          },
        },
        yAxis: {
          tickCount: 3,
          label: { style: { fill: text } },
          grid: { line: { style: { stroke: styles.getPropertyValue('--color-border-secondary').trim() } } },
        },
        point: points.length === 1 ? { size: 3 } : undefined,
        tooltip: {
          showCrosshairs: true,
          title: (_, point) => moment(point.time).utcOffset(480).format('MM-DD HH:mm:ss'),
          formatter: point => ({ name: title, value: _l('%0 %1', point.value ?? '—', unit) }),
        },
      });
      plot.render();
    });
    return () => {
      disposed = true;
      plot?.destroy();
    };
  }, [points, title, color, unit, range, from, to, token]);
  return <div ref={container} role="img" aria-label={title} style={{ height: 170, color }} />;
};

const Metrics = ({ app }) => {
  const [range, setRange] = useState('1h');
  const { token } = theme.useToken();
  const waiting =
    app?.ownEnv &&
    !app.url &&
    (app.managed?.stages
      ? !app.managed.stages.production?.releaseId
      : !app.lastDeploy && (app.envStatus === 'creating' || ['new', 'deploying'].includes(app.status)));
  const load = useCallback(
    (org, options) => adminApi.getAppMetrics({ org, app: app.name, range }, options),
    [app.name, range],
  );
  const metrics = useDetailRequest(waiting ? null : load, { poll: 30000 });
  const curves = metrics.data?.curves;
  const qps = curves?.qps;
  // 只有单秒采样的计数或分桶峰值能作为 QPS 展示。
  const validQps =
    qps?.samplePeriod === 1 &&
    (qps.aggregation === 'count'
      ? qps.period === 1
      : qps.aggregation === 'max' && [300, 3600, 86400].includes(qps.period)) &&
    qps.points?.every(point => Number.isSafeInteger(point.time) && Number.isFinite(point.value) && point.value >= 0);
  const error = metrics.error;
  const charts = [
    { field: 'visits', title: _l('网站应用访问次数'), color: token.cyan },
    { field: 'backendCalls', title: _l('后端服务调用次数'), color: token.purple },
    { field: 'functionErrors', title: _l('后端服务错误'), color: token.colorError },
    {
      field: 'qps',
      title: qps?.aggregation === 'max' ? _l('QPS（单秒峰值）') : _l('QPS'),
      color: token.colorPrimary,
      unit: _l('次/秒'),
    },
  ];
  return (
    <Flex vertical gap={16}>
      <Flex justify="space-between" align="center" wrap gap={12}>
        <strong className="Font16">{_l('运行指标')}</strong>
        <Flex align="center" gap={12}>
          <span className="Font12 textSecondary">{_l('时间范围')}</span>
          <Select
            aria-label={_l('监控时间范围')}
            style={{ width: 140 }}
            value={range}
            onChange={setRange}
            options={[
              { value: '1h', label: _l('最近 %0 小时', 1) },
              { value: 'today', label: _l('今天') },
              { value: '7d', label: _l('最近 %0 天', 7) },
              { value: '30d', label: _l('最近 %0 天', 30) },
            ]}
          />
        </Flex>
      </Flex>
      <Row gutter={[16, 16]}>
        {charts.map(({ field, title, color, unit }) => {
          const curve = curves?.[field];
          const message =
            error?.code === 'no_env'
              ? _l('环境尚未就绪')
              : error?.message || curve?.error || (field === 'qps' && curve && !validQps ? _l('访问速率暂不可用') : '');
          return (
            <Col xs={24} md={12} key={field}>
              <DetailCard vertical gap={12}>
                <Flex align="center" gap={7}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: color }} />
                  <strong title={field === 'qps' ? _l('每秒网站访问次数，较长时间范围展示单秒峰值。') : undefined}>
                    {title}
                  </strong>
                </Flex>
                {!message && curve?.points?.some(point => point.value != null) ? (
                  <Curve
                    points={curve.points}
                    from={metrics.data.from}
                    to={metrics.data.to}
                    title={title}
                    color={color}
                    unit={unit || _l('次')}
                    range={range}
                  />
                ) : (
                  <Flex align="center" justify="center" style={{ height: 170 }}>
                    {metrics.loading ? (
                      <LoadDiv />
                    ) : (
                      <span className="textSecondary">{message || _l('暂无监控数据')}</span>
                    )}
                  </Flex>
                )}
              </DetailCard>
            </Col>
          );
        })}
      </Row>
    </Flex>
  );
};

export default Metrics;
