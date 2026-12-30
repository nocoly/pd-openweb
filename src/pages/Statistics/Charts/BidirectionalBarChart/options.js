import { TinyColor } from '@ctrl/tinycolor';
import _ from 'lodash';
import { formatterTooltipTitle } from 'statistics/common/timeUtils';
import { formatChartData as formatBarChartData } from '../BarChart/transform';
import {
  formatNumberValue,
  formatrChartAxisValue,
  formatrChartValue,
  getChartColors,
  getEmptyChartData,
  getLegendType,
} from '../common';

const mergeChartData = (data, contrastData) => {
  const result = [];
  data.forEach(item => {
    const target =
      _.find(contrastData, {
        originalId: item.originalId,
      }) || {};
    result.push({
      originalId: item.originalId,
      name: item.name,
      [item.controlId]: item.value,
      [target.controlId]: target.value,
    });
  });
  return result;
};

export function getBidirectionalBarChartOptions(props) {
  const { themeColor, projectId, customPageConfig = {}, reportData, linkageMatch, isThumbnail, layoutType } = props;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light', widgetBgColor } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const { map, contrastMap, displaySetup, yaxisList, summary, rightY, xaxes, split, sorts } = reportData;
  const { xdisplay, ydisplay, legendType, showLegend, showChartType, percent, mobileShowNumber } = displaySetup;
  const showNumber = displaySetup.showDimension || displaySetup.showNumber;
  const isMobile = props.isMobile || layoutType === 'mobile';
  const labelShowNumber = isMobile ? (mobileShowNumber ?? showNumber) : showNumber;
  const showPercent = percent.enable;
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? {
          ...styleConfig,
          ...chartColor,
        }
      : styleConfig;
  const rightYDisplay = rightY.display.ydisplay;
  const splitId = split.controlId;
  const xaxesId = xaxes.controlId;
  const rightSplitId = _.get(rightY, 'split.controlId');
  const { position } = getLegendType(legendType);
  const isVertical = showChartType === 1;
  const sortsKey = sorts.map(n => _.findKey(n));
  const rightSorts = rightY.yaxisList.filter(item => sortsKey.includes(item.controlId));
  const data = formatBarChartData(map, yaxisList, splitId, xaxesId);
  const contrastData = formatBarChartData(contrastMap, rightY.yaxisList, rightSplitId, xaxesId);
  const mergeData = rightSorts.length ? mergeChartData(contrastData, data) : mergeChartData(data, contrastData);
  const control = yaxisList[0] || {};
  const contrastControl = rightY.yaxisList[0] || {};
  const colors = getChartColors(style, themeColor, projectId);
  const lineConfig = {
    style: {
      stroke: isDark ? '#ffffff6b' : undefined,
      lineDash: ydisplay.lineStyle === 1 ? [] : [4, 5],
    },
  };
  const base = {
    supportCSSTransform: true,
    data: mergeData.length ? mergeData : getEmptyChartData(reportData),
    appendPadding: isVertical ? 10 : [10, 20, 10, 40],
    layout: isVertical ? 'vertical' : null,
    xField: 'originalId',
    yField: [control.controlId, contrastControl.controlId],
    meta: {
      [control.controlId]: {
        alias: control.rename || control.controlName,
      },
      [contrastControl.controlId]: {
        alias: contrastControl.rename || contrastControl.controlName,
      },
      originalId: {
        type: 'cat',
        formatter: value => {
          const item = _.find(mergeData, {
            originalId: value,
          });
          return item ? item.name || _l('空') : value;
        },
      },
    },
    interactions: [
      {
        type: 'active-region',
      },
    ],
    label: labelShowNumber
      ? {
          position: isVertical ? 'top' : 'right',
          layout: [
            displaySetup.hideOverlapText
              ? {
                  type: 'hide-overlap',
                }
              : null,
            // { type: 'adjust-color' }
          ],
          offset: 0,
          content: data => {
            if (data['series-field-key'] === control.controlId) {
              const value = data[control.controlId] || 0;
              const labelValue = formatrChartValue(value, false, yaxisList);

              if (showPercent && summary.showTotal && summary.sum) {
                const percentValue = formatNumberValue((value / summary.sum) * 100, percent);
                return `${labelValue} (${percentValue}%)`;
              }

              return labelValue;
            }

            if (data['series-field-key'] === contrastControl.controlId) {
              const value = data[contrastControl.controlId] || 0;
              const labelValue = formatrChartValue(value, false, rightY.yaxisList);

              if (showPercent && _.get(rightY, 'summary.showTotal') && _.get(rightY, 'summary.sum')) {
                const percentValue = formatNumberValue((value / _.get(rightY, 'summary.sum')) * 100, percent);
                return `${labelValue} (${percentValue}%)`;
              }

              return labelValue;
            }
          },
          style: {
            fill: isDark ? '#ffffffb0' : undefined,
          },
        }
      : null,
    xAxis: {
      position: 'bottom',
      label: xdisplay.showDial
        ? {
            autoRotate: displaySetup.fontStyle ? true : false,
            autoHide: true,
            autoEllipsis: true,
            style: {
              fill: isDark ? '#ffffffb0' : undefined,
            },
          }
        : null,
    },
    yAxis: {
      [control.controlId]: {
        nice: true,
        minLimit: _.isNumber(ydisplay.minValue) ? ydisplay.minValue : null,
        maxLimit: _.isNumber(ydisplay.maxValue) ? ydisplay.maxValue : null,
        // title: ydisplay.showTitle && ydisplay.title ? { text: ydisplay.title } : null,
        label: ydisplay.showDial
          ? {
              formatter: value => {
                return value ? formatrChartAxisValue(Number(value), false, yaxisList) : null;
              },
              style: {
                fill: isDark ? '#ffffffb0' : undefined,
              },
            }
          : null,
        grid: {
          line: ydisplay.showDial ? lineConfig : null,
        },
      },
      [contrastControl.controlId]: {
        nice: true,
        minLimit: _.isNumber(rightYDisplay.minValue) ? rightYDisplay.minValue : null,
        maxLimit: _.isNumber(rightYDisplay.maxValue) ? rightYDisplay.maxValue : null,
        // title: rightYDisplay.showTitle && rightYDisplay.title ? { text: rightYDisplay.title } : null,
        label: ydisplay.showDial
          ? {
              formatter: value => {
                return value ? formatrChartAxisValue(Number(value), false, rightY.yaxisList) : null;
              },
              style: {
                fill: isDark ? '#ffffffb0' : undefined,
              },
            }
          : null,
        grid: {
          line: ydisplay.showDial ? lineConfig : null,
        },
      },
    },
    rawFields: ['originalId'],
    theme: {
      background: isDark || widgetBgColor === 'transparent' ? widgetBgColor : '#ffffffcc',
    },
    color: data => {
      const id = data['series-field-key'];
      let color = colors[0];

      if (id === control.controlId) {
        color = colors[0];
      }

      if (id === contrastControl.controlId) {
        color = colors[1];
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
    legend: showLegend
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
    tooltip: {
      shared: true,
      showMarkers: false,
      title: formatterTooltipTitle(xaxes),
      formatter: data => {
        if (data['series-field-key'] === control.controlId) {
          const value = data[control.controlId] || 0;
          const labelValue = formatrChartValue(value, false, yaxisList);

          if (showPercent && summary.showTotal && summary.sum) {
            const item = _.find(mergeData, {
              originalId: data.originalId,
            });
            return {
              name: item.name || item.originalId,
              value: `${style.tooltipValueType ? labelValue : value} (${((value / summary.sum) * 100).toFixed(2)}%)`,
            };
          }

          return {
            name: control.rename || control.controlName,
            value: style.tooltipValueType ? labelValue : value,
          };
        }

        if (data['series-field-key'] === contrastControl.controlId) {
          const value = data[contrastControl.controlId] || 0;
          const labelValue = formatrChartValue(value, false, rightY.yaxisList);

          if (showPercent && _.get(rightY, 'summary.showTotal') && _.get(rightY, 'summary.sum')) {
            const item = _.find(mergeData, {
              originalId: data.originalId,
            });
            return {
              name: item.name || item.originalId,
              value: `${style.tooltipValueType ? labelValue : value} (${((value / _.get(rightY, 'summary.sum')) * 100).toFixed(2)}%)`,
            };
          }

          return {
            name: contrastControl.rename || contrastControl.controlName,
            value: style.tooltipValueType ? labelValue : value,
          };
        }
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
  };
  return base;
}
