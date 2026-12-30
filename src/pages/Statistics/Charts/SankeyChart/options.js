import _ from 'lodash';
import { formatrChartValue, formatYaxisList, getChartColors } from '../common';
import { getSankeyStyle } from './config';
import { formatSankeyData } from './transform';

export const getSankeyOptions = props => {
  const { reportData, customPageConfig = {}, themeColor, projectId, linkageMatch } = props;
  const { style = {}, displaySetup = {}, yaxisList = [] } = reportData;
  const { chartColor, chartColorIndex = 1 } = customPageConfig;
  const colorStyle =
    chartColor && chartColorIndex >= (style.chartColorIndex || 0) ? { ...style, ...chartColor } : style;
  const colors = getChartColors(colorStyle, themeColor, projectId);
  const data = formatSankeyData(reportData);
  const sankey = getSankeyStyle(style.sankey);
  const metricList = formatYaxisList(
    data.links.map(link => ({ value: link.value })),
    yaxisList,
  );
  const formatValue = value => formatrChartValue(value, false, metricList);
  const mobile = props.isMobile || props.layoutType === 'mobile';
  const showLabel = mobile
    ? (displaySetup.mobileShowNumber ?? displaySetup.showNumber ?? true)
    : (displaySetup.showNumber ?? true);
  const theme = getComputedStyle(document.documentElement);
  const isDark = window.themeMode === 'dark' || (customPageConfig.pageStyleType === 'dark' && props.isThumbnail);
  const textColor = theme.getPropertyValue(isDark ? '--color-text-inverse' : '--color-text-primary').trim();
  const colorById = new Map(
    data.nodes.map((node, index) => [
      node.id,
      colors[index % colors.length] || themeColor || theme.getPropertyValue('--color-primary').trim(),
    ]),
  );
  const selected = linkageMatch?.value;
  const opacity = datum => (!selected || selected === datum.selectionId ? 1 : 0.3);
  const interactive =
    (props.isViewOriginalData && displaySetup.showRowList) ||
    (props.isLinkageData && style.autoLinkageChartObjectIds?.length !== 0);
  return {
    dataType: 'node-link',
    data,
    nodeWidthRatio: sankey.nodeWidthRatio,
    nodePaddingRatio: sankey.nodePaddingRatio,
    nodeAlign: 'left',
    nodeDepth: node => node.level,
    nodeSort: (a, b) => a.order - b.order,
    rawFields: ['id', 'label', 'level', 'originalValue', 'layoutValue', 'sourceValue', 'targetValue', 'selectionId'],
    color: ({ name }) => colorById.get(name),
    appendPadding: [8, 8, 8, 8],
    nodeStyle: datum => ({
      fillOpacity: opacity(datum),
      lineWidth: 0,
      cursor: interactive ? 'pointer' : 'default',
    }),
    edgeStyle: datum => ({
      opacity: 0.3 * opacity(datum),
      lineWidth: 0,
      cursor: interactive ? 'pointer' : 'default',
    }),
    label: showLabel
      ? {
          fields: ['x', 'label', 'layoutValue'],
          callback: (x, label, value) => ({
            content: `${label}  ${formatValue(value)}`,
            offsetX: x[1] === 1 ? -6 : 6,
            style: { fill: textColor, textAlign: x[1] === 1 ? 'right' : 'left' },
          }),
        }
      : false,
    tooltip: {
      showTitle: false,
      showMarkers: false,
      showContent: true,
      formatter: datum => ({
        name: _.escape(datum.label),
        value: _.escape(formatValue(datum.isNode ? datum.layoutValue : datum.value)),
      }),
    },
    theme: isDark ? 'dark' : 'default',
  };
};
