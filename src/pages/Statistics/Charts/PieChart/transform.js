/**
 * 将横轴分类点转换为饼图数据。
 * originalId 是联动筛选使用的原始分类值，name 是展示文本；
 * value 使用绝对值绘图，originalValue 保留真实指标值。
 */
export const formatChartData = (categoryPoints = []) =>
  categoryPoints
    .map(categoryPoint => ({
      name: categoryPoint.x,
      originalId: categoryPoint.originalX,
      value: Math.abs(categoryPoint.v),
      originalValue: categoryPoint.v,
    }))
    .filter(item => item.originalValue);

/** 无横轴时，将每个指标转换成一个饼图分类。 */
export const formatChartMap = (seriesList = [], yaxisList) =>
  seriesList.map(series => {
    const yaxis = yaxisList.find(item => item.controlId === series.c_id) || {};
    const originalMetricValue = series.value[0].v;

    return {
      name: yaxis.rename || yaxis.controlName,
      originalId: series.c_id,
      value: Math.abs(originalMetricValue),
      originalValue: originalMetricValue,
    };
  });
