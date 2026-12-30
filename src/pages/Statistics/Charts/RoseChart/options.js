import { TinyColor } from '@ctrl/tinycolor';
import { formatterTooltipTitle } from '../../common/timeUtils';
import { formatrChartAxisValue, formatrChartValue, formatYaxisList, getChartColors, getLegendType } from '../common';
import { getGroupSortDirection, getGroupTooltip } from '../groupSort';
import { getSeriesScale } from '../seriesOrder';
import { getRoseConfig } from './config';
import { formatChartData, getRoseScale } from './transform';

export const getRoseOptions = (props, shape) => {
  const { reportData, customPageConfig = {}, themeColor, projectId, linkageMatch } = props;
  const { map = [], xaxes = {}, split = {}, displaySetup = {}, yaxisList = [] } = reportData;
  const groupSortDirection = getGroupSortDirection(reportData);
  const style = reportData.style || {};
  const { chartColor, chartColorIndex = 1, pageStyleType, widgetBgColor } = customPageConfig;
  const colorStyle =
    chartColor && chartColorIndex >= (style.chartColorIndex || 0) ? { ...style, ...chartColor } : style;
  const rose = getRoseConfig(style.rose);
  const data = formatChartData(reportData);
  const hasSplit = Boolean(split.controlId);
  const isStack = hasSplit && displaySetup.isPile === true;
  const scale = getRoseScale(data, rose, isStack);
  const showZeroPlaceholder = xaxes.emptyType === 1 || yaxisList[0]?.emptyShowType === 1;
  const emptyDimensions = new Set(yaxisList[0]?.emptyShowType === 0 ? [] : data.map(row => row.originalId));
  data.forEach(row => {
    if (row.originalValue != null && (!showZeroPlaceholder || row.originalValue !== 0)) {
      emptyDimensions.delete(row.originalId);
    }
  });
  const placeholderDimensions = new Set();
  // 空维度以浅灰扇区承载名称，仅替换绘图半径，量程及展示值仍使用原始数据。
  const plotData = data.map(row => {
    if (!emptyDimensions.has(row.originalId) || (isStack && placeholderDimensions.has(row.originalId))) {
      return row;
    }

    placeholderDimensions.add(row.originalId);
    return { ...row, value: scale.max };
  });
  const metricList = formatYaxisList(
    data.map(row => ({ value: row.originalValue })),
    yaxisList,
  );
  const chartColors = getChartColors(colorStyle, themeColor, projectId);
  const isMobile = props.isMobile || props.layoutType === 'mobile';
  const showLabels = isMobile
    ? (displaySetup.mobileShowNumber ?? (displaySetup.showNumber || displaySetup.showDimension))
    : displaySetup.showNumber || displaySetup.showDimension;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && props.isThumbnail);
  const themeStyle = getComputedStyle(document.documentElement);
  const textColor =
    themeStyle.getPropertyValue(isDark ? '--color-text-inverse' : '--color-text-primary').trim() ||
    themeStyle.getPropertyValue('--color-text-primary').trim();
  const borderColor = themeStyle.getPropertyValue('--color-border-secondary').trim();
  const emptyColor = themeStyle.getPropertyValue('--color-background-disabled').trim();
  const colors = chartColors.length
    ? chartColors
    : [themeColor || themeStyle.getPropertyValue('--color-primary').trim()];
  const seriesScale = hasSplit
    ? getSeriesScale(map, data, { seriesField: 'seriesId' })
    : { type: 'cat', values: [...new Set(data.map(row => row.seriesId))] };
  const formatValue = value =>
    formatrChartValue(value, false, metricList, undefined, !(showZeroPlaceholder && value === 0));
  const findRow = value => data.find(row => row.seriesId === value);
  const getLinkedColor = (color, originalId) =>
    linkageMatch && linkageMatch.value !== undefined && String(linkageMatch.value) !== originalId
      ? new TinyColor(color).setAlpha(0.3).toRgbString()
      : color;

  return {
    data: plotData,
    shape,
    radius: rose.radius,
    innerRadius: rose.innerRadius,
    xField: 'originalId',
    yField: 'value',
    seriesField: 'seriesId',
    isGroup: hasSplit && !isStack,
    groupSortDirection,
    isStack,
    animation: { appear: { animation: 'wave-in', duration: 700 } },
    appendPadding: [20, 12, 20, 12],
    meta: {
      originalId: { type: 'cat', formatter: id => data.find(row => row.originalId === id)?.name || _l('空') },
      seriesId: { ...seriesScale, formatter: id => findRow(id)?.groupName || _l('空') },
      value: scale,
    },
    xAxis: false,
    yAxis: {
      min: scale.min,
      max: scale.max,
      nice: false,
      line: null,
      tickLine: null,
      top: true,
      label: rose.axisLabelVisible
        ? {
            formatter: value => formatrChartAxisValue(Number(value), false, metricList),
            style: { fill: textColor },
          }
        : null,
      grid: rose.axisGridVisible ? { line: { type: 'circle', style: { stroke: borderColor } } } : null,
    },
    sectorStyle: ({ originalId }) => ({
      stroke: themeStyle.getPropertyValue('--color-background-card').trim(),
      lineWidth: 1,
      ...(emptyDimensions.has(originalId) && { fill: getLinkedColor(emptyColor, originalId) }),
    }),
    color: ({ seriesId, originalId }) => {
      const row = findRow(seriesId);
      const options = hasSplit ? split.options : xaxes.options;
      const optionId = hasSplit ? row?.groupKey : originalId;
      const optionColor =
        colorStyle.colorType === 0 && options?.find(option => String(option.key) === String(optionId))?.color;
      const color =
        !hasSplit && row && emptyDimensions.has(row.originalId)
          ? emptyColor
          : optionColor || colors[Math.max(0, (seriesScale.values || []).indexOf(seriesId)) % colors.length];
      return getLinkedColor(color, originalId ?? (!hasSplit ? row?.originalId : undefined));
    },
    legend: displaySetup.showLegend
      ? {
          position: getLegendType(displaySetup.legendType).position,
          flipPage: true,
          itemName: { style: { fill: textColor } },
        }
      : false,
    tooltip: getGroupTooltip(
      {
        shared: true,
        showMarkers: false,
        fields: ['originalId', 'seriesId', 'originalValue'],
        title: formatterTooltipTitle(xaxes),
        formatter: row => ({
          name: hasSplit
            ? findRow(row.seriesId)?.groupName || _l('空')
            : yaxisList[0]?.rename || yaxisList[0]?.controlName,
          value: Number.isFinite(row.originalValue)
            ? style.tooltipValueType
              ? formatValue(row.originalValue)
              : row.originalValue.toLocaleString()
            : '--',
        }),
      },
      { direction: groupSortDirection, getSeriesKey: row => row.seriesId, valueField: 'originalValue' },
    ),
    label: showLabels
      ? {
          labelEmit: placeholderDimensions.size > 0,
          content: row =>
            [
              displaySetup.showDimension && row.name,
              (displaySetup.showNumber || (isMobile && displaySetup.mobileShowNumber)) &&
                formatValue(row.originalValue),
            ]
              .filter(value => value !== false && value != null && value !== '')
              .join(' '),
          layout: [{ type: 'hide-overlap' }, { type: 'limit-in-plot' }],
          style: { fill: textColor },
        }
      : false,
    theme: { background: widgetBgColor || themeStyle.getPropertyValue('--color-background-card').trim() },
  };
};
