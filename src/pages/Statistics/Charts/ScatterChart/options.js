import { TinyColor } from '@ctrl/tinycolor';
import _ from 'lodash';
import { formatterTooltipTitle } from 'statistics/common/timeUtils';
import { formatNumberFromInput } from 'src/utils/domain/control/number';
import { formatrChartAxisValue, formatrChartValue, getChartColors, getLegendType, getStyleColor } from '../common';
import { getSeriesScale } from '../seriesOrder';
import { formatChartData, getControlRanges, getRangeMidpoint } from './transform';

export function getScatterChartOptions(props) {
  const { themeColor, projectId, customPageConfig = {}, reportData, linkageMatch, isThumbnail, layoutType } = props;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light', widgetBgColor } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const { map, displaySetup, xaxes, yaxisList, split, valueMap = {} } = reportData;
  const { xdisplay, ydisplay, colorRules, showChartType } = displaySetup;
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? {
          ...styleConfig,
          ...chartColor,
        }
      : styleConfig;
  const isMobile = props.isMobile || layoutType === 'mobile';
  const { quadrant = {}, inheritLastYaxis, inheritLastYaxisIndex = 0 } = style;
  const data = formatChartData(map, split.controlId);
  const { position } = getLegendType(displaySetup.legendType);
  const colors = getChartColors(style, themeColor, projectId);
  const rule = _.get(colorRules[0], 'dataBarRule') || {};
  const isRuleColor = _.isEmpty(split.controlId) && !_.isEmpty(rule);
  const controlMinAndMax = isRuleColor ? getControlRanges(yaxisList, data) : {};

  const getRuleColor = value => {
    const color = getStyleColor({
      value,
      controlMinAndMax,
      rule,
      controlId: rule.controlId || yaxisList[0].controlId,
    });
    return color || colors[0];
  };

  const xField = _.get(yaxisList[0], 'controlId');
  const yField = _.get(yaxisList[1], 'controlId');
  const sizeFieldIndex = inheritLastYaxis ? inheritLastYaxisIndex : 2;
  const sizeField = _.get(yaxisList[sizeFieldIndex], 'controlId');
  const base = {
    supportCSSTransform: true,
    appendPadding: [20, 20, 5, 0],
    data,
    shapeField: 'originalId',
    xField,
    yField,
    sizeField,
    colorField: split.controlId,
    size: [5, 20],
    rawFields: ['originalId', xField],
    theme: {
      background: isDark || widgetBgColor === 'transparent' ? widgetBgColor : '#ffffffcc',
    },
    color: data => {
      const controlId = data[split.controlId];
      let color = colors[0];

      if (isRuleColor) {
        const value = data[_.get(yaxisList[0], 'controlId')] || 0;
        color = getRuleColor(value);
      }

      if (split.controlId) {
        const splitIndex = _.findIndex(map, {
          originalKey: controlId,
        });
        color = colors[splitIndex % colors.length] || colors[0];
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
      displaySetup.showLegend && split.controlId
        ? {
            position,
            itemName: {
              style: {
                fill: isDark ? '#ffffffb0' : undefined,
              },
            },
          }
        : false,
    shapeLegend: false,
    shape: ({ originalId }) => {
      if (showChartType === 1) {
        return 'circle';
      } else {
        const shapes = ['circle', 'square', 'triangle', 'hexagon', 'diamond', 'bowtie'];
        const idx = _.uniq(data.map(d => d.originalId)).indexOf(originalId);
        return shapes[idx] || 'circle';
      }
    },
    meta: {
      originalId: {
        alias: xaxes.rename || xaxes.controlName || _l('维度'),
        type: 'cat',
        formatter: value => {
          const item = _.find(data, {
            originalId: value,
          });
          return item ? item.name || _l('空') : value;
        },
      },
      [xField]: {
        alias: _.get(yaxisList[0], 'rename') || _.get(yaxisList[0], 'controlName'),
        formatter: value => {
          return style.tooltipValueType ? formatrChartValue(value, false, yaxisList) : value;
        },
      },
      [yField]: {
        alias: _.get(yaxisList[1], 'rename') || _.get(yaxisList[1], 'controlName'),
        formatter: value => {
          return style.tooltipValueType ? formatrChartValue(value, false, yaxisList) : value;
        },
      },
      [sizeField]: {
        alias: _.get(yaxisList[sizeFieldIndex], 'rename') || _.get(yaxisList[sizeFieldIndex], 'controlName'),
        formatter: value => {
          return style.tooltipValueType ? formatrChartValue(value, false, yaxisList) : value;
        },
      },
      [split.controlId]: {
        ...(split.controlId
          ? getSeriesScale(map, data, {
              keyField: split.controlId,
              seriesField: split.controlId,
            })
          : {}),
        alias: split.controlName,
        formatter: value => {
          const map = valueMap[split.controlId];
          return map ? map[value] || value : value;
        },
      },
    },
    label: (isMobile ? (displaySetup.mobileShowNumber ?? displaySetup.showNumber) : displaySetup.showNumber)
      ? {
          layout: [
            {
              type: 'interval-hide-overlap',
            },
            // { type: 'adjust-color' },
            {
              type: 'limit-in-plot',
            },
          ],
          content: ({ originalId }) => {
            const item = _.find(data, {
              originalId,
            });
            return item ? item.name || _l('空') : originalId;
          },
          style: {
            fill: isDark ? '#ffffffb0' : undefined,
          },
        }
      : null,
    tooltip: {
      shared: true,
      showMarkers: false,
      showTitle: true,
      title: formatterTooltipTitle(xaxes, 'originalId') || 'originalId',
      fields: [xField, yField, sizeField, split.controlId],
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
    yAxis: {
      nice: true,
      min: _.isNumber(ydisplay.minValue) ? ydisplay.minValue : null,
      max: _.isNumber(ydisplay.maxValue) ? ydisplay.maxValue : null,
      title:
        ydisplay.showTitle && ydisplay.title
          ? {
              text: ydisplay.title,
            }
          : null,
      label: ydisplay.showDial
        ? {
            formatter: value => {
              return value ? formatrChartAxisValue(Number(formatNumberFromInput(value)), false, yaxisList) : null;
            },
            style: {
              fill: isDark ? '#ffffffb0' : undefined,
            },
          }
        : null,
      line: {
        style: {
          stroke: 'var(--color-text-tertiary)',
        },
      },
    },
    xAxis: {
      min: _.isNumber(xdisplay.minValue) ? xdisplay.minValue : null,
      max: _.isNumber(xdisplay.maxValue) ? xdisplay.maxValue : null,
      title:
        xdisplay.showTitle && xdisplay.title
          ? {
              text: xdisplay.title,
            }
          : null,
      label: xdisplay.showDial
        ? {
            autoHide: true,
            autoEllipsis: true,
            formatter: value => {
              return value ? formatrChartAxisValue(Number(formatNumberFromInput(value)), false, yaxisList) : null;
            },
            style: {
              fill: isDark ? '#ffffffb0' : undefined,
            },
          }
        : null,
      grid: {
        line: {
          style: {
            stroke: isDark ? '#ffffff6b' : '#eee',
          },
        },
      },
      line: {
        style: {
          stroke: isDark ? '#ffffff6b' : 'var(--color-text-tertiary)',
        },
      },
    },
    quadrant: quadrant.visible
      ? {
          xBaseline: _.isNumber(quadrant.xValue) ? quadrant.xValue : getRangeMidpoint(data.map(data => data[xField])),
          yBaseline: _.isNumber(quadrant.yValue) ? quadrant.yValue : getRangeMidpoint(data.map(data => data[yField])),
          lineStyle: {
            stroke: quadrant.axisColor,
          },
          regionStyle: [
            {
              fill: quadrant.topRightBgColor,
              fillOpacity: 0.1,
            },
            {
              fill: quadrant.topLeftBgColor,
              fillOpacity: 0.1,
            },
            {
              fill: quadrant.bottomLeftBgColor,
              fillOpacity: 0.1,
            },
            {
              fill: quadrant.bottomRightBgColor,
              fillOpacity: 0.1,
            },
          ],
          labels: [
            {
              content: quadrant.topRightText,
              style: {
                fill: quadrant.textColor,
              },
            },
            {
              content: quadrant.topLeftText,
              style: {
                fill: quadrant.textColor,
              },
            },
            {
              content: quadrant.bottomLeftText,
              style: {
                fill: quadrant.textColor,
              },
            },
            {
              content: quadrant.bottomRightText,
              style: {
                fill: quadrant.textColor,
              },
            },
          ],
        }
      : null,
  };
  return base;
}
