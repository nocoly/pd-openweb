import { TinyColor } from '@ctrl/tinycolor';
import _ from 'lodash';
import { formatSummaryName, getIsAlienationColor } from 'statistics/common/reportDataUtils';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import {
  formatNumberValue,
  formatrChartValue,
  formatYaxisList,
  getAlienationColor,
  getChartColors,
  getLegendType,
} from '../common';
import { formatChartData, formatChartMap } from './transform';

function getPieInteractions(isAnnular) {
  if (browserIsMobile()) {
    return [
      {
        type: 'element-single-selected',
      },
      {
        type: 'pie-statistic-active',
        cfg: {
          start: [
            {
              trigger: 'element:click',
              action: 'pie-statistic:change',
            },
          ],
          end: [
            {
              trigger: 'element:click',
              isEnable: context => {
                const element = context.event.gEvent.target.get('element');
                return !element || !element.getStates().includes('selected');
              },
              action: 'pie-statistic:reset',
            },
          ],
        },
      },
    ];
  } else {
    if (isAnnular) {
      return [
        {
          type: 'pie-statistic-active',
        },
        {
          type: 'element-active',
        },
      ];
    } else {
      return [
        {
          type: 'element-active',
        },
      ];
    }
  }
}

export function getPieChartOptions(props, { width: clientWidth, height: clientHeight }) {
  const { themeColor, projectId, customPageConfig = {}, reportData, linkageMatch, isThumbnail, layoutType } = props;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light', widgetBgColor } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const { map, displaySetup, yaxisList, summary, xaxes, reportId } = reportData;
  const { percent } = displaySetup;
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? {
          ...styleConfig,
          ...chartColor,
        }
      : styleConfig;
  const isMobile = props.isMobile || layoutType === 'mobile';
  const data = xaxes.controlId ? formatChartData(_.get(map[0], 'value')) : formatChartMap(map, yaxisList);
  const { position } = getLegendType(displaySetup.legendType);
  const showNumber = isMobile ? (displaySetup.mobileShowNumber ?? displaySetup.showNumber) : displaySetup.showNumber;
  const isLabelVisible = displaySetup.showDimension || showNumber || percent.enable;
  const newYaxisList = formatYaxisList(data, yaxisList);
  const isAnnular = displaySetup.showChartType === 1;
  const colors = getChartColors(style, themeColor, projectId);
  const isNewChart = _.isUndefined(reportId) && _.isEmpty(style);
  const isAlienationColor = getIsAlienationColor(reportData);
  const isOptionsColor = isNewChart ? isAlienationColor : style ? style.colorType === 0 && isAlienationColor : false;
  const height = clientHeight / 2;

  const findName = value => {
    const item = _.find(data, {
      originalId: value,
    });
    return item ? item.name || _l('空') : value;
  };

  const titleSize = height / 150;
  const titleScale = titleSize > 1 ? 1 : titleSize;
  const contentSize = height / 180;
  const contentScale = contentSize > 1 ? 1 : contentSize;
  const baseConfig = {
    supportCSSTransform: true,
    data: data.length
      ? data
      : [
          {
            originalId: '',
            value: 0,
          },
        ],
    appendPadding: [10, 0, 10, 0],
    radius: 0.7,
    innerRadius: isAnnular ? 0.6 : 0,
    angleField: 'value',
    colorField: 'originalId',
    meta: {
      originalId: {
        type: 'cat',
        formatter: findName,
      },
    },
    theme: {
      background: isDark || widgetBgColor === 'transparent' ? widgetBgColor : '#ffffffcc',
    },
    color: data => {
      const index = _.findIndex(baseConfig.data, {
        originalId: data.originalId,
      });
      let color = colors[index % colors.length];

      if (!map.length) {
        return '#f0f0f0';
      }

      if (isOptionsColor) {
        color = getAlienationColor(xaxes, data);
      }

      if (!_.isEmpty(linkageMatch)) {
        if (linkageMatch.value === data.originalId) {
          return color;
        } else {
          return new TinyColor(color).setAlpha(0.3).toRgbString();
        }
      }

      return color;
    },
    legend:
      displaySetup.showLegend && data.length
        ? {
            position,
            flipPage: true,
            itemHeight: 20,
            radio: {
              style: {
                r: 6,
              },
            },
            itemName: {
              style: {
                fill: isDark ? '#ffffffb0' : undefined,
              },
            },
          }
        : false,
    tooltip:
      isAnnular || !data.length
        ? false
        : {
            shared: true,
            showCrosshairs: false,
            showMarkers: true,
            formatter: ({ value, originalId }) => {
              const name = findName(originalId);
              const { dot } = yaxisList[0] || {};
              const labelValue = formatrChartValue(value, false, newYaxisList, value ? undefined : originalId);
              return {
                name,
                value: _.isNumber(value)
                  ? style.tooltipValueType
                    ? labelValue
                    : value.toLocaleString('zh', {
                        minimumFractionDigits: dot,
                      })
                  : '--',
              };
            },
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
    statistic:
      displaySetup.showTotal || !data.length
        ? {
            title: {
              offsetY: titleScale > 0.65 ? -10 : titleScale * 5,
              style: {
                fontSize: 14,
                fontWeight: 300,
                transform: `translate(-50%, -100%) scale(${titleScale})`,
                color: isDark ? '#ffffffb0' : undefined,
              },
              formatter: datum => (datum ? datum.name || datum.originalId : formatSummaryName(summary)),
            },
            content: {
              style: {
                fontSize: 22,
                fontWeight: 500,
                transform: `translate(-50%, 0px) scale(${contentScale})`,
                width: `${_.min([clientWidth, clientHeight]) / 3}px`,
                color: isDark ? '#ffffffb0' : undefined,
              },
              formatter: datum => {
                const value = datum ? datum.originalValue : summary.sum;
                return formatrChartValue(value, false, newYaxisList, '', false);
              },
            },
          }
        : false,
    label:
      isLabelVisible && data.length
        ? {
            type: 'outer',
            formatter: item => {
              const dimensionText = displaySetup.showDimension ? `${findName(item.originalId)}` : '';
              const numberText = showNumber
                ? `${displaySetup.showDimension ? ` ` : ''}${formatrChartValue(item.originalValue, false, newYaxisList, null, false)}`
                : '';
              const percentText = percent.enable ? `(${formatNumberValue(item.percent * 100, percent)}%)` : '';
              return `${dimensionText} ${numberText} ${percentText}`;
            },
            style: {
              fill: isDark ? '#ffffffb0' : undefined,
            },
          }
        : false,
    interactions: data.length && getPieInteractions(isAnnular),
  };
  return baseConfig;
}
