import _ from 'lodash';
import { isTimeControl } from 'statistics/common/controlUtils';
import { formatterTooltipTitle } from 'statistics/common/timeUtils';
import { toFixed } from 'src/utils/domain/control/number';
import {
  formatControlInfo,
  formatrChartAxisValue,
  formatrChartValue,
  formatYaxisList,
  getAuxiliaryLineConfig,
  getChartColors,
  getEmptyChartData,
  getLegendType,
  getMaxValue,
  getMinValue,
  getYAxisScale,
} from '../common';
import { getSeriesScale } from '../seriesOrder';
import { alignTimeComparisonData, formatChartData, mergeCategoryComparisonData } from './transform';

const getLineValue = value => {
  if (value) {
    return [
      {
        type: 'line',
        start: ['min', value],
        end: ['max', value],
        style: {
          stroke: '#151515',
        },
      },
    ];
  } else {
    return [];
  }
};

export function getLineChartOptions(props) {
  const { themeColor, projectId, customPageConfig = {}, reportData, isThumbnail, layoutType } = props;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light', widgetBgColor } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const { map, contrastMap, displaySetup, xaxes, yaxisList, split } = reportData;
  const {
    isPile,
    isPerPile,
    isAccumulate,
    accumulatePerPile,
    xdisplay,
    ydisplay,
    legendType,
    auxiliaryLines,
    mobileShowNumber,
  } = displaySetup;
  const showNumber = displaySetup.showDimension || displaySetup.showNumber;
  const isMobile = props.isMobile || layoutType === 'mobile';
  const labelShowNumber = isMobile ? (mobileShowNumber ?? showNumber) : showNumber;
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? {
          ...styleConfig,
          ...chartColor,
        }
      : styleConfig;
  const { position } = getLegendType(legendType);
  const { length = 0 } = _.isEmpty(map) ? _.get(contrastMap[0], 'value') || {} : _.get(map[0], 'value') || {};
  const { chartShowLabelIds = ['all'] } = style;
  const isPercentStackedArea = displaySetup.showChartType == 2 && isPerPile;
  const LineValue = isPercentStackedArea
    ? 0
    : (displaySetup.lifecycleValue / length) * (displaySetup.isAccumulate ? length : 1);
  const previousPeriodText = _l('上一期');
  const sortData = formatChartData(map, yaxisList, displaySetup, split.controlId);
  const contrastData = contrastMap.length
    ? formatChartData(
        contrastMap.map(item => ({
          ...item,
          key: previousPeriodText,
        })),
        yaxisList.map(item => ({
          ...item,
          rename: '',
        })),
        displaySetup,
        split.controlId,
      )
    : [];
  const scaleData = sortData.concat(contrastData);
  const newYaxisList = formatYaxisList(sortData, yaxisList);
  const maxValue = getMaxValue(sortData, contrastData.length ? contrastData : null);
  const minValue = getMinValue(sortData, contrastData.length ? contrastData : null);
  const colors = getChartColors(style, themeColor, projectId);
  const auxiliaryLineConfig = getAuxiliaryLineConfig(auxiliaryLines, sortData, {
    yaxisList: isPile || isPerPile || isAccumulate || accumulatePerPile ? [] : yaxisList,
    colors,
  });
  const hasCustomYAxisRange = Number.isFinite(ydisplay.minValue) || Number.isFinite(ydisplay.maxValue);
  const yAxisScale = {
    ...getYAxisScale(scaleData, 'value', {
      tickCount: 5,
      paddingRatio: 0.2,
      preventNegativeWhenAllPositive: true,
      min: ydisplay.minValue,
      max: ydisplay.maxValue,
    }),
    nice: !hasCustomYAxisRange,
  };
  const yAxis = _.omit(yAxisScale, 'ticks');
  const baseConfig = {
    supportCSSTransform: true,
    appendPadding: [15, 0, 5, 0],
    seriesField: 'groupName',
    xField: 'originalId',
    yField: 'value',
    meta: {
      originalId: {
        type: 'cat',
        range: [0, 1],
        formatter: value => {
          const item = _.find(sortData, {
            originalId: value,
          });
          return item ? item.name || _l('空') : value;
        },
      },
      groupName: {
        ...getSeriesScale(map, sortData),
        formatter: value => formatControlInfo(value).name,
      },
      value: yAxisScale,
    },
    theme: {
      background: isDark || widgetBgColor === 'transparent' ? widgetBgColor : '#ffffffcc',
    },
    connectNulls: xaxes.emptyType !== 3,
    smooth: displaySetup.showChartType,
    animation: true,
    slider: style.showXAxisSlider
      ? {
          start: 0,
          end: 0.5,
          formatter: () => null,
        }
      : undefined,
    legend:
      displaySetup.showLegend && (yaxisList.length > 1 || split.controlId || contrastMap.length)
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
    yAxis: {
      ...yAxis,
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
              if (accumulatePerPile) {
                return `${value}%`;
              }

              return value ? formatrChartAxisValue(Number(value), isPercentStackedArea, newYaxisList) : null;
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
    },
    xAxis: {
      title:
        xdisplay.showTitle && xdisplay.title
          ? {
              text: xdisplay.title,
              style: {
                fill: isDark ? '#ffffffb0' : undefined,
              },
            }
          : null,
      label: xdisplay.showDial
        ? {
            autoRotate: displaySetup.fontStyle ? true : false,
            autoHide: true,
            formatter: name => {
              return xaxes.particleSizeType === 6 && xaxes.showFormat === '0' ? _l('%0时', name) : name;
            },
            style: {
              fill: isDark ? '#ffffffb0' : undefined,
            },
          }
        : null,
      line: ydisplay.lineStyle === 1 ? {} : null,
    },
    tooltip: {
      shared: true,
      showCrosshairs: true,
      title: formatterTooltipTitle(xaxes),
      formatter: ({ value, groupName }) => {
        const { name, id } = formatControlInfo(groupName);
        const labelValue = formatrChartValue(value, isPerPile, newYaxisList, value ? undefined : id);

        if (isPercentStackedArea) {
          return {
            name,
            value: style.tooltipValueType ? labelValue : `${toFixed(value * 100, Number.isInteger(value) ? 0 : 2)}%`,
          };
        } else {
          const { dot } =
            _.find(yaxisList, {
              controlId: id,
            }) || {};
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
    point: labelShowNumber
      ? {
          shape: 'point',
          size: 3,
        }
      : false,
    label: labelShowNumber
      ? {
          layout: [
            displaySetup.hideOverlapText
              ? {
                  type: 'hide-overlap',
                }
              : null,
            (ydisplay.maxValue && ydisplay.maxValue < maxValue) || (ydisplay.minValue && ydisplay.minValue > minValue)
              ? {
                  type: 'limit-in-plot',
                }
              : null,
          ],
          content: ({ value, controlId }) => {
            const render = () => {
              if (accumulatePerPile) {
                return `${value}%`;
              }

              const id = split.controlId ? newYaxisList[0].controlId : controlId;
              return formatrChartValue(
                value,
                isPercentStackedArea,
                newYaxisList,
                controlId === 'record_count' && value ? undefined : id,
              );
            };

            if (chartShowLabelIds.length && chartShowLabelIds.includes('all')) {
              return render();
            }

            if (chartShowLabelIds.length && !chartShowLabelIds.includes(controlId)) {
              return;
            }

            return render();
          },
          style: {
            fill: isDark ? '#ffffffb0' : undefined,
          },
        }
      : false,
    annotations: [...getLineValue(LineValue), ...auxiliaryLineConfig],
  };

  if ([0, 1].includes(displaySetup.showChartType)) {
    baseConfig.lineStyle = {
      lineWidth: 3,
    };
  }

  if (displaySetup.showChartType == 2) {
    baseConfig.isStack = displaySetup.isPerPile;
    baseConfig.isPercent = displaySetup.isPerPile;
    baseConfig.line = {
      size: 2,
    };
  }

  if (_.isEmpty(contrastMap)) {
    return Object.assign({}, baseConfig, {
      data: sortData.length ? sortData : getEmptyChartData(reportData),
      color: colors,
    });
  } else {
    const isTime = isTimeControl(xaxes.controlType);
    const comparisonResult = isTime
      ? alignTimeComparisonData(sortData, contrastData)
      : {
          chartData: mergeCategoryComparisonData(sortData, contrastData),
          currentData: sortData,
          comparisonData: contrastData,
        };
    const { chartData, currentData, comparisonData } = comparisonResult;
    const data = currentData.length >= comparisonData.length ? currentData : comparisonData;

    if (chartData.length) {
      // 分别保留本期与上一期的系列顺序，不按合并后的数据首次出现顺序推断。
      baseConfig.meta.groupName = {
        ...baseConfig.meta.groupName,
        type: 'cat',
        values: _.uniq([
          ...(getSeriesScale(map, currentData).values || []),
          ...(getSeriesScale(contrastMap, comparisonData).values || []),
        ]),
      };
    }

    baseConfig.meta.originalId.formatter = value => {
      const item = _.find(data, {
        originalId: value,
      });
      return item ? item.name || _l('空') : value;
    };

    return Object.assign({}, baseConfig, {
      data: chartData,
      color: ['#64B5F6', '#CCC'],
      tooltip: {
        showTitle: false,
        shared: true,
        showCrosshairs: true,
        formatter: ({ value, groupName, originalId: xName }) => {
          const { name, id } = formatControlInfo(groupName);
          const { dot } =
            _.find(yaxisList, {
              controlId: id,
            }) || {};
          const newValue = _.isNumber(value)
            ? value.toLocaleString('zh', {
                minimumFractionDigits: dot,
              })
            : '--';

          if (name === previousPeriodText) {
            const item =
              _.find(comparisonData, {
                originalId: xName,
              }) || {};
            const xAxisName = isTime ? item.originalName : item.name;
            return {
              name: xAxisName ? `${name} ${xAxisName} ` : name,
              value: newValue,
            };
          } else {
            const item =
              _.find(currentData, {
                originalId: xName,
              }) || {};
            const xAxisName = isTime ? item.originalName : item.name;
            return {
              name: xAxisName ? `${name} ${xAxisName} ` : name,
              value: newValue,
            };
          }
        },
      },
    });
  }
}
