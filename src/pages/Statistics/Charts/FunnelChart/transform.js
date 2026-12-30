import _ from 'lodash';

const moveEmptyCategoryToStart = (seriesList, isAccumulate, xaxisEmpty) => {
  const normalizedSeries = _.cloneDeep(seriesList);

  if (!xaxisEmpty) {
    return normalizedSeries;
  }

  normalizedSeries.forEach(series => {
    const emptyCategoryPoint = series.value.pop();

    if (!emptyCategoryPoint) {
      return;
    }

    if (isAccumulate && emptyCategoryPoint.x == '空') {
      emptyCategoryPoint.x = _l('全部');
    }

    series.value.unshift(emptyCategoryPoint);
  });

  return normalizedSeries;
};

const convertMetricsToCategories = seriesList => {
  const normalizedSeries = seriesList.map(series => ({
    ...series,
    value: series.value.map(metricPoint => ({
      ...metricPoint,
      x: series.key,
      originalX: series.c_id,
    })),
  }));

  if (!normalizedSeries.length) {
    return [];
  }

  return [
    {
      ...normalizedSeries[0],
      value: normalizedSeries.map(series => series.value[0]),
    },
  ];
};

const accumulateFromLastStage = seriesList => {
  seriesList.forEach(series => {
    for (let index = series.value.length - 2; index >= 0; index--) {
      series.value[index].v += series.value[index + 1].v;
    }
  });
};

/**
 * 将接口序列转换为漏斗图的 G2Plot 数据行。
 * id 是原始阶段值，name 是阶段展示文本，value 是阶段指标值；
 * groupName 用于区分对比序列，index 用于等高漏斗的阶段顺序。
 */
export const formatChartData = (
  seriesList,
  { isAccumulate, showOptionIds = [] },
  { controlId: xaxisControlId, xaxisEmpty },
  yaxisList,
) => {
  const sourceSeries = xaxisControlId ? seriesList : convertMetricsToCategories(seriesList);
  const normalizedSeries = moveEmptyCategoryToStart(sourceSeries, isAccumulate, xaxisEmpty);

  if (!normalizedSeries.length) {
    return [];
  }

  if (isAccumulate) {
    accumulateFromLastStage(normalizedSeries);
  }

  const result = [];
  const categoryPoints = normalizedSeries[0].value;

  categoryPoints.forEach((categoryPoint, index) => {
    const categoryLabel = categoryPoint.x;
    const yaxis = xaxisControlId ? {} : _.find(yaxisList, { controlId: categoryPoint.originalX }) || {};
    const displayCategory = yaxis.rename || categoryLabel;

    normalizedSeries.forEach(series => {
      const metricPoint = series.value.find(point => point.x === categoryLabel);

      if (!metricPoint) {
        return;
      }

      const { emptyShowType } = _.find(yaxisList, { controlId: series.c_id }) || yaxisList[0] || {};
      const shouldHideEmptyValue = !emptyShowType && !metricPoint.v;

      if (shouldHideEmptyValue) {
        return;
      }

      result.push({
        id: metricPoint.originalX,
        groupName: series.key,
        index: categoryPoints.length - index,
        value: metricPoint.v,
        name: displayCategory || _l('空'),
      });
    });
  });

  return showOptionIds.length ? result.filter(item => showOptionIds.includes(item.id)) : result;
};

export const mergeTimeComparisonData = (currentPeriodData, previousPeriodData, previousPeriodText) => {
  const referenceData = currentPeriodData.length > previousPeriodData.length ? currentPeriodData : previousPeriodData;
  const length = referenceData.length;
  const currentData = Array.from({ length }, (_, index) => {
    const item = currentPeriodData[index];

    return item
      ? { ...item, name: referenceData[index].name }
      : {
          groupName: referenceData[index].groupName,
          name: referenceData[index].name,
          value: 0,
        };
  });
  const comparisonData = Array.from({ length }, (_, index) => {
    const item = previousPeriodData[index];

    return item
      ? {
          ...item,
          groupName: previousPeriodText,
          originalName: item.name,
          isContrast: true,
          name: referenceData[index].name,
        }
      : {
          groupName: previousPeriodText,
          name: referenceData[index].name,
          value: 0,
        };
  });

  return currentData.concat(comparisonData);
};
