import React, { useEffect, useRef } from 'react';
import { Flex, theme } from 'ming-ui/antd-components';
import { getResourceValue, RESOURCE } from '../../../core/usageResources';
import { formatCredits, formatResource } from '../format';

const visitSeries = {
  [RESOURCE.standardCalls]: { label: () => _l('普通访问'), color: '--color-primary' },
  [RESOURCE.secureCalls]: { label: () => _l('安全访问'), color: '--color-task' },
};

const UsageChart = ({ sources, buckets, metric, label, unit, caption }) => {
  const element = useRef(null);
  const { token } = theme.useToken();
  useEffect(() => {
    const root = element.current;
    const css = getComputedStyle(root);
    const color = name => css.getPropertyValue(name).trim();
    const visits = metric === 'visits';
    const credit = metric === 'credits';
    const keys = [...new Set(sources?.map(source => source.key))];
    const series = keys.map(key => sources.filter(source => source.key === key));
    const chartData = credit
      ? buckets.map(({ date, totalCreditUnits }) => {
          const text = formatCredits(totalCreditUnits ?? 0);
          return { date, value: Number(text), text, series: label };
        })
      : (sources[0]?.points || []).flatMap(({ date }, index) => {
          // 同一响应中的资源按同一组日期分桶，访问次数在任一分项缺失时保留缺口。
          const values = series.map(parts => getResourceValue(parts, index));
          const gap = values.includes(null);
          return keys.map((key, i) => ({
            date,
            value: gap ? null : values[i],
            series: visits ? visitSeries[key].label() : label,
          }));
        });
    const isLine = metric === RESOURCE.siteStorage;

    const axis = { label: { style: { fill: color('--color-text-secondary') } }, line: null, tickLine: null };
    const options = {
      data: chartData,
      xField: 'date',
      yField: 'value',
      autoFit: true,
      height: credit ? 300 : 180,
      padding: 'auto',
      appendPadding: [8, 8, 0, 0],
      animation: false,
      color: visits ? keys.map(key => color(visitSeries[key].color)) : color('--color-primary'),
      meta: { value: { alias: label, min: 0 }, date: { type: 'cat' } },
      xAxis: {
        ...axis,
        tickCount: credit ? 8 : 7,
        label: { ...axis.label, autoRotate: false, autoHide: true, formatter: value => value.slice(5) },
      },
      yAxis: {
        ...axis,
        tickCount: 4,
        title: credit ? { text: unit, style: { fill: color('--color-text-secondary') } } : null,
        grid: { line: { style: { stroke: color('--color-border-secondary') } } },
      },
      legend: credit ? { position: 'top-left', itemName: { style: { fill: color('--color-text-secondary') } } } : false,
      tooltip: {
        fields: credit ? ['value', 'text', 'series'] : undefined,
        shared: true,
        showCrosshairs: true,
        crosshairs: { line: { style: { stroke: color('--color-border-tertiary') } } },
        formatter: item => ({
          name: item.series || label,
          value: item.value == null ? '–' : _l('%0 %1', credit ? item.text : formatResource(metric, item.value), unit),
        }),
        domStyles: {
          'g2-tooltip': { backgroundColor: color('--color-background-primary'), color: color('--color-text-primary') },
        },
      },
      ...(visits || credit ? { seriesField: 'series', isStack: true } : {}),
      ...(credit && chartData.length <= 31
        ? {
            annotations: chartData.map(({ date, value, text }) => ({
              type: 'text',
              position: [date, value],
              content: text,
              offsetY: -10,
              style: { textAlign: 'center', fontSize: 11, fill: color('--color-text-secondary') },
            })),
          }
        : {}),
      ...(isLine
        ? { point: chartData.length === 1 ? { size: 3 } : undefined, connectNulls: false }
        : { maxColumnWidth: credit ? 36 : 28 }),
    };
    let disposed = false;
    let plot;
    import('@antv/g2plot').then(({ Line, Column }) => {
      if (disposed) return;
      const Plot = isLine ? Line : Column;
      plot = new Plot(root, options);
      plot.render();
      plot.chart.aria({ label });
    });
    return () => {
      disposed = true;
      plot?.destroy();
    };
  }, [sources, buckets, metric, label, unit, token]);
  return (
    <>
      {metric === 'visits' && (
        <Flex align="center" gap={20} className="visitLegend Font12 textSecondary">
          {Object.entries(visitSeries).map(([key, series]) => (
            <Flex key={key} align="center" gap={6}>
              <i aria-hidden style={{ backgroundColor: `var(${series.color})` }} />
              {series.label()}
            </Flex>
          ))}
        </Flex>
      )}
      {caption && <div className="chartCaption textTertiary Font12">{caption}</div>}
      <div
        role="img"
        aria-label={label}
        style={{ height: metric === 'credits' ? 300 : 180, minWidth: 0 }}
        ref={element}
      />
    </>
  );
};

export default UsageChart;
