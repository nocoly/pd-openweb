/**
 * 将接口序列转换为排行图数据。
 * originalX 是联动筛选使用的原始分类值，name 是展示文本；
 * 每个指标以自身 controlId 作为动态字段。
 */
export const formatTopChartData = seriesList => {
  if (!Array.isArray(seriesList) || !seriesList.length) {
    return [];
  }

  const categoryPoints = seriesList[0]?.value || [];

  return categoryPoints.map((categoryPoint, index) => {
    const metricValues = {};

    seriesList.forEach(series => {
      if (series && Array.isArray(series.value) && series.value[index] !== undefined) {
        metricValues[series.c_id] = series.value[index].v;
      }
    });

    return {
      name: categoryPoint.x,
      originalX: categoryPoint.originalX,
      ...metricValues,
    };
  });
};
