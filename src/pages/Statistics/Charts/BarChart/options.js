import { TinyColor } from '@ctrl/tinycolor';
import _ from 'lodash';
import { getIsAlienationColor } from 'statistics/common/reportDataUtils';
import { formatterTooltipTitle } from 'statistics/common/timeUtils';
import { toFixed } from 'src/utils/domain/control/number';
import {
  formatControlInfo,
  formatNumberValue,
  formatrChartAxisValue,
  formatrChartValue,
  formatYaxisList,
  getAlienationColor,
  getAuxiliaryLineConfig,
  getChartColors,
  getControlMinAndMax,
  getEmptyChartData,
  getLegendType,
  getMaxValue,
  getMinValue,
  getStyleColor,
  getYAxisScale,
} from '../common';
import { getGroupSortDirection, getGroupTooltip } from '../groupSort';
import { getSeriesScale } from '../seriesOrder';
import { formatChartData, formatDataCount, formatStackedScaleData } from './transform';

function getValueAxis(displaySetup, yaxisList, isDark, yAxisScale) {
  const { isPerPile, ydisplay } = displaySetup;
  const scale = {
    ...(isPerPile ? {} : _.omit(yAxisScale, 'ticks')),
    nice: false,
    ...(_.isNumber(ydisplay.minValue) ? { min: ydisplay.minValue } : {}),
    ...(isPerPile ? { max: 1 } : _.isNumber(ydisplay.maxValue) ? { max: ydisplay.maxValue } : {}),
  };

  return {
    ...scale,
    title:
      ydisplay.showTitle && ydisplay.title
        ? {
            text: ydisplay.title,
            style: {
              fill: isDark ? '#ffffffb0' : undefined,
            },
          }
        : null,
    label: ydisplay.showDial
      ? {
          formatter: value => {
            return value ? formatrChartAxisValue(Number(value), isPerPile, yaxisList) : null;
          },
          style: {
            fill: isDark ? '#ffffffb0' : undefined,
          },
        }
      : null,
    grid: {
      line: ydisplay.showDial
        ? {
            style: {
              stroke: isDark ? '#ffffff6b' : undefined,
              lineDash: ydisplay.lineStyle === 1 ? [] : [4, 5],
            },
          }
        : null,
    },
  };
}

function getCategoryAxis(displaySetup, xaxes, isDark) {
  const { fontStyle, xdisplay, ydisplay } = displaySetup;
  const { particleSizeType, showFormat = '0' } = xaxes;
  return {
    title:
      xdisplay.showTitle && xdisplay.title
        ? {
            text: xaxes.rename || xdisplay.title,
            style: {
              fill: isDark ? '#ffffffb0' : undefined,
            },
          }
        : null,
    label: xdisplay.showDial
      ? {
          autoRotate: fontStyle ? true : false,
          autoHide: true,
          autoEllipsis: true,
          formatter: name => {
            return particleSizeType === 6 && showFormat === '0' ? _l('%0时', name) : name;
          },
          style: {
            fill: isDark ? '#ffffffb0' : undefined,
          },
        }
      : null,
    line: ydisplay.lineStyle === 1 ? {} : null,
  };
}

