import { TinyColor } from '@ctrl/tinycolor';
import _ from 'lodash';
import { formatNumberValue, formatrChartValue, getStyleColor } from '../common';

export function formatProgressPercent(value, { ydot, roundType, dotFormat }) {
  const percent = value * 100;
  // 保持原有非有限数值的展示，避免舍入时被转换为 0 或补上小数位。
  if (!Number.isFinite(percent)) return `${percent}%`;

  const dot = ydot == null || ydot === '' ? 2 : Number(ydot);
  return `${formatNumberValue(percent, { dot, roundType, dotFormat })}%`;
}

export function getProgressChartOptions(props, { width, height }) {
  const { data, yAxis, controlMinAndMax, reportData, isDark } = props;
  const { yaxisList, displaySetup, style } = reportData;
  const { showChartType, showNumber, colorRules } = displaySetup;
  const showValueType = style.showValueType === 3 ? '13' : (style.showValueType ?? 1).toString();
  const size = Math.min(width, height);
  const percentValue = data.value / (data.targetValue || 1);
  const rule = _.get(colorRules[0], 'dataBarRule') || {};

  const titleFormatter = () => {
    let values = [];

    if (showValueType.includes('1')) {
      values.push(formatrChartValue(data.value, false, yaxisList, null, false));
    }

    if (showValueType.includes('2')) {
      values.push(formatProgressPercent(percentValue, yaxisList[0]));
    }

    if (showValueType.includes('3')) {
      values.push(formatrChartValue(data.targetValue || 0, false, yaxisList, null, false));
    }

    return `${values.join(' / ')}`;
  };

  const titleCustomHtml = container => {
    const title = titleFormatter();
    container.style.pointerEvents = 'auto';
    if (title) {
      container.setAttribute('title', title);
    } else {
      container.removeAttribute('title');
    }

    return title;
  };

  const getColor = () => {
    if (_.isEmpty(rule)) {
      return props.color;
    } else {
      const controlId = yAxis.controlId;
      const color = getStyleColor({
        value: data.value,
        controlMinAndMax,
        rule,
        controlId,
      });
      return color || props.color;
    }
  };

  const color = getColor();

  if (showChartType === 2) {
    const baseConfig = {
      padding: [10, 10, 10, 10],
      width: size,
      height: size,
      autoFit: false,
      percent: percentValue,
      color: [color || '#f1f1f1', color ? new TinyColor(color).setAlpha(0.3).toString() : '#f1f1f1'],
      innerRadius: 0.9,
      radius: 1,
      statistic: {
        title: showNumber
          ? {
              offsetY: 10,
              style: {
                color: isDark ? '#ffffffcc' : '#333',
                fontWeight: 'bold',
                fontSize: '20px',
                textAlign: 'center',
                whiteSpace: 'pre-wrap',
              },
              customHtml: titleCustomHtml,
            }
          : null,
        content: {
          offsetY: 5,
          style: {
            color: isDark ? '#ffffffcc' : '#333',
            fontSize: '13px',
            fontWeight: 400,
            opacity: 0.65,
          },
          formatter: () => yAxis.rename || yAxis.controlName,
        },
      },
    };
    return baseConfig;
  }

  if (showChartType === 3) {
    const baseConfig = {
      width: size,
      height: size,
      autoFit: false,
      percent: percentValue,
      outline: {
        border: 1,
        distance: 4,
        style: {
          stroke: color || '#f1f1f1',
        },
      },
      theme: {
        styleSheet: {
          brandColor: color || '#f1f1f1',
        },
      },
      wave: {
        length: 128,
      },
      statistic: {
        title: showNumber
          ? {
              offsetY: 10,
              style: {
                color: isDark ? '#ffffffcc' : '#151515',
                fontWeight: 'bold',
                fontSize: '20px',
                textAlign: 'center',
                textShadow: '#fff 1px 0 10px',
              },
              customHtml: titleCustomHtml,
            }
          : null,
        content: {
          style: {
            color: isDark ? '#ffffffcc' : '#151515',
            fontSize: '13px',
            fontWeight: 400,
            textShadow: '#fff 1px 0 10px',
          },
          formatter: () => yAxis.rename || yAxis.controlName,
        },
      },
    };
    return baseConfig;
  }

  const baseConfig = {
    padding: [0, 0, 0, 0],
    barWidthRatio: 1,
    height: 18,
    width: '100%',
    autoFit: true,
    percent: percentValue,
    color: [color || '#f1f1f1', color ? new TinyColor(color).setAlpha(0.3).toString() : '#f1f1f1'],
  };
  return baseConfig;
}
