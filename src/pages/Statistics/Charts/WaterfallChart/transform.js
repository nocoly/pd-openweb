// 接口已经完成分类排序及前/后 N 项过滤，按返回顺序累计展示项。
export const formatWaterfallData = (map, yaxisList = []) => {
  const metric = yaxisList[0];
  if (!metric || !Array.isArray(map)) return [];
  const series = map.find(item => item.c_id === metric.controlId) || map[0];
  if (!Array.isArray(series?.value)) return [];

  let cumulative = 0;
  return series.value.flatMap((point, index) => {
    const rawValue = point.v;
    const empty = rawValue == null || rawValue === '';
    const value = empty ? 0 : Number(rawValue);
    if (!Number.isFinite(value) || (!metric.emptyShowType && value === 0)) return [];
    const start = cumulative;
    cumulative += value;
    return [
      {
        categoryId: `waterfall-category-${index}`,
        originalId: point.originalX ?? point.x ?? '',
        name: point.x ?? '',
        controlId: metric.controlId,
        value,
        start,
        cumulative,
      },
    ];
  });
};
