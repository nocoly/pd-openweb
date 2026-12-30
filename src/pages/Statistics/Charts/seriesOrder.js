/**
 * 按接口序列顺序设置分类度量，只保留实际绘图的系列。
 * 使用原始分组值匹配；未匹配的旧数据保留首次出现顺序，避免丢失系列。
 */
export const getSeriesScale = (seriesList, chartData, { keyField = 'groupKey', seriesField = 'groupName' } = {}) => {
  if (!Array.isArray(seriesList) || !Array.isArray(chartData) || !chartData.length) {
    return {};
  }

  const valuesByKey = new Map();
  const presentValues = new Set();

  chartData.forEach(item => {
    const value = item[seriesField];

    if (value === undefined || value === null) {
      return;
    }

    const key = item[keyField];

    if (!valuesByKey.has(key)) {
      valuesByKey.set(key, new Set());
    }

    valuesByKey.get(key).add(value);
    presentValues.add(value);
  });

  const orderedValues = new Set();

  seriesList.forEach(series => {
    valuesByKey.get(series.originalKey)?.forEach(value => orderedValues.add(value));
  });
  presentValues.forEach(value => orderedValues.add(value));

  return orderedValues.size ? { type: 'cat', values: Array.from(orderedValues) } : {};
};
