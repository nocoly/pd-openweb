/** H5 快筛平铺收起时的展示项数，超出走「更多」，上限与 PC 一致（QUICK_FILTER_MAX_ITEM_COUNT）。 */
export const QUICK_FILTER_TILE_ITEM_COUNT = 10;

export function getNextOptionValues(selected = [], key, multiple) {
  if (key === 'isEmpty') {
    return selected.length === 1 && selected[0] === key ? [] : ['isEmpty'];
  }

  const values = selected.filter(value => value !== 'isEmpty');
  if (values.includes(key)) return values.filter(value => value !== key);
  return multiple ? [...new Set([...values, key])] : [key];
}
