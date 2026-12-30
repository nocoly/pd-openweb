import { getRoseConfig } from './config';

export const ROSE_SHAPE_NAME = 'hap-rose-sector';

export const formatChartData = reportData => {
  const { map = [], yaxisList = [], split = {}, xaxes = {}, valueMap = {} } = reportData;
  const metric = yaxisList[0] || {};
  const hasSplit = Boolean(split.controlId);
  const rows = [];

  (map || []).forEach(series => {
    (series.value || []).forEach(point => {
      const originalValue = point.v;
      if ((originalValue == null || originalValue === 0) && metric.emptyShowType === 0) return;
      if (originalValue != null && !Number.isFinite(originalValue)) return;

      const originalId = String(point.originalX ?? point.x ?? '');
      const groupKey = series.originalKey ?? series.key ?? '';
      const seriesId = hasSplit ? String(groupKey) : originalId;
      rows.push({
        originalId,
        name: point.x ?? '',
        groupKey,
        groupName: hasSplit ? series.key : point.x,
        seriesId,
        controlId: metric.controlId,
        originalValue,
        value: originalValue ?? 0,
      });
    });
  });

  // 选项无记录时仍保留后端提供的分类，使用原始选项 ID 参与颜色和联动匹配。
  if (!rows.length && xaxes.emptyType) {
    Object.entries(valueMap?.[xaxes.controlId] || {}).forEach(([originalId, name]) => {
      rows.push({ originalId, name, seriesId: originalId, groupName: name, value: 0, originalValue: null });
    });
  }

  return rows;
};

export const getRoseScale = (data, value, isStack = false) => {
  const config = getRoseConfig(value);
  const totals = new Map();
  let maximum = 0;
  data.forEach(row => {
    const total = isStack ? (totals.get(row.originalId) || 0) + Math.max(0, row.value) : row.value;
    totals.set(row.originalId, total);
    maximum = Math.max(maximum, total);
  });
  const min = config.axisMin ?? 0;
  const max = config.axisMax ?? Math.max(maximum, min + 1);
  return {
    min,
    max,
    nice: false,
    ticks: Array.from(
      { length: config.axisTickCount },
      (_, index) => min + ((max - min) * index) / (config.axisTickCount - 1),
    ),
  };
};

export const applyRoseGroupSize = ({ chart, options }) => {
  if (!options.isGroup) return;

  const { xField, seriesField } = options;
  const geometry = chart.geometries.find(item => item.type === 'interval');
  let previousData;
  let groups;

  geometry.size(xField, category => {
    // 图例筛选后按当前可见系列重算，不能沿用全图的系列总数。
    const data = geometry.getData();

    if (data !== previousData) {
      previousData = data;
      groups = new Map();
      data.forEach(row => {
        if (!groups.has(row[xField])) groups.set(row[xField], new Set());
        groups.get(row[xField]).add(row[seriesField]);
      });
    }

    const categories = geometry.getXScale().values;
    // 单分类的 dodge 坐标可能超出分类度量的反向映射范围。
    const count = groups.get(categories.length === 1 ? categories[0] : category).size;
    const coordinate = geometry.getCoordinate();
    const circumference = (coordinate.endAngle - coordinate.startAngle) * coordinate.getRadius();
    return (circumference * geometry.theme.roseWidthRatio) / categories.length / count;
  });
  // 分类仅用于宽度映射，图例仍由分组系列提供。
  if (options.legend !== false) chart.legend(xField, false);
};

// 在极坐标转换前裁剪径向坐标，堆叠总长也受上下限约束，原始数据不变。
export const clipRosePoints = points =>
  points.map(point => ({
    ...point,
    y: Math.min(1, Math.max(0, point.y)),
  }));

export const registerRoseShape = G2 => {
  const factory = G2.getShapeFactory('interval');
  const rectangle = factory.getShape('rect');
  G2.registerShape('interval', ROSE_SHAPE_NAME, {
    draw(config, container) {
      return rectangle.draw.call(this, { ...config, points: clipRosePoints(config.points) }, container);
    },
    getMarker: rectangle.getMarker,
  });
  return ROSE_SHAPE_NAME;
};
