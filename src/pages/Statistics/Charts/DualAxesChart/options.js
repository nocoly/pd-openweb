import { TinyColor } from '@ctrl/tinycolor';
import _ from 'lodash';
import { formatterTooltipTitle } from 'statistics/common/timeUtils';
import { toFixed } from 'src/utils/domain/control/number';
import { reportTypes } from 'src/utils/domain/statistics/reportTypes';
import { formatChartData as formatBarChartData, formatDataCount } from '../BarChart/transform';
import {
  formatControlInfo,
  formatrChartAxisValue,
  formatrChartValue,
  formatYaxisList,
  getAuxiliaryLineConfig,
  getChartColors,
  getControlMinAndMax,
  getEmptyChartData,
  getLegendType,
  getStyleColor,
} from '../common';
import { getGroupSortDirection, getGroupTooltip } from '../groupSort';
import { formatChartData as formatLineChartData } from '../LineChart/transform';
import { getSeriesScale } from '../seriesOrder';

const STACKED_LINE_TOTAL_OFFSET = 34;
const STACKED_LINE_TOTAL_TOP_PADDING = 42;

// 保留无横轴时的名称回退，并统一柱、线两侧空分类的标识。
const getXAxisKey = item => (_.isNil(item.originalId) || item.originalId === '' ? (item.name ?? '') : item.originalId);

const getXAxisLabel = (value, data) => {
  const item = _.find(data, item => item.xAxisKey === value);

  if (item) {
    return item.name || _l('空');
  }

  return _.isNil(value) || value === '' ? _l('空') : value;
};

const getLineChartXAxis = (controlId, data) => {
  if (controlId) {
    const result = [];
    data.forEach(item => {
      const { id } = formatControlInfo(item.groupName);

      if (id === controlId) {
        result.push(item);
      }
    });
    return _.uniqBy(result, 'xAxisKey').map(item => item.xAxisKey);
  } else {
    return _.uniqBy(data, 'xAxisKey').map(item => item.xAxisKey);
  }
};

const filterAuxiliaryLines = (location, auxiliaryLines = [], yaxisList) => {
  return auxiliaryLines.filter(item => {
    if (item.type === 'constantLine') {
      return item.location === location;
    } else {
      return _.find(yaxisList, {
        controlId: item.controlId,
      })
        ? true
        : false;
    }
  });
};

