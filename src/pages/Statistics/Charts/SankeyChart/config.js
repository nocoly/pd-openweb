const ratio = (value, fallback) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;

export const getSankeyStyle = value => ({
  nodeWidthRatio: ratio(value?.nodeWidthRatio, 0.008),
  nodePaddingRatio: ratio(value?.nodePaddingRatio, 0.01),
  categoryLabelPosition:
    value?.categoryLabelPosition === null ? null : value?.categoryLabelPosition === 'top' ? 'top' : 'bottom',
});

export const getSankeyLevels = report => report.sankey?.levels || report.levels || [];

export const normalizeSankeyReport = report => ({
  ...report,
  xaxes: {},
  split: {},
  yaxisList: report.yaxisList || [],
  formulas: report.formulas || [],
  sorts: report.sorts || [],
  summary: { type: 1, name: '', ...report.summary },
  style: { ...report.style, sankey: getSankeyStyle(report.style?.sankey) },
  displaySetup: {
    showNumber: true,
    showDimension: true,
    showRowList: false,
    ...report.displaySetup,
    showControlIds: report.displaySetup?.showControlIds || [],
    xdisplay: {},
    ydisplay: { ...report.displaySetup?.ydisplay },
    percent: { ...report.displaySetup?.percent, enable: false },
    showXAxisCount: 0,
    contrastType: 0,
    contrast: false,
  },
});

export const getSankeyAxisId = axis =>
  axis.particleSizeType ? `${axis.controlId}-${axis.particleSizeType}` : axis.controlId;

export const getSankeySortIds = report => [
  ...getSankeyLevels(report).map(getSankeyAxisId),
  ...(report.yaxisList || []).map(axis => axis.controlId),
];

// 保留各层独立排序以及数值排序；删除维度或修改粒度时清理失效的键。
export const filterSankeySorts = (report, sorts = report.sorts || []) => {
  const ids = new Set(getSankeySortIds(report));
  const levels = getSankeyLevels(report);
  return sorts.flatMap(sort => {
    const key = Object.keys(sort)[0];
    const axis = levels.find(level => level.controlId === key);
    const id = axis ? getSankeyAxisId(axis) : key;
    return ids.has(id) && (sort[key] || Array.isArray(sort[key])) ? [{ [id]: sort[key] }] : [];
  });
};
