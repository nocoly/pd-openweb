import _ from 'lodash';
import { formatNumberValue, formatrChartValue, formatYaxisList, getChartColors } from '../common';
import { formatTreemapData } from './transform';

const TREEMAP_LABEL_LAYOUT = 'hap-treemap-name-ellipsis';

const fitTreemapNames = (items, labels, shapes) => {
  labels.forEach((label, index) => {
    const textShape = label.find(shape => shape.get('type') === 'text');
    const name = label.get('data')?.name;
    if (!textShape || !name || !shapes[index]) return;

    const maxWidth = Math.max(0, shapes[index].getBBox().width - 8);
    if (textShape.getBBox().width <= maxWidth) return;

    const fullText = textShape.attr('text');
    const suffix = fullText.slice(name.length);
    const characters = Array.from(name);
    const setNameLength = length => textShape.attr('text', `${characters.slice(0, length).join('')}…${suffix}`);
    // 只缩短名称，数值和百分比保持完整；极小分区仍由 limit-in-shape 隐藏。
    let start = 0;
    let end = characters.length;

    while (start < end) {
      const middle = Math.ceil((start + end) / 2);
      setNameLength(middle);
      if (textShape.getBBox().width <= maxWidth) {
        start = middle;
      } else {
        end = middle - 1;
      }
    }

    setNameLength(start);
  });
};

export const registerTreemapLabelLayout = ({ G2 }) => {
  G2.registerGeometryLabelLayout(TREEMAP_LABEL_LAYOUT, fitTreemapNames);
};

export const getTreemapOptions = props => {
  const { reportData, customPageConfig = {}, themeColor, projectId, linkageMatch } = props;
  const { displaySetup = {}, yaxisList = [], xaxes = {}, style = {} } = reportData;
  const { chartColor, chartColorIndex = 1, widgetBgColor, pageStyleType } = customPageConfig;
  const colorStyle =
    chartColor && chartColorIndex >= (style.chartColorIndex || 0) ? { ...style, ...chartColor } : style;
  const rows = formatTreemapData(reportData);
  const rowMap = new Map(rows.map(row => [row.nodeId, row]));
  const metricList = formatYaxisList(rows, yaxisList);
  const percent = { dot: 2, dotFormat: '1', roundType: 2, enable: true, ...displaySetup.percent };
  const isMobile = props.isMobile || props.layoutType === 'mobile';
  const showNumber = isMobile ? (displaySetup.mobileShowNumber ?? displaySetup.showNumber) : displaySetup.showNumber;
  const formatValue = value => formatrChartValue(value, false, metricList, null, false);
  const formatPercent = value => `${formatNumberValue(value * 100, percent)}%`;
  const theme = getComputedStyle(document.documentElement);
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && props.isThumbnail);
  const textColor = theme.getPropertyValue(isDark ? '--color-text-inverse' : '--color-text-primary').trim();
  const palette = getChartColors(colorStyle, themeColor, projectId);
  const colors = palette.length ? palette : [themeColor || theme.getPropertyValue('--color-primary').trim()];
  const viewOriginalData = props.isViewOriginalData && displaySetup.showRowList;
  const interactive = viewOriginalData || (props.isLinkageData && style.autoLinkageChartObjectIds?.length !== 0);

  return {
    data: { name: 'root', children: rows },
    colorField: 'nodeId',
    rawFields: ['nodeId', 'name', 'originalId', 'originalValue', 'percent', 'isOther'],
    // 布局也遵循接口排序，避免绘图库默认按面积重新排序。
    hierarchyConfig: { sort: (a, b) => a.data.order - b.data.order },
    appendPadding: 2,
    meta: {
      nodeId: { type: 'cat', values: rows.map(row => row.nodeId), formatter: id => rowMap.get(id)?.name || '' },
    },
    color: ({ nodeId }) => {
      const row = rowMap.get(nodeId);
      const optionColor =
        colorStyle.colorType === 0 &&
        !row?.isOther &&
        xaxes.options?.find(option => String(option.key) === String(row?.originalId))?.color;
      return optionColor || colors[(row?.order || 0) % colors.length];
    },
    rectStyle: row => ({
      stroke: theme.getPropertyValue('--color-background-card').trim(),
      lineWidth: 1,
      fillOpacity:
        linkageMatch?.value !== undefined && (row.isOther || String(linkageMatch.value) !== String(row.originalId))
          ? 0.3
          : 1,
      cursor: xaxes.cid && (row.isOther ? viewOriginalData : interactive) ? 'pointer' : 'default',
    }),
    legend: false,
    label:
      showNumber || percent.enable
        ? {
            fields: ['name', 'originalValue', 'percent'],
            formatter: row =>
              [row.name, showNumber && formatValue(row.originalValue), percent.enable && formatPercent(row.percent)]
                .filter(value => value !== false && value != null && value !== '')
                .join('\n'),
            layout: [{ type: TREEMAP_LABEL_LAYOUT }, { type: 'limit-in-shape' }, { type: 'hide-overlap' }],
            style: { fill: theme.getPropertyValue('--color-text-inverse').trim(), textAlign: 'center' },
          }
        : false,
    tooltip: {
      showTitle: false,
      showMarkers: false,
      fields: ['name', 'originalValue', 'percent'],
      formatter: row => ({
        name: _.escape(row.name),
        value: _.escape(
          `${style.tooltipValueType ? formatValue(row.originalValue) : row.originalValue.toLocaleString()} (${formatPercent(row.percent)})`,
        ),
      }),
      domStyles: isDark
        ? {
            'g2-tooltip': {
              color: textColor,
              backgroundColor: widgetBgColor || theme.getPropertyValue('--color-background-card').trim(),
            },
          }
        : undefined,
    },
    interactions: [{ type: 'element-active' }],
    theme: { background: widgetBgColor || theme.getPropertyValue('--color-background-card').trim() },
  };
};
