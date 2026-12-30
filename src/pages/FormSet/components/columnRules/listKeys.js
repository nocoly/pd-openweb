export function createRuleItemKeys() {
  const keys = new WeakMap();
  let nextKey = 0;

  const getKey = item => {
    if (!keys.has(item)) keys.set(item, ++nextKey);
    return keys.get(item);
  };

  return {
    getKey,
    preserveKey(previousItem, nextItem) {
      keys.set(nextItem, getKey(previousItem));
      return nextItem;
    },
  };
}

const filterGroupKeys = createRuleItemKeys();

export const getFilterGroupKey = filterGroupKeys.getKey;
