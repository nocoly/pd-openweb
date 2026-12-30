import { TinyColor } from '@ctrl/tinycolor';
import _ from 'lodash';
import { toFixed } from 'src/utils/domain/control/number';
import { formatrChartValue, formatYaxisList, getChartColors, getLegendType, getStyleColor } from '../common';
import { formatChartData, mergeTimeComparisonData } from './transform';

const getControlMinAndMax = (yaxisList, data) => {
  const result = {};

  const get = () => {
    let values = [];

    for (let i = 0; i < data.length; i++) {
      values.push(data[i].value);
    }

    const min = _.min(values) || 0;
    const max = _.max(values);
    return {
      min,
      max,
      center: (max + min) / 2,
    };
  };

  yaxisList.forEach(item => {
    result[item.controlId] = get();
  });
  return result;
};

export function getFunnelChartOptions(props, { library }) {
  const { themeColor, projectId, customPageConfig = {}, reportData, linkageMatch, isThumbnail, layoutType } = props;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light', widgetBgColor } = customPageConfig;
  const { map, contrastMap, displaySetup, yaxisList, xaxes } = reportData;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? {
          ...styleConfig,
          ...chartColor,
        }
      : styleConfig;
  const isMobile = props.isMobile || layoutType === 'mobile';
  const data = formatChartData(map, displaySetup, xaxes, yaxisList);
  const { position } = getLegendType(displaySetup.legendType);
  const newYaxisList = formatYaxisList(data, yaxisList);
  const colors = getChartColors(style, themeColor, projectId);
  const rule = _.get(displaySetup.colorRules[0], 'dataBarRule') || {};
  const isRuleColor = !_.isEmpty(rule);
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

  const baseConfig = {
    supportCSSTransform: true,
    appendPadding: displaySetup.showChartType === 2 ? [50, 0, 50, 0] : [0, 150, 0, 150],
    xField: 'name',
    yField: style.funnelCurvature === 1 ? 'index' : 'value',
    meta: {
      name: {
        type: 'cat',
      },
    },
    tooltip: {
      formatter: item => {
        if (style.funnelCurvature == 1) {
          item.value = _.find(data, {
            index: item.index,
          }).value;
        }

        const { name, value } = item;
        const { dot } = yaxisList[0] || {};
        const labelValue = formatrChartValue(value, false, newYaxisList);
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
    isTransposed: displaySetup.showChartType === 2,
    shape: style.funnelShape,
    theme: {
      background: isDark || widgetBgColor === 'transparent' ? widgetBgColor : '#ffffffcc',
    },
    color: ({ name }) => {
      const index = _.findIndex(data, {
        name,
      });
      const { id, value } =
        _.find(data, {
          name,
        }) || {};
      let color = colors[index % colors.length];

      if (isRuleColor) {
        color = getRuleColor(value);
      }

      if (!_.isEmpty(linkageMatch)) {
        if (linkageMatch.value === id) {
          return color;
        } else {
          return new TinyColor(color).setAlpha(0.3).toRgbString();
        }
      }

      return color;
    },
    legend: displaySetup.showLegend
      ? {
          position: position == 'top-left' ? 'top' : position,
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
    conversionTag: (isMobile ? (displaySetup.mobileShowNumber ?? displaySetup.showNumber) : displaySetup.showNumber)
      ? {
          formatter: (data, list) => {
            const { CONVERSATION_FIELD } = library.Funnel;
            let percentage = 0;

            if (displaySetup.isAccumulate) {
              const currentValue = data.value;
              const lastValue = list[0].value;
              percentage = (currentValue / lastValue) * 100;
              // percentage = data[PERCENT_FIELD] * 100;
            } else {
              if (data[CONVERSATION_FIELD][0] === 0) {
                percentage = 0;
              } else {
                const currentValue = data.value;
                const currentIndex = _.findIndex(list, {
                  id: data.id,
                });
                const lastValue = _.get(list[currentIndex - 1], 'value') || 0;
                percentage = (currentValue / lastValue) * 100;
                // percentage = (data[CONVERSATION_FIELD][1] / data[CONVERSATION_FIELD][0]) * 100;
              }
            }

            const conversionText = style.funnelConversionText || _l('转化率');
            return conversionText + `${toFixed(percentage, 2)}%`;
          },
          style: {
            fill: isDark ? '#ffffffb0' : undefined,
          },
        }
      : false,
    label: {
      callback: (xField, yField) => {
        if (style.funnelCurvature == 1) {
          yField = _.find(data, {
            index: yField,
          }).value;
        }

        return {
          content: `${xField} ${formatrChartValue(yField, false, newYaxisList)}`,
        };
      },
      layout: [
        {
          type: 'adjust-color',
        },
      ],
    },
  };

  if (_.isEmpty(contrastMap)) {
    baseConfig.data = data;
  } else {
    const contrastData = formatChartData(contrastMap, displaySetup, xaxes, yaxisList);
    const newData = mergeTimeComparisonData(data, contrastData, _l('上一期'));
    baseConfig.compareField = 'groupName';
    baseConfig.data = newData;
  }

  return baseConfig;
}
