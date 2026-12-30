import _ from 'lodash';

const sortedGeometries = new WeakSet();
const boundCharts = new WeakSet();

function syncInteractionOrder(view) {
  view.geometries.forEach(geometry => {
    if (sortedGeometries.has(geometry)) {
      geometry.elements.sort((a, b) => a.getModel().points[0].x - b.getModel().points[0].x);
    }
  });
  view.views.forEach(syncInteractionOrder);
}

export function getGroupSortDirection({ sorts, xaxes = {}, split = {}, yaxisList = [], displaySetup = {} }) {
  if (
    !xaxes.controlId ||
    !split.controlId ||
    yaxisList.length !== 1 ||
    displaySetup.isPile ||
    displaySetup.isPerPile ||
    !Array.isArray(sorts)
  ) {
    return 0;
  }

  const { controlId } = yaxisList[0];
  const xaxisSortId = xaxes.particleSizeType ? `${xaxes.controlId}-${xaxes.particleSizeType}` : xaxes.controlId;
  // 横轴与指标使用同一字段时，接口按横轴、指标的顺序分别保存两个排序项（含 0 占位）。
  const metricSorts = sorts.filter(item => _.has(item, controlId));
  const direction = metricSorts[xaxisSortId === controlId ? 1 : 0]?.[controlId];
  return direction === 1 || direction === 2 ? direction : 0;
}

function compareValues(a, b, direction) {
  const difference = (a ?? 0) - (b ?? 0);
  return direction === 1 ? difference : -difference;
}

export function getGroupTooltip(tooltip, { direction, getSeriesKey, valueField = 'value', include = () => true }) {
  if (!direction) return { ...tooltip, customItems: items => items };

  return {
    ...tooltip,
    // G2 按名称、颜色、展示值和标题去重。同名系列可能同色同值，先按系列标识区分，再还原展示名。
    formatter: row => {
      const item = tooltip.formatter(row);
      return { ...item, name: getSeriesKey(row), displayName: item.name };
    },
    customItems: items => {
      const sorted = items
        .filter(include)
        .sort((a, b) => compareValues(a.data[valueField], b.data[valueField], direction));
      let index = 0;
      // 双轴图只重排左轴柱子，右轴折线保留原位置。
      return items.map(item => {
        const entry = include(item) ? sorted[index++] : item;
        return _.has(entry, 'displayName') ? { ...entry, name: entry.displayName } : entry;
      });
    },
  };
}

// 只调整分类内各系列的位置，颜色、图例、提示与点击仍使用原始系列。
export function applyGroupSort(
  view,
  { direction, categoryField, valueField, seriesField, widthRatio, marginRatio = 0.5 },
) {
  if (!direction) return;

  const geometry = view.geometries.find(item => item.type === 'interval');
  let previousData;
  let positions;

  // G2 的 active-region 按元素遍历顺序合并边界；位置调整后需同步元素顺序，
  // 否则背景范围会被后遍历的短边界截断。系列度量保持不变，浮层由 customItems 单独排序。
  const chart = view.parent || view;
  sortedGeometries.add(geometry);
  if (!boundCharts.has(chart)) {
    // 双轴图会在首次绘制中再次 render；每次 paint 后同步，覆盖内外层绘制和筛选重绘。
    chart.on('afterpaint', () => syncInteractionOrder(chart));
    boundCharts.add(chart);
  }

  geometry.adjust({
    type: 'dodge',
    dodgeBy: seriesField,
    marginRatio,
    customOffset: (datum, { pre, next }) => {
      // geometry 的数据已应用图例和滑块筛选；筛选或更新后重新计算组内名次。
      const data = geometry.getData();

      if (data !== previousData) {
        previousData = data;
        positions = new Map();
        const categoryScale = geometry.getXScale();
        data.forEach(row => {
          const category = categoryScale.translate(row[categoryField]);
          if (!positions.has(category)) positions.set(category, []);
          positions.get(category).push(row);
        });
        positions.forEach((rows, category) => {
          rows.sort((a, b) => compareValues(a[valueField], b[valueField], direction));
          positions.set(category, new Map(rows.map((row, index) => [row[seriesField], index])));
        });
      }

      const group = positions.get(datum[categoryField]);
      const index = group.get(datum[seriesField]);
      // 沿用 G2 dodge 的默认宽度和间距公式，仅替换柱子在当前分类中的名次。
      const width = ((next - pre) * (widthRatio || geometry.theme.columnWidthRatio)) / group.size;
      return (pre + next) / 2 + (index - (group.size - 1) / 2) * width * (1 + marginRatio);
    },
  });
}
