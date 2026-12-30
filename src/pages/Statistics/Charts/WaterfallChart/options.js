import { TinyColor } from '@ctrl/tinycolor';
import _ from 'lodash';
import {
  formatrChartAxisValue,
  formatrChartValue,
  formatYaxisList,
  getAuxiliaryLineConfig,
  getChartColors,
  getLegendType,
  getYAxisScale,
} from '../common';
import { getWaterfallLegendNames, getWaterfallStyle, getWaterfallTotalName, WATERFALL_TOTAL } from './config';
import { formatWaterfallData } from './transform';

const LABEL_FONT_SIZE = 12;
const LABEL_OFFSET = 8;

export function getWaterfallOptions(props) {
  const { reportData, customPageConfig = {}, themeColor, projectId, linkageMatch = {} } = props;
  const { displaySetup, xaxes, yaxisList, map, style: reportStyle = {} } = reportData;
  const { chartColor, chartColorIndex = 1 } = customPageConfig;
  const style =
    chartColor && chartColorIndex >= (reportStyle.chartColorIndex || 0)
      ? { ...reportStyle, ...chartColor }
      : reportStyle;
  const { showTotal } = getWaterfallStyle(style);
  const totalName = getWaterfallTotalName(style);
  const data = formatWaterfallData(map, yaxisList);
  const total = data.length ? data[data.length - 1].cumulative : 0;
  const points = new Map(data.map(point => [point.categoryId, point]));
  points.set(WATERFALL_TOTAL, { name: totalName, value: total, cumulative: total });
  const scaleData = [{ value: 0 }, ...data.flatMap(point => [{ value: point.start }, { value: point.cumulative }])];
  const metrics = formatYaxisList(
    scaleData.map(point => ({ value: Math.abs(point.value) })),
    yaxisList,
  );
  const names = getWaterfallLegendNames({ ...reportData, style });
  const theme = getComputedStyle(document.documentElement);
  const isDark = window.themeMode === 'dark' || (props.isThumbnail && customPageConfig.pageStyleType === 'dark');
  const textColor = theme.getPropertyValue(isDark ? '--color-text-inverse' : '--color-text-secondary').trim();
  const borderColor = theme.getPropertyValue('--color-border-primary').trim();
  const background = customPageConfig.widgetBgColor || theme.getPropertyValue('--color-background-primary').trim();
  const chartColors = getChartColors(style, themeColor, projectId);
  const colors = chartColors.length ? chartColors : [theme.getPropertyValue('--color-primary').trim()];
  const colorAt = index => colors[index % colors.length];
  const { xdisplay = {}, ydisplay = {} } = displaySetup;
  const isMobile = props.isMobile || props.layoutType === 'mobile';
  const pcShowNumber = displaySetup.showDimension || displaySetup.showNumber;
  const showNumber = isMobile ? (displaySetup.mobileShowNumber ?? pcShowNumber) : pcShowNumber;
  const formatValue = (value, hideEmpty = true) => formatrChartValue(value, false, metrics, undefined, hideEmpty);

  const formatTooltipValue = (value, hideEmpty = true) => {
    if (style.tooltipValueType || (hideEmpty && value === 0 && yaxisList[0]?.emptyShowType === 2)) {
      return formatValue(value, hideEmpty);
    }

    return value.toLocaleString('zh', { minimumFractionDigits: yaxisList[0]?.dot || 0 });
  };

  const getName = id => {
    const categoryName = points.get(id)?.name;
    const name = categoryName == null || categoryName === '' ? _l('空') : String(categoryName);
    return id !== WATERFALL_TOTAL && xaxes.particleSizeType === 6 && (xaxes.showFormat || '0') === '0'
      ? _l('%0时', name)
      : name;
  };

  return {
    data,
    // 柱顶文字的向上偏移不参与自动留白，较矮的收藏卡片需为文字高度和偏移预留空间。
    appendPadding: showNumber ? [LABEL_FONT_SIZE + LABEL_OFFSET, 0, 0, 0] : 0,
    xField: 'categoryId',
    yField: 'value',
    total: showTotal ? { label: WATERFALL_TOTAL, style: { fill: colorAt(2) } } : false,
    risingFill: colorAt(0),
    fallingFill: colorAt(1),
    color: datum => {
      const point = points.get(datum.categoryId);
      const color = colorAt(datum.categoryId === WATERFALL_TOTAL ? 2 : point?.value < 0 ? 1 : 0);
      return linkageMatch && Object.keys(linkageMatch).length && linkageMatch.value !== point?.originalId
        ? new TinyColor(color).setAlpha(0.3).toRgbString()
        : color;
    },
    columnWidthRatio: 0.55,
    leaderLine: { style: { stroke: borderColor, lineDash: [3, 3] } },
    meta: {
      categoryId: {
        values: [...data.map(point => point.categoryId), ...(showTotal && data.length ? [WATERFALL_TOTAL] : [])],
        formatter: getName,
      },
      value: { ...getYAxisScale(scaleData, 'value', { min: ydisplay.minValue, max: ydisplay.maxValue }), nice: false },
    },
    xAxis:
      xdisplay.showDial || xdisplay.showTitle
        ? {
            title:
              xdisplay.showTitle && xdisplay.title
                ? { text: xaxes.rename || xdisplay.title, style: { fill: textColor } }
                : null,
            label: xdisplay.showDial
              ? {
                  autoRotate: Boolean(displaySetup.fontStyle),
                  autoHide: true,
                  autoEllipsis: true,
                  style: { fill: textColor },
                }
              : null,
          }
        : false,
    yAxis:
      ydisplay.showDial || ydisplay.showTitle
        ? {
            title: ydisplay.showTitle && ydisplay.title ? { text: ydisplay.title, style: { fill: textColor } } : null,
            label: ydisplay.showDial
              ? {
                  // 自定义边界会产生不等距刻度，按实际重叠避让，避免均匀抽样隐藏其余标签。
                  autoHide: 'reserveBoth',
                  formatter: value => formatrChartAxisValue(Number(value), false, metrics),
                  style: { fill: textColor },
                }
              : null,
            grid: ydisplay.showDial
              ? { line: { style: { stroke: borderColor, lineDash: ydisplay.lineStyle === 1 ? [] : [4, 5] } } }
              : null,
          }
        : false,
    legend: displaySetup.showLegend
      ? {
          position: getLegendType(displaySetup.legendType).position,
          flipPage: true,
          itemName: { style: { fill: textColor } },
          items: names.slice(0, showTotal ? 3 : 2).map((name, index) => ({
            name,
            value: ['increase', 'decrease', 'total'][index],
            marker: { symbol: 'square', style: { fill: colorAt(index), r: 5 } },
          })),
        }
      : false,
    labelMode: 'difference',
    label: showNumber
      ? {
          position: 'top',
          offset: 0,
          offsetY: -LABEL_OFFSET,
          layout: displaySetup.hideOverlapText ? [{ type: 'hide-overlap' }] : [],
          content: datum => formatValue(points.get(datum.categoryId)?.value, datum.categoryId !== WATERFALL_TOTAL),
          style: { fill: textColor, textBaseline: 'bottom', fontSize: LABEL_FONT_SIZE },
        }
      : false,
    tooltip: {
      // Waterfall 直接透传 G2 回调，参数依次为 xField 和 yField 的值。
      formatter: (categoryId, value) => ({
        name: _.escape(yaxisList[0]?.rename || yaxisList[0]?.controlName || _l('数值')),
        value: _.escape(formatTooltipValue(value, categoryId !== WATERFALL_TOTAL)),
      }),
    },
    annotations: getAuxiliaryLineConfig(displaySetup.auxiliaryLines, data, { yaxisList: metrics, colors }),
    theme: { background: customPageConfig.widgetBgColor || background },
    animation: true,
  };
}
