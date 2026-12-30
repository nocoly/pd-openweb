import { generate } from '@ant-design/colors';
import _ from 'lodash';
import { formatrChartValue, formatYaxisList, getChartColors, getControlMinAndMax, getStyleColor } from '../common';
import { formatCountryData, getCountryView } from './transform';

export const getColorLevels = (reportData, data, color) => {
  const sort = _.get(reportData.sorts?.[0], reportData.yaxisList[0].controlId);
  const maxLevel = Math.max(0, ...data.map(item => item.colorLavel));
  const palette = generate(color)
    .filter((_, index) => [0, 2, 4, 6, 7, 9].includes(index))
    .slice(0, maxLevel);
  return sort === 2 ? palette.reverse() : palette;
};

export const getCountryOptions = (props, getPalette) => {
  const { themeColor, projectId, customPageConfig = {}, reportData, isThumbnail } = props;
  const { country, displaySetup = {}, map = [], yaxisList, locationMap = {} } = reportData;
  const { colorRules = [] } = displaySetup;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light' } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? { ...styleConfig, ...chartColor }
      : styleConfig;
  const data = formatCountryData(map);
  const rule = colorRules[0]?.dataBarRule || {};
  const isRuleColor = !_.isEmpty(rule);
  const controlMinAndMax = isRuleColor
    ? getControlMinAndMax(
        yaxisList,
        data.map(item => ({ ...item, controlId: yaxisList[0].controlId })),
      )
    : {};
  const newYaxisList = formatYaxisList(data, yaxisList);
  const isBubbleStyle = displaySetup.showChartType === 2;
  const colors = getChartColors(style, themeColor, projectId);
  const palette = getColorLevels(reportData, data, colors[0]);
  const theme = getComputedStyle(document.documentElement);
  const config = {
    map: {
      type: 'map',
      style: 'blank',
      center: [120.19382669582967, 30.258134],
      zoom: 3,
      minZoom: 1,
      pitch: 0,
    },
    source: {
      data: data,
      joinBy: {
        sourceField: 'code',
        geoField: 'adcode',
      },
    },
    autoFit: true,
    drill: {
      steps: ['province', 'city'],
      triggerUp: null,
      triggerDown: null,
      onUp: (from, to, callback) => {
        callback();
      },
    },
    chinaBorder: {
      national: false,
      dispute: false,
      coast: { opacity: 0, width: 0 },
      hkm: false,
    },
    style: {
      opacity: 1,
      stroke: theme.getPropertyValue('--color-border-tertiary').trim(),
      lineWidth: 0.6,
      lineOpacity: 1,
    },
    label: {
      visible: true,
      field: 'name',
      style: {
        fill: theme.getPropertyValue('--color-text-primary').trim(),
        opacity: 0.8,
        fontSize: 10,
        stroke: theme.getPropertyValue('--color-background-primary').trim(),
        strokeWidth: 1,
        textAllowOverlap: false,
        padding: [5, 5],
      },
    },
    state: {
      active: {
        stroke: theme.getPropertyValue(isDark ? '--color-text-inverse' : '--color-text-primary').trim(),
        lineWidth: 1,
      },
    },
    tooltip: {
      customTitle: data => {
        const { name, value } = data;
        return _.escape('value' in data ? `${name}: ${formatrChartValue(value, false, newYaxisList)}` : name);
      },
    },
    zoom: false,
    legend: false,
  };

  if (window.platformENV?.isOverseas || window.platformENV?.isLocal) {
    config.geoArea = {
      url: location.origin + '/staticfiles/choroplethData',
      type: 'topojson',
    };
  }

  if (isBubbleStyle) {
    config.color = isDark ? 'transparent' : theme.getPropertyValue('--color-border-tertiary').trim();
    config.style.stroke = theme.getPropertyValue('--color-background-primary').trim();
    config.dotLayerConfig = getDotLayerOptions({ data, locationMap }, colors[0]);
  } else {
    if (isRuleColor) {
      config.color = {
        field: 'value',
        value: data => {
          const { value } = data;
          const color = getStyleColor({
            value,
            controlMinAndMax,
            rule,
            controlId: yaxisList[0].controlId,
          });
          return color;
        },
        scale: { type: 'quantile' },
      };
    } else {
      config.color = {
        field: 'colorLavel',
        value: data => {
          const { colorLavel } = data;
          const colorLavels = getPalette?.() || palette;
          return colorLavel ? colorLavels[colorLavel - 1] : undefined;
        },
        scale: { type: 'quantile' },
      };
    }
  }

  config.viewLevel = getCountryView(country);
  return { config, data, colors, palette };
};

export const getDotLayerOptions = ({ data, locationMap = {} }, color) => {
  return {
    zIndex: 0,
    source: {
      data: data.map(item => {
        const [lng, lat] = (locationMap[item.originalCode || item.code] || '').split(',');
        return {
          name: item.name,
          value: item.value,
          colorLavel: item.colorLavel,
          lng,
          lat,
        };
      }),
      parser: { type: 'json', x: 'lng', y: 'lat' },
    },
    size: {
      field: 'colorLavel',
      value: ({ colorLavel }) => {
        return colorLavel ? colorLavel * 5 : 0;
      },
    },
    color: color,
  };
};
