import _ from 'lodash';
import { formatterTooltipTitle } from 'statistics/common/timeUtils';
import {
  formatControlInfo,
  formatrChartAxisValue,
  formatrChartValue,
  formatYaxisList,
  getAuxiliaryLineConfig,
  getChartColors,
  getEmptyChartData,
  getLegendType,
} from '../common';
import { getSeriesScale } from '../seriesOrder';
import { formatChartData } from './transform';

export function getRadarChartOptions(props) {
  const { themeColor, projectId, customPageConfig = {}, reportData, isThumbnail, layoutType } = props;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light', widgetBgColor } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const { map, displaySetup, yaxisList, split, xaxes } = reportData;
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? {
          ...styleConfig,
          ...chartColor,
        }
      : styleConfig;
  const isMobile = props.isMobile || layoutType === 'mobile';
  const showNumber = isMobile ? (displaySetup.mobileShowNumber ?? displaySetup.showNumber) : displaySetup.showNumber;
  const { position } = getLegendType(displaySetup.legendType);
  const { ydisplay, auxiliaryLines } = displaySetup;
  const data = formatChartData(map, yaxisList, split.controlId, xaxes.controlId, ydisplay.minValue, ydisplay.maxValue);
  const newYaxisList = formatYaxisList(data, yaxisList);
  const colors = getChartColors(style, themeColor, projectId);
  const auxiliaryLineConfig = getAuxiliaryLineConfig(auxiliaryLines, data, {
    yaxisList,
    colors,
  });
  const baseConfig = {
    supportCSSTransform: true,
    data: data.length ? data : getEmptyChartData(reportData),
    appendPadding: [5, 0, 5, 0],
    xField: 'originalId',
    yField: 'value',
    seriesField: 'groupName',
    meta: {
      originalId: {
        type: 'cat',
        formatter: value => {
          const item = _.find(data, {
            originalId: value,
          });
          return item ? item.name || _l('空') : value;
        },
      },
      groupName: {
        ...getSeriesScale(map, data),
        formatter: value => formatControlInfo(value).name,
      },
      value: {
        min: 0,
      },
    },
    xAxis: {
      line: null,
      tickLine: null,
      grid: {
        line: {
          style: {
            lineDash: null,
          },
        },
      },
      label: {
        offset: 23,
        autoHide: false,
        autoEllipsis: true,
        style: {
          fill: isDark ? '#ffffffb0' : undefined,
        },
      },
      verticalLimitLength: 120,
    },
    yAxis: {
      line: null,
      tickLine: null,
      grid: {
        line: {
          type: 'line',
          style: {
            lineDash: null,
            stroke: isDark ? '#ffffff6b' : undefined,
          },
        },
        alternateColor: isDark ? undefined : 'rgba(250, 250, 250, 0.7)',
      },
      label: {
        formatter: value => {
          return formatrChartAxisValue(Number(value), false, newYaxisList);
        },
        style: {
          fill: isDark ? '#ffffffb0' : undefined,
        },
      },
      minLimit: ydisplay.minValue || null,
      maxLimit: ydisplay.maxValue || (data.length ? null : 5),
    },
    limitInPlot: true,
    area: {},
    theme: {
      background: isDark || widgetBgColor === 'transparent' ? widgetBgColor : '#ffffffcc',
    },
    color: colors,
    tooltip: {
      shared: true,
      showCrosshairs: false,
      showMarkers: true,
      title: formatterTooltipTitle(xaxes),
      formatter: ({ originalId, groupName }) => {
        const { name, id } = formatControlInfo(groupName);
        const { dot } =
          _.find(yaxisList, {
            controlId: id,
          }) || {};
        const { originalValue } =
          _.find(data, {
            originalId,
            groupName,
          }) || {};
        const labelValue = formatrChartValue(originalValue, false, newYaxisList, originalValue ? undefined : id);
        return {
          name,
          value: _.isNumber(originalValue)
            ? style.tooltipValueType
              ? labelValue
              : originalValue.toLocaleString('zh', {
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
    legend:
      displaySetup.showLegend && (yaxisList.length > 1 || split.controlId)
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
    point: showNumber
      ? {
          shape: 'circle',
          size: 3,
        }
      : false,
    label: showNumber
      ? {
          content: ({ originalValue, controlId }) => {
            const id = split.controlId ? newYaxisList[0].controlId : controlId;
            return formatrChartValue(originalValue, false, newYaxisList, originalValue ? undefined : id);
          },
          style: {
            fill: isDark ? '#ffffffb0' : undefined,
          },
        }
      : false,
    annotations: _.flatten(
      auxiliaryLineConfig.map(item => {
        const { start, text } = item;
        const textConfig = {
          type: 'text',
          offsetX: 5,
          position: [0, start[1]],
          content: text ? text.content : '',
          style: text ? text.style : undefined,
        };
        return [textConfig];
      }),
    ),
  };
  return baseConfig;
}