export function getBarOptions(props) {
  const { themeColor, projectId, customPageConfig = {}, reportData, linkageMatch, isThumbnail, layoutType } = props;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light', widgetBgColor } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const { map, displaySetup, xaxes, yaxisList, split, reportId, summary } = reportData;
  const groupSortDirection = getGroupSortDirection(reportData);
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? { ...styleConfig, ...chartColor }
      : styleConfig;
  const isMobile = props.isMobile || layoutType === 'mobile';
  const {
    isPile,
    isPerPile,
    showPileTotal,
    hideOverlapText,
    legendType,
    showChartType,
    showLegend,
    mobileShowNumber,
    ydisplay,
    auxiliaryLines,
    colorRules,
    percent,
  } = displaySetup;
  const showNumber = displaySetup.showDimension || displaySetup.showNumber;
  const labelShowNumber = isMobile ? (mobileShowNumber ?? showNumber) : showNumber;
  const showPercent = percent.enable;
  const { position } = getLegendType(legendType);
  const data = formatChartData(map, yaxisList, split.controlId, xaxes.controlId);
  const isVertical = showChartType === 1;
  const newYaxisList = formatYaxisList(data, yaxisList);
  const countConfig =
    showPileTotal && isPile && (yaxisList.length > 1 || split.controlId)
      ? formatDataCount(data, isVertical, newYaxisList)
      : [];
  const scaleData = isPile ? formatStackedScaleData(data) : data;
  const maxValue = getMaxValue(scaleData);
  const minValue = getMinValue(scaleData);
  const colors = getChartColors(style, themeColor, projectId);
  const isNewChart = _.isUndefined(reportId) && _.isEmpty(style);
  const isAlienationColor = getIsAlienationColor(props.reportData);
  const isOptionsColor = isNewChart ? isAlienationColor : style ? style.colorType === 0 && isAlienationColor : false;
  const isCustomColor = style ? style.colorType === 2 && isAlienationColor : false;
  const auxiliaryLineConfig = getAuxiliaryLineConfig(auxiliaryLines, data, {
    yaxisList: isPile || isPerPile ? [] : yaxisList,
    colors,
  });
  const rule = _.get(colorRules[0], 'dataBarRule') || {};
  const isRuleColor = yaxisList.length === 1 && _.isEmpty(split.controlId) && !_.isEmpty(rule);
  const isSplitColor = split.controlId && style.colorType === 0 && _.get(split, 'options.length');
  const isFunColor =
    isRuleColor || split.controlId || isOptionsColor || isCustomColor || isSplitColor || !_.isEmpty(linkageMatch);
  const controlMinAndMax = isRuleColor ? getControlMinAndMax(yaxisList, data) : {};
  const yAxisScale = getYAxisScale(scaleData, 'value', {
    tickCount: 5,
    paddingRatio: 0.2,
    preventNegativeWhenAllPositive: true,
    min: ydisplay.minValue,
    max: ydisplay.maxValue,
  });

  const getRuleColor = value => {
    const color = getStyleColor({
      value,
      controlMinAndMax,
      rule,
      controlId: yaxisList[0].controlId,
    });
    return color || colors[0];
  };

  const getFunColor = data => {
    const controlId = formatControlInfo(data.groupName).id;
    const controlIndex = _.findIndex(yaxisList, { controlId });
    let color = colors[controlIndex % colors.length];

    if (isRuleColor) {
      const item = _.find(baseConfig.data, { originalId: data.originalId });
      color = getRuleColor(item.value);
    }

    if (split.controlId) {
      const splitIndex = _.findIndex(map, { originalKey: controlId });
      color = colors[splitIndex % colors.length] || colors[0];
    }

    if (isOptionsColor) {
      color = getAlienationColor(xaxes, data);
    }

    if (isCustomColor) {
      const index = _.findIndex(baseConfig.data, { originalId: data.originalId });
      color = colors[index % colors.length];
    }

    if (isSplitColor) {
      const optionsColors = split.options.map(c => c.color).filter(c => c);

      if (optionsColors.length) {
        const option = _.find(split.options, { key: controlId }) || {};
        color = option.color;
      }
    }

    if (!_.isEmpty(linkageMatch)) {
      if (linkageMatch.value === data.originalId) {
        return color;
      } else {
        return new TinyColor(color).setAlpha(0.3).toRgbString();
      }
    }

    return color;
  };

  const baseConfig = {
    supportCSSTransform: true,
    groupSortDirection,
    data: data.length ? data : getEmptyChartData(reportData),
    appendPadding: isVertical ? [25, 0, 5, 0] : [10, 70, 0, 0],
    seriesField: isOptionsColor || isCustomColor ? 'originalId' : 'groupName',
    meta: {
      originalId: {
        type: 'cat',
        formatter: value => {
          const item = _.find(data, { originalId: value });
          return item ? item.name || _l('空') : value;
        },
      },
      groupName: {
        ...getSeriesScale(map, data),
        formatter: value => formatControlInfo(value).name,
      },
      ...(!isPerPile ? { value: { ...yAxisScale, nice: false } } : {}),
    },
    xField: isVertical ? 'originalId' : 'value',
    yField: isVertical ? 'value' : 'originalId',
    xAxis: isVertical
      ? getCategoryAxis(displaySetup, xaxes, isDark)
      : getValueAxis(displaySetup, newYaxisList, isDark, yAxisScale),
    yAxis: isVertical
      ? getValueAxis(displaySetup, newYaxisList, isDark, yAxisScale)
      : getCategoryAxis(displaySetup, xaxes, isDark),
    animation: true,
    slider:
      style.showXAxisSlider && isVertical
        ? {
            start: 0,
            end: 0.5,
            formatter: () => null,
          }
        : undefined,
    rawFields: ['groupName', 'controlId', 'originalId'].concat(split.controlId ? undefined : 'value'),
    theme: {
      background: isDark || widgetBgColor === 'transparent' ? widgetBgColor : '#ffffffcc',
    },
    color: isFunColor ? getFunColor : colors,
    legend:
      showLegend && (yaxisList.length > 1 || split.controlId)
        ? {
            position,
            flipPage: true,
            itemHeight: 20,
            radio: { style: { r: 6 } },
            itemName: {
              style: {
                fill: isDark ? '#ffffffcc' : undefined,
              },
            },
          }
        : false,
    tooltip: {
      shared: true,
      showMarkers: false,
      title: formatterTooltipTitle(xaxes),
      formatter: item => {
        const { value, groupName } = item;
        const { name, id } = formatControlInfo(groupName);

        const getLabelPercent = value => {
          const { originalId } = item;

          if (showPercent) {
            if (yaxisList.length > 1) {
              const result = _.filter(data, { originalId });
              const count = _.reduce(result, (total, item) => total + item.value, 0);
              const percentValue = value && count ? formatNumberValue((value / count) * 100, percent) : undefined;
              return percentValue && count ? `(${percentValue}%)` : '';
            }

            if (displaySetup.showTotal) {
              const controlId = split.controlId ? newYaxisList[0].controlId : id;
              const count = summary.all
                ? summary.sum
                : _.get(summary.controlList ? _.find(summary.controlList, { controlId }) : summary, 'sum');
              const percentValue = formatNumberValue((value / count) * 100, percent);
              return percentValue && count ? `(${percentValue}%)` : '';
            }

            return '';
          }

          return '';
        };

        if (isOptionsColor || isCustomColor) {
          const { value } = item;
          const name = yaxisList[0].controlName;
          return {
            name,
            value: _.isNumber(value) ? `${value} ${getLabelPercent(value)}` : '--',
          };
        }

        const labelValue = `${formatrChartValue(value, isPerPile, newYaxisList, value ? undefined : id)} ${getLabelPercent(value)}`;

        if (isPerPile) {
          return {
            name,
            value: style.tooltipValueType ? labelValue : `${toFixed(value * 100, Number.isInteger(value) ? 0 : 2)}%`,
          };
        } else {
          const { dot } = _.find(yaxisList, { controlId: id }) || {};
          return {
            name,
            value: _.isNumber(value)
              ? style.tooltipValueType
                ? labelValue
                : `${value.toLocaleString('zh', { minimumFractionDigits: dot })} ${getLabelPercent(value)}`
              : '--',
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
    label:
      labelShowNumber || showPercent
        ? {
            position: isPile || isPerPile ? 'middle' : isVertical ? undefined : 'right',
            layout: [
              hideOverlapText ? { type: 'hide-overlap' } : null,
              isPile || isPerPile ? { type: 'adjust-color' } : null,
              (ydisplay.maxValue && ydisplay.maxValue < maxValue) || (ydisplay.minValue && ydisplay.minValue > minValue)
                ? { type: 'limit-in-plot' }
                : null,
            ],
            content: labelData => {
              const { value, controlId, originalId } = labelData;
              const id = split.controlId ? newYaxisList[0].controlId : controlId;
              const labelValue = formatrChartValue(
                value,
                isPerPile,
                newYaxisList,
                controlId === 'record_count' && value ? undefined : id,
              );

              if (showPercent && !isPerPile) {
                if (yaxisList.length > 1) {
                  const result = _.filter(data, { originalId });
                  const count = _.reduce(result, (total, item) => total + item.value, 0);
                  const percentValue = value && count ? formatNumberValue((value / count) * 100, percent) : undefined;

                  if (labelShowNumber && showPercent && count) {
                    return `${labelValue} ${percentValue ? `(${percentValue}%)` : ''}`;
                  }

                  if (showPercent && percentValue && count) {
                    return `${percentValue}%`;
                  }

                  return labelValue;
                }

                if (displaySetup.showTotal) {
                  const count = summary.all
                    ? summary.sum
                    : _.get(summary.controlList ? _.find(summary.controlList, { controlId: id }) : summary, 'sum');
                  const percentValue = formatNumberValue((value / count) * 100, percent);

                  if (labelShowNumber && showPercent && count) {
                    return `${labelValue} ${percentValue ? `(${percentValue}%)` : ''}`;
                  }

                  if (showPercent && percentValue && count) {
                    return `${percentValue}%`;
                  }
                }

                return labelValue;
              } else {
                return labelValue;
              }
            },
            style: {
              fill: isDark ? '#ffffffb0' : undefined,
            },
          }
        : false,
    annotations: [...countConfig, ...auxiliaryLineConfig],
  };

  if (isVertical) {
    baseConfig.maxColumnWidth = 160;
  } else {
    baseConfig.maxBarWidth = 160;
  }

  if (isPile) {
    // 堆叠
    baseConfig.isStack = true;
  } else if (isPerPile) {
    // 百分比
    baseConfig.isPercent = true;
    baseConfig.isStack = true;
  } else {
    const splitList = split.controlId ? _.uniqBy(data, 'name') : [];
    // 分组
    baseConfig.isGroup = isOptionsColor || isCustomColor || splitList.length === data.length ? false : true;
  }

  baseConfig.tooltip = getGroupTooltip(baseConfig.tooltip, {
    direction: groupSortDirection,
    getSeriesKey: row => row.groupName,
  });
  return baseConfig;
}
