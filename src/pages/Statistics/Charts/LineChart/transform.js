import _ from 'lodash';
import { toFixed } from 'src/utils/domain/control/number';
import { reportTypes } from 'src/utils/domain/statistics/reportTypes';

const getSeriesYAxis = (series, yaxisList) =>
  (series.c_id ? _.find(yaxisList, { controlId: series.c_id }) : yaxisList[0]) || {};

const findMetricPoint = (series, rawCategoryValue) => series.value.find(point => point.originalX === rawCategoryValue);

const accumulateSeriesValues = seriesList => {
  seriesList.forEach(series => {
    series.value.forEach((metricPoint, index) => {
      const previousPoint = series.value[index - 1];
      metricPoint.v += previousPoint ? previousPoint.v : 0;
    });
  });
};

const accumulateSeriesPercentages = (seriesList, yaxisList) => {
  const { ydot = 2 } = yaxisList[0];

  seriesList.forEach(series => {
    const total = series.value.reduce((sum, metricPoint) => sum + (metricPoint.v || 0), 0);

    series.value.forEach((metricPoint, index) => {
      const previousPoint = series.value[index - 1];
      metricPoint.accumulatedValue = metricPoint.v + (previousPoint ? previousPoint.accumulatedValue : 0);
      const percentage = (metricPoint.accumulatedValue / total) * 100;
      metricPoint.v = Number(toFixed(percentage, Number.isInteger(percentage) ? 0 : ydot));
    });
  });
};

const stackSeriesValues = (seriesList, rawCategoryValue) => {
  seriesList.forEach((series, index) => {
    if (!index) {
      return;
    }

    const metricPoint = findMetricPoint(series, rawCategoryValue);
    const previousMetricPoint = findMetricPoint(seriesList[index - 1], rawCategoryValue);

    if (metricPoint) {
      metricPoint.v += previousMetricPoint?.v ?? 0;
    }
  });
};

/**
 * 将接口序列转换为折线图的 G2Plot 数据行。
 * originalId 是原始横轴值，name 是横轴展示文本，value 是绘图值；
 * groupKey 是原始分组值，groupName 是携带指标标识的图例字段。
 */
export const formatChartData = (
  seriesList,
  yaxisList,
  { isPile, isAccumulate, accumulatePerPile, includeUnstackedValue },
  splitControlId,
) => {
  if (_.isEmpty(seriesList)) {
    return [];
  }

  const normalizedSeries = _.cloneDeep(seriesList);

  if (isAccumulate) {
    accumulateSeriesValues(normalizedSeries);
  }

  if (accumulatePerPile) {
    accumulateSeriesPercentages(normalizedSeries, yaxisList);
  }

  const keepUnstackedValue = isPile && includeUnstackedValue;

  if (keepUnstackedValue) {
    normalizedSeries.forEach(series => {
      series.value.forEach(point => {
        point.unstackedValue = point.v ?? null;
      });
    });
  }

  const result = [];
  const categoryPoints = normalizedSeries[0].value;

  categoryPoints.forEach(categoryPoint => {
    const rawCategoryValue = categoryPoint.originalX;
    const categoryLabel = categoryPoint.x;

    if (isPile) {
      stackSeriesValues(normalizedSeries, rawCategoryValue);
    }

    normalizedSeries.forEach((series, index) => {
      const metricPoint = findMetricPoint(series, rawCategoryValue);

      if (!metricPoint || !series.originalKey) {
        return;
      }

      const yaxis = getSeriesYAxis(series, yaxisList);
      const { rename, emptyShowType } = yaxis;
      const shouldHideEmptyValue = !emptyShowType && metricPoint.v === null;

      if (shouldHideEmptyValue) {
        return;
      }

      const seriesName = splitControlId ? series.key : rename || series.key;
      const metricValue = metricPoint.v || (emptyShowType ? 0 : null);

      result.push({
        controlId: series.c_id,
        groupName: `${seriesName}-md-${reportTypes.LineChart}-chart-${series.c_id || index}`,
        groupKey: series.originalKey,
        value: metricValue,
        ...(keepUnstackedValue ? { unstackedValue: metricPoint.unstackedValue } : {}),
        name: categoryLabel,
        originalId: rawCategoryValue || categoryLabel,
      });
    });
  });

  return result;
};

export const alignTimeComparisonData = (currentPeriodData, previousPeriodData) => {
  const referenceData = currentPeriodData.length > previousPeriodData.length ? currentPeriodData : previousPeriodData;
  const alignPeriod = (periodData, isContrast = false) =>
    periodData.map((item, index) => ({
      ...item,
      originalName: item.originalId,
      originalId: referenceData[index].originalId,
      ...(isContrast ? { isContrast: true } : {}),
    }));
  const currentData = alignPeriod(currentPeriodData);
  const comparisonData = alignPeriod(previousPeriodData, true);

  return {
    chartData: currentData.concat(comparisonData),
    currentData,
    comparisonData,
  };
};

export const mergeCategoryComparisonData = (currentPeriodData, previousPeriodData) => {
  const longData = currentPeriodData.length >= previousPeriodData.length ? currentPeriodData : previousPeriodData;
  const shortData = currentPeriodData.length < previousPeriodData.length ? currentPeriodData : previousPeriodData;
  const matchedData = _.flatten(
    longData.map(item => {
      const matchedItem = _.find(shortData, { originalId: item.originalId });
      return currentPeriodData.length >= previousPeriodData.length ? [item, matchedItem] : [matchedItem, item];
    }),
  ).filter(Boolean);
  const unmatchedData = shortData.filter(item => !_.find(matchedData, { originalId: item.originalId }));

  return unmatchedData.concat(matchedData);
};
