import _ from 'lodash';
import { formatChartData } from '../BarChart/transform';
import { getChartColors } from '../common';

export function getWordCloudChartOptions(props) {
  const { themeColor, projectId, customPageConfig = {}, reportData, isThumbnail } = props;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light', widgetBgColor } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const { map, displaySetup, yaxisList } = reportData;
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? {
          ...styleConfig,
          ...chartColor,
        }
      : styleConfig;
  const data = formatChartData(map, yaxisList);
  const { ydisplay } = displaySetup;
  const colors = getChartColors(style, themeColor, projectId);
  const baseConfig = {
    data,
    wordField: 'name',
    weightField: 'value',
    colorField: 'name',
    spiral: displaySetup.showChartType === 1 ? 'rectangular' : 'archimedean',
    wordStyle: {
      fontSize: [ydisplay.minValue || 20, ydisplay.maxValue || 60],
    },
    theme: {
      background: isDark || widgetBgColor === 'transparent' ? widgetBgColor : '#ffffffcc',
    },
    tooltip: {
      domStyles: isDark
        ? {
            'g2-tooltip': {
              color: '#ffffffcc',
              backgroundColor: widgetBgColor,
              boxShadow: `${widgetBgColor} 0px 0px 10px`,
            },
            'g2-tooltip-list-item': {
              color: '#ffffffcc',
            },
          }
        : undefined,
    },
    color: ({ datum }) => {
      if (datum) {
        const index = _.findIndex(data, {
          originalId: datum.originalId,
        });
        let color = colors[index % colors.length];
        return color;
      } else {
        return colors[0];
      }
    },
  };
  return baseConfig;
}
