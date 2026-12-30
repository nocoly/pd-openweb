export const WATERFALL_TOTAL = 'waterfall-total';

export const getWaterfallStyle = (style = {}) => ({
  showTotal: style?.showTotal !== false,
  totalName: typeof style?.totalName === 'string' ? style.totalName.trim() : '',
});

export const getWaterfallTotalName = style => getWaterfallStyle(style).totalName || _l('累计值');

export const getWaterfallLegendNames = report => {
  const metric = report.yaxisList?.[0];
  const name = metric?.rename || metric?.controlName || _l('数值');
  return [_l('%0增加值', name), _l('%0减少值', name), getWaterfallTotalName(report.style)];
};
