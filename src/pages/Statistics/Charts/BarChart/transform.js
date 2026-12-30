import _ from 'lodash';
import { reportTypes } from 'src/utils/domain/statistics/reportTypes';
import { formatrChartValue } from '../common';

const getSeriesYAxis = (series, yaxisList) =>
  (series.c_id ? _.find(yaxisList, { controlId: series.c_id }) : yaxisList[0]) || {};

const getSeriesName = (series, yaxis, hasSplit) => (hasSplit ? series.key : yaxis.rename || series.key);

const getGroupName = (series, yaxis, hasSplit) =>
  `${getSeriesName(series, yaxis, hasSplit)}-md-${reportTypes.BarChart}-chart-${series.c_id || series.originalKey}`;

const findMetricPoint = (series, rawCategoryValue) => series.value.find(point => point.originalX === rawCategoryValue);

const formatDefaultData = (seriesList, yaxisList, hasSplit, hasXAxis) => {
  const result = [];
  const categoryPoints = seriesList[0].value;
  const showYAxisAsCategory = Boolean(yaxisList.length && !hasXAxis && !hasSplit);

  categoryPoints.forEach(categoryPoint => {
    const categoryLabel = categoryPoint.x;
    const rawCategoryValue = categoryPoint.originalX;

    seriesList.forEach(series => {
      const metricPoint = findMetricPoint(series, rawCategoryValue);

      if (!metricPoint || !series.originalKey) {
        return;
      }

      const yaxis = getSeriesYAxis(series, yaxisList);
      const { rename, emptyShowType } = yaxis;
      const shouldHideEmptyValue = !emptyShowType && !metricPoint.v;

      if (shouldHideEmptyValue) {
        return;
      }

      const metricValue = metricPoint.v || (emptyShowType ? 0 : null);
      const displayCategory =
        categoryLabel ||
        (!hasSplit && !hasXAxis
          ? showYAxisAsCategory
            ? rename || series.originalKey
            : series.originalKey
          : undefined);

      result.push({
        controlId: series.c_id,
        groupName: getGroupName(series, yaxis, hasSplit),
        groupKey: series.originalKey,
        value: metricValue,
        name: displayCategory,
        originalId: rawCategoryValue || (hasXAxis ? '' : categoryLabel || series.originalKey),
      });
    });
  });

  return result;
};

const formatSplitOnlyData = (seriesList, yaxisList) => {
  const result = [];

  yaxisList.forEach(yaxis => {
    seriesList.forEach(series => {
      const metricMap = series.value[0]?.m;

      result.push({
        groupName: `${series.key}-md-${reportTypes.BarChart}-chart-${series.originalKey}`,
        groupKey: series.originalKey,
        value: (metricMap && metricMap[yaxis.controlId]) || 0,
        name: yaxis.controlName,
        originalId: yaxis.controlName,
      });
    });
  });

  return result;
};

/**
 * 将接口序列转换为 G2Plot 数据行。
 * originalId 是原始横轴值，name 是横轴展示文本，value 是指标值；
 * groupKey 是原始分组值，groupName 是携带指标标识的图例字段。
 */
export const formatChartData = (seriesList, yaxisList, splitControlId, xaxesControlId) => {
  if (_.isEmpty(seriesList)) {
    return [];
  }

  const hasSplit = Boolean(splitControlId);
  const hasXAxis = Boolean(xaxesControlId);
  const isSplitOnly = !hasXAxis && hasSplit && yaxisList.length > 0;

  if (isSplitOnly && yaxisList.length > 1) {
    return formatSplitOnlyData(seriesList, yaxisList);
  }

  const result = formatDefaultData(seriesList, yaxisList, hasSplit, hasXAxis);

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

export const formatDataCount = (chartData, isVertical, newYaxisList) => {
  const groupedData = _.toArray(_.groupBy(chartData, 'originalId'));
  const showEmptyAsDash = newYaxisList.every(yaxis => yaxis.emptyShowType === 2);

  return groupedData.map(group => {
    const { originalId, name } = group[0];
    const count = group.reduce((total, item) => total + item.value, 0);
    const formattedValue = formatrChartValue(count, false, newYaxisList);
    const annotation = {
      type: 'text',
      position: {
        originalId,
        name,
        value: count,
      },
      content: showEmptyAsDash && !formattedValue ? '--' : formattedValue,
      style: {
        textAlign: 'center',
      },
    };

    if (isVertical) {
      annotation.offsetY = -15;
    } else {
      annotation.offsetX = 15;
    }

    return annotation;
  });
};

/**
 * 将同一横轴分类下的堆叠值按正负方向分别汇总，供坐标轴范围计算使用。
 */
export const formatStackedScaleData = chartData =>
  _.flatMap(_.toArray(_.groupBy(chartData, 'originalId')), group => {
    const stackedValues = group.reduce(
      (result, item) => {
        const value = Number(item.value);

        if (Number.isFinite(value)) {
          result[value >= 0 ? 'positive' : 'negative'] += value;
        }

        return result;
      },
      { negative: 0, positive: 0 },
    );

    return [{ value: stackedValues.negative }, { value: stackedValues.positive }];
  });
