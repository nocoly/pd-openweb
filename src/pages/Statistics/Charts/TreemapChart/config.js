export const getTreemapConfig = value => {
  const config = value && typeof value === 'object' ? value : {};
  return {
    mergeOther: config.mergeOther === true,
    otherName: typeof config.otherName === 'string' ? config.otherName : '',
  };
};

export const getTreemapShowCount = value =>
  Number.isFinite(value) ? Math.max(-1000, Math.min(1000, Math.trunc(value))) : 0;

export const canMergeTreemapOther = metric =>
  Boolean(
    metric &&
      metric.controlType !== 10000001 &&
      ([1, 5].includes(metric.normType) || (metric.controlId === 'record_count' && metric.normType == null)),
  );

export const normalizeTreemapReport = report => {
  const config = getTreemapConfig(report.treemap);
  const style = { ...report.style };
  delete style.treemap;
  return {
    ...report,
    split: {},
    displaySetup: {
      ...report.displaySetup,
      showXAxisCount: getTreemapShowCount(report.displaySetup?.showXAxisCount),
    },
    treemap: { ...config, mergeOther: config.mergeOther && canMergeTreemapOther(report.yaxisList?.[0]) },
    style,
  };
};
