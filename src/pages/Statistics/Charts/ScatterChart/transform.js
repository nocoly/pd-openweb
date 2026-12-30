import _ from 'lodash';

const findMetricPoint = (series, rawCategoryValue) => series.value.find(point => point.originalX === rawCategoryValue);

/**
 * 将接口序列转换为散点图数据。
 * originalId 是原始分类值，name 是分类展示文本；指标值以 controlId 为动态字段，
 * 存在分组时再以 splitControlId 为动态字段保存原始分组值。
 */
export const formatChartData = (seriesList, splitControlId) => {
  if (_.isEmpty(seriesList)) {
    return [];
  }

  const result = [];
  const categoryPoints = seriesList[0].value;

  categoryPoints.forEach(categoryPoint => {
    const rawCategoryValue = categoryPoint.originalX;
    const categoryLabel = categoryPoint.x;

    if (splitControlId) {
      seriesList.forEach(series => {
        const metricPoint = findMetricPoint(series, rawCategoryValue);

        if (metricPoint) {
          result.push({
            name: categoryLabel,
            originalId: rawCategoryValue,
            [splitControlId]: series.originalKey,
            ...metricPoint.m,
          });
        }
      });
      return;
    }

    const metricValues = {};
    seriesList.forEach(series => {
      const metricPoint = findMetricPoint(series, rawCategoryValue);

      if (metricPoint) {
        metricValues[series.c_id] = metricPoint.v;
      }
    });
    result.push({
      name: categoryLabel,
      originalId: rawCategoryValue,
      ...metricValues,
    });
  });

  return result;
};

export const getControlRanges = (yaxisList, chartData) => {
  const result = {};

  yaxisList.forEach(yaxis => {
    const values = chartData.filter(item => yaxis.controlId in item).map(item => item[yaxis.controlId]);
    const min = _.min(values) || 0;
    const max = _.max(values);

    result[yaxis.controlId] = {
      min,
      max,
      center: (max + min) / 2,
    };
  });

  return result;
};

export const getRangeMidpoint = values => {
  const min = _.min(values);
  const max = _.max(values);

  return (min + max) / 2;
};
