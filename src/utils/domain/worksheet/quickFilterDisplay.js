export const QUICK_FILTER_INITIAL_ITEM_COUNT = 20;
export const QUICK_FILTER_MAX_ITEM_COUNT = 50;

/** 按快速筛选平铺的收起/展开状态截取可展示项。 */
export const getVisibleQuickFilterItems = (items = [], expanded = false) =>
  items.slice(0, expanded ? QUICK_FILTER_MAX_ITEM_COUNT : QUICK_FILTER_INITIAL_ITEM_COUNT);

export const hasMoreQuickFilterItems = (items = []) => items.length > QUICK_FILTER_INITIAL_ITEM_COUNT;