export function getDualAxesChartOptions(props) {
  const { themeColor, projectId, customPageConfig = {}, reportData, linkageMatch, isThumbnail, layoutType } = props;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light', widgetBgColor } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const { map, contrastMap, displaySetup, yaxisList, rightY, yreportType, xaxes, split, sorts } = reportData;
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? {
          ...styleConfig,
          ...chartColor,
        }
      : styleConfig;
  const isMobile = props.isMobile || layoutType === 'mobile';
  const splitId = split.controlId;
  const xaxesId = xaxes.controlId;
  const { xdisplay, ydisplay, showPileTotal, isPile, legendType, auxiliaryLines, colorRules } = displaySetup;
  const { position } = getLegendType(legendType);
  const sortsKey = (Array.isArray(sorts) ? sorts : []).map(n => _.findKey(n));
  const leftSorts = yaxisList.filter(item => sortsKey.includes(item.controlId));
  const rightSorts = rightY.yaxisList.filter(item => sortsKey.includes(item.controlId));
  const isLeftSort = splitId || !_.isEmpty(leftSorts);
  const isRightSort = rightY.splitId || !_.isEmpty(rightSorts);
  const rightYDisplay = rightY.display.ydisplay;
  const isLeftLine = yreportType === reportTypes.LineChart;
  const groupSortDirection = isLeftLine ? 0 : getGroupSortDirection(reportData);
  const isLeftStackedLine = isLeftLine && isPile;
  const leftAccumulatePerPile = isLeftLine && displaySetup.accumulatePerPile;
  const accumulatePerPile = _.get(rightY.display, 'accumulatePerPile');
  const colors = getChartColors(style, themeColor, projectId);
  const rightYColors = _.clone(colors).reverse();
  let sortLineXAxis = [];
  let data = isLeftLine
    ? formatLineChartData(map, yaxisList, { ...displaySetup, includeUnstackedValue: true }, splitId)
    : formatBarChartData(map, yaxisList, splitId, xaxesId);
  let lineData = _.isEmpty(contrastMap)
    ? []
    : formatLineChartData(contrastMap, rightY.yaxisList, {}, _.get(rightY, 'split.controlId'));
  let names = [];
  data.forEach(item => {
    item.xAxisKey = getXAxisKey(item);
  });
  lineData.forEach(item => {
    item.xAxisKey = getXAxisKey(item);
  });
  const newYaxisList = formatYaxisList(data, yaxisList);
  const newRightYaxisList = formatYaxisList(lineData, rightY.yaxisList);

  if (isLeftSort) {
    names = _.uniqBy(data, 'xAxisKey').map(item => item.xAxisKey);
    sortLineXAxis = getLineChartXAxis(splitId ? null : leftSorts[0].controlId, data);
  }

  if (isRightSort) {
    names = _.uniqBy(lineData, 'xAxisKey').map(item => item.xAxisKey);
    sortLineXAxis = getLineChartXAxis(rightY.splitId ? null : rightSorts[0].controlId, lineData);
  }

  if (!(isLeftSort || isRightSort)) {
    names = _.uniqBy(data, 'xAxisKey').map(item => item.xAxisKey);
    sortLineXAxis = getLineChartXAxis(null, data);
  }

  if (sortLineXAxis.length) {
    data = data
      .filter(item => {
        return sortLineXAxis.includes(item.xAxisKey);
      })
      .map(item => {
        item.sortIndex = names.indexOf(item.xAxisKey);
        return item;
      })
      .sort((a, b) => a.sortIndex - b.sortIndex);
    lineData = lineData
      .filter(item => {
        return sortLineXAxis.includes(item.xAxisKey);
      })
      .map(item => {
        item.sortIndex = names.indexOf(item.xAxisKey);
        return item;
      })
      .sort((a, b) => a.sortIndex - b.sortIndex);
  }

  if (_.get(rightY.display, 'isAccumulate')) {
    lineData = lineData.map((n, index) => {
      const lastn = lineData[index - 1];
      n.value = n.value + (lastn ? lastn.value : 0);
      return n;
    });
  }

  if (_.get(rightY.display, 'accumulatePerPile')) {
    const { ydot = 2 } = newYaxisList[0];
    const count = lineData.reduce((count, item) => count + (item.value || 0), 0);
    lineData = lineData.map((n, index) => {
      const lastn = lineData[index - 1];
      n.lastnValue = n.value + (lastn ? lastn.lastnValue : 0);
      const value = (n.lastnValue / count) * 100;
      n.value = Number(toFixed(value, Number.isInteger(value) ? 0 : ydot));
      return n;
    });
  }

  // 折线会为隐藏的零值保留 null 数据行，两侧都没有显示值的分类不应占用横轴。
  const hasCategoryData = data.length || lineData.length;
  const visibleXAxisKeys = new Set(
    data
      .concat(lineData)
      .filter(item => !_.isNil(item.value))
      .map(item => item.xAxisKey),
  );
  data = data.filter(item => visibleXAxisKeys.has(item.xAxisKey));
  lineData = lineData.filter(item => visibleXAxisKeys.has(item.xAxisKey));
  sortLineXAxis = sortLineXAxis.filter(key => visibleXAxisKeys.has(key));
  const showNumber = isMobile
    ? (displaySetup.mobileShowNumber ?? displaySetup.showNumber ?? true)
    : (displaySetup.showNumber ?? true);
  const countConfig =
    showPileTotal && isPile && (yaxisList.length > 1 || splitId)
      ? formatDataCount(
          isLeftStackedLine ? data.map(item => ({ ...item, value: item.unstackedValue ?? 0 })) : data,
          true,
          newYaxisList,
        )
      : [];
  const separateStackedLineLabels = isLeftStackedLine && showNumber && countConfig.length > 0;

  countConfig.forEach(item => {
    item.position.xAxisKey = getXAxisKey(item.position);
    // 合计标注和折线标签独立布局，同一个堆叠点上的两行文字需要错开。
    if (separateStackedLineLabels) {
      item.offsetY = -STACKED_LINE_TOTAL_OFFSET;
    }
  });

  const leftAuxiliaryLines = filterAuxiliaryLines('left', auxiliaryLines, yaxisList);
  const leftAuxiliaryLineConfig = getAuxiliaryLineConfig(leftAuxiliaryLines, data, {
    yaxisList,
    colors,
  });
  const rightAuxiliaryLines = filterAuxiliaryLines('right', auxiliaryLines, rightY.yaxisList);
  const rightAuxiliaryLineConfig = getAuxiliaryLineConfig(rightAuxiliaryLines, lineData, {
    yaxisList: rightY.yaxisList,
    colors: rightYColors,
  });
  const rightYShowNumber = isMobile
    ? (rightYDisplay.mobileShowNumber ?? rightYDisplay.showNumber ?? true)
    : (rightYDisplay.showNumber ?? true);
  const rule = _.get(colorRules[0], 'dataBarRule') || {};
  const isRuleColor = yaxisList.length === 1 && _.isEmpty(split.controlId) && !_.isEmpty(rule);
  const controlMinAndMax = isRuleColor ? getControlMinAndMax(yaxisList, data) : {};

  const getRuleColor = value => {
    const color = getStyleColor({
      value,
      controlMinAndMax,
      rule,
      controlId: yaxisList[0].controlId,
    });
    return color || colors[0];
  };

  const columnConfig = {
    geometry: 'column',
    groupSortDirection,
    isGroup: !displaySetup.isPile,
    isStack: displaySetup.isPile,
    seriesField: 'groupName',
    rawFields: ['groupName', 'controlId', 'originalId'].concat(split.controlId ? undefined : 'value'),
    theme: {
      background: isDark || widgetBgColor === 'transparent' ? widgetBgColor : '#ffffffcc',
    },
    color: data => {
      const controlId = formatControlInfo(data.groupName).id;
      const controlIndex = _.findIndex(yaxisList, {
        controlId,
      });
      let color = colors[controlIndex % colors.length];

      if (isRuleColor) {
        color = getRuleColor(data.value);
      }

      if (split.controlId) {
        const splitIndex = _.findIndex(map, {
          originalKey: controlId,
        });
        color = colors[splitIndex % colors.length] || colors[0];
      }

      if (split.controlId && style.colorType === 0 && _.get(split, 'options.length')) {
        const optionsColors = split.options.map(c => c.color).filter(c => c);

        if (optionsColors.length) {
          const option =
            _.find(split.options, {
              key: controlId,
            }) || {};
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
    },
    label: showNumber
      ? {
          position: displaySetup.isPile ? 'middle' : 'top',
          layout: [
            displaySetup.hideOverlapText
              ? {
                  type: 'hide-overlap',
                }
              : null,
            displaySetup.isPile
              ? {
                  type: 'adjust-color',
                }
              : null,
            {
              type: 'limit-in-plot',
            },
          ],
          content: ({ value, controlId }) => {
            const id = split.controlId ? newYaxisList[0].controlId : controlId;
            return formatrChartValue(value, false, newYaxisList, value ? undefined : id);
          },
          style: {
            fill: isDark ? '#ffffffb0' : undefined,
          },
        }
      : false,
  };
  const getLineLabelConfig = isRight => ({
    layout: [
      displaySetup.hideOverlapText
        ? {
            type: 'hide-overlap',
          }
        : null,
    ],
    content: ({ rightValue, value, unstackedValue, groupName, rightGroupName }) => {
      const { id } = formatControlInfo(groupName ?? rightGroupName);
      const leftValue = isLeftStackedLine ? unstackedValue : value;
      const contentValue = isRight ? rightValue : leftValue;

      if (isRight ? accumulatePerPile : leftAccumulatePerPile) {
        return `${contentValue}%`;
      }

      const yaxisList = isRight ? newRightYaxisList : newYaxisList;
      const controlId = (isRight ? rightY.split?.controlId : splitId) ? yaxisList[0].controlId : id;
      return formatrChartValue(contentValue, false, yaxisList, contentValue ? undefined : controlId);
    },
    style: {
      fill: isDark ? '#ffffff61' : undefined,
    },
  });
  const lineConfig = {
    connectNulls: true,
    smooth: true,
    geometry: 'line',
    seriesField: 'rightGroupName',
    lineStyle: {
      lineWidth: 3,
    },
    color: rightYColors,
    point: rightYShowNumber
      ? {
          shape: 'point',
          size: 3,
        }
      : false,
    label: rightYShowNumber ? getLineLabelConfig(true) : false,
  };
  lineData.forEach(item => {
    item.rightValue = item.value;
    // 左右轴使用独立系列字段，避免一侧的分类度量产生另一侧的图例。
    item.rightGroupName = item.groupName;
  });
  // 分类被全部隐藏时，不通过空图占位再次补回。
  const emptyData = hasCategoryData
    ? []
    : getEmptyChartData(reportData).map(item => ({
        ...item,
        xAxisKey: getXAxisKey(item),
      }));
  const allData = data.concat(lineData, emptyData);
  const defaultTopPadding = position === 'bottom' ? 20 : 15;
  const topPadding = separateStackedLineLabels ? STACKED_LINE_TOTAL_TOP_PADDING : defaultTopPadding;
  const baseConfig = {
    supportCSSTransform: true,
    data: data.length || lineData.length ? [data, lineData] : [emptyData, []],
    appendPadding: [topPadding, 0, 5, 0],
    xField: 'xAxisKey',
    yField: ['value', 'rightValue'],
    yAxis: {
      value: {
        min: _.isNumber(ydisplay.minValue) ? ydisplay.minValue : null,
        max: _.isNumber(ydisplay.maxValue) ? ydisplay.maxValue : null,
        title:
          ydisplay.showTitle && ydisplay.title
            ? {
                text: ydisplay.title,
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
        label: ydisplay.showDial
          ? {
              formatter: value => {
                if (leftAccumulatePerPile) {
                  return `${value}%`;
                }

                return value ? formatrChartAxisValue(Number(value), false, newYaxisList) : null;
              },
              style: {
                fill: isDark ? '#ffffffb0' : undefined,
              },
            }
          : null,
      },
      rightValue: {
        // min: rightMinValue > 0 ? 0 : rightMinValue,
        min: _.isNumber(rightYDisplay.minValue) ? rightYDisplay.minValue : null,
        max: _.isNumber(rightYDisplay.maxValue) ? rightYDisplay.maxValue : null,
        title:
          rightYDisplay.showTitle && rightYDisplay.title
            ? {
                text: rightYDisplay.title,
                style: {
                  fill: isDark ? '#ffffffb0' : undefined,
                },
              }
            : null,
        // grid: {
        //   line: {
        //     style: {
        //       lineDash: rightYDisplay.lineStyle === 1 ? [] : [4, 5]
        //     }
        //   }
        // },
        label: rightYDisplay.showDial
          ? {
              formatter: value => {
                if (accumulatePerPile) {
                  return `${value}%`;
                }

                return value ? formatrChartAxisValue(Number(value), false, newRightYaxisList) : null;
              },
              style: {
                fill: isDark ? '#ffffffb0' : undefined,
              },
            }
          : null,
      },
    },
    meta: {
      xAxisKey: {
        type: 'cat',
        ...(sortLineXAxis.length
          ? {
              values: sortLineXAxis,
            }
          : {}),
        formatter: value => getXAxisLabel(value, allData),
      },
      groupName: {
        ...getSeriesScale(map, data),
        formatter: value => formatControlInfo(value).name,
      },
      rightGroupName: {
        ...getSeriesScale(contrastMap, lineData, {
          seriesField: 'rightGroupName',
        }),
        formatter: value => formatControlInfo(value).name,
      },
    },
    tooltip: {
      title: formatterTooltipTitle(xaxes),
      ...(isLeftStackedLine
        ? { fields: ['xAxisKey', 'unstackedValue', 'groupName', 'rightValue', 'rightGroupName'] }
        : {}),
      formatter: data => {
        const { rightValue, groupName, rightGroupName } = data;
        const value = isLeftStackedLine ? data.unstackedValue : data.value;
        const { name, id } = formatControlInfo(groupName ?? rightGroupName);
        const leftControlId = isLeftStackedLine && splitId ? yaxisList[0]?.controlId : id;

        if (_.isNumber(value)) {
          if (leftAccumulatePerPile) {
            return { name, value: `${value}%` };
          }

          const { dot } =
            _.find(yaxisList, {
              controlId: leftControlId,
            }) || {};
          const labelValue = formatrChartValue(value, false, newYaxisList, value ? undefined : leftControlId);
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

        if (_.isNumber(rightValue)) {
          const { dot } =
            _.find(rightY.yaxisList, {
              controlId: id,
            }) || {};
          const labelValue = formatrChartValue(rightValue, false, newRightYaxisList, rightValue ? undefined : id);

          if (accumulatePerPile) {
            return {
              name,
              value: `${rightValue}%`,
            };
          }

          return {
            name,
            value: _.isNumber(rightValue)
              ? style.tooltipValueType
                ? labelValue
                : rightValue.toLocaleString('zh', {
                    minimumFractionDigits: dot,
                  })
              : '--',
          };
        }

        const { emptyShowType, dot } =
          _.find(yaxisList.concat(rightY.yaxisList), {
            controlId: rightGroupName ? id : leftControlId,
          }) || {};
        return {
          name,
          value: emptyShowType === 2 ? '--' : (0).toFixed(dot),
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
            formatter: value => {
              const name = getXAxisLabel(value, allData);
              return xaxes.particleSizeType === 6 && xaxes.showFormat === '0' ? _l('%0时', name) : name;
            },
            style: {
              fill: isDark ? '#ffffffb0' : undefined,
            },
          }
        : null,
      line: ydisplay.lineStyle === 1 ? {} : null,
    },
    legend: displaySetup.showLegend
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
    annotations: {
      value: [...countConfig, ...leftAuxiliaryLineConfig],
      rightValue: rightAuxiliaryLineConfig,
    },
  };

  if (yreportType === reportTypes.BarChart) {
    baseConfig.geometryOptions = [columnConfig, lineConfig];
  }

  if (yreportType === reportTypes.LineChart) {
    baseConfig.geometryOptions = [
      {
        ...lineConfig,
        seriesField: 'groupName',
        color: colors,
        label: showNumber ? getLineLabelConfig(false) : false,
        smooth: displaySetup.showChartType !== 0,
        area: displaySetup.showChartType === 2,
      },
      lineConfig,
    ];
  }

  baseConfig.tooltip = getGroupTooltip(baseConfig.tooltip, {
    direction: groupSortDirection,
    getSeriesKey: row => JSON.stringify([row.groupName, row.rightGroupName]),
    include: item => !_.has(item.data, 'rightValue'),
  });
  return baseConfig;
}
