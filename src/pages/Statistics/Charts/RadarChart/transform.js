import _ from 'lodash';
import { reportTypes } from 'src/utils/domain/statistics/reportTypes';

const getSeriesYAxis = (series, yaxisList) =>
  (series.c_id ? _.find(yaxisList, { controlId: series.c_id }) : yaxisList[0]) || {};

const clampMetricValue = (metricValue, minValue, maxValue) => {
  if (_.isNumber(minValue) && metricValue < minValue) {
    return minValue;
  }

  if (_.isNumber(maxValue) && metricValue > maxValue) {
    return maxValue;
  }

  return metricValue;
};

const formatDefaultData = (seriesList, yaxisList, hasSplit, hasXAxis, minValue, maxValue) => {
  const result = [];
  const categoryPoints = seriesList[0].value;

  categoryPoints.forEach(categoryPoint => {
    const categoryLabel = categoryPoint.x;
    const rawCategoryValue = categoryPoint.originalX;

    seriesList.forEach((series, index) => {
      const metricPoint = series.value.find(point => point.x === categoryLabel);

      if (!metricPoint) {
        return;
      }

      const yaxis = getSeriesYAxis(series, yaxisList);
      const { rename, emptyShowType } = yaxis;
      const shouldHideEmptyValue = !emptyShowType && !metricPoint.v;

      if (shouldHideEmptyValue) {
        return;
      }

      const originalMetricValue = metricPoint.v;
      const metricValue = clampMetricValue(originalMetricValue, minValue, maxValue);
      const seriesName = hasSplit ? series.key : rename || series.key;

      result.push({
        groupName: `${seriesName}-md-${reportTypes.RadarChart}-chart-${series.c_id || index}`,
        groupKey: series.originalKey,
        value: metricValue || (emptyShowType ? 0 : null),
        originalValue: originalMetricValue,
        name: categoryLabel || (!hasSplit && !hasXAxis ? series.originalKey : undefined),
        originalId: rawCategoryValue || categoryLabel || series.originalKey,
      });
    });
  });

  return result;
};

const formatSplitOnlyData = (seriesList, yaxisList, minValue, maxValue) => {
  const result = [];

  yaxisList.forEach(yaxis => {
    seriesList.forEach(series => {
      const originalMetricValue = series.value[0].m[yaxis.controlId];

      result.push({
        groupName: series.key,
        groupKey: series.originalKey,
        value: clampMetricValue(originalMetricValue, minValue, maxValue),
        originalValue: originalMetricValue,
        name: yaxis.controlName,
        originalId: yaxis.controlName,
      });
    });
  });

  return result;
};

/**
 * 将接口序列转换为雷达图的 G2Plot 数据行。
 * originalId 是原始维度值，name 是维度展示文本，value 是裁剪后的指标值；
 * originalValue 保留真实指标值，供 tooltip 等展示场景使用。
 */
export const formatChartData = (seriesList, yaxisList, splitControlId, xaxesControlId, minValue, maxValue) => {
  if (!seriesList.length) {
    return [];
  }

  const hasSplit = Boolean(splitControlId);
  const hasXAxis = Boolean(xaxesControlId);
  const isSplitOnly = !hasXAxis && hasSplit && yaxisList.length > 0;

  if (isSplitOnly && yaxisList.length > 1) {
    return formatSplitOnlyData(seriesList, yaxisList, minValue, maxValue);
  }

  const result = formatDefaultData(seriesList, yaxisList, hasSplit, hasXAxis, minValue, maxValue);

  if (isSplitOnly) {
    const [yaxis] = yaxisList;
    return result.map(item => ({
      ...item,
      name: yaxis.controlName,
      originalId: '',
    }));
  }

  return result;
};
