export function addQuickFilterScope(filters, recordIds) {
  const scope = {
    controlId: 'rowid',
    dataType: 2,
    filterType: 2,
    spliceType: 1,
    dynamicSource: [],
    values: recordIds,
  };

  if (!filters.some(filter => filter.spliceType === 2)) return filters.concat(scope);

  // (A OR B) AND scope => (A AND scope) OR (B AND scope).
  // Keep the existing single group level supported by relation filters.
  return filters.flatMap(filter => {
    const conditions = filter.isGroup ? filter.groupFilters : [filter];
    const branches = conditions.some(condition => condition.spliceType === 2)
      ? conditions.map(condition => [condition])
      : [conditions];
    return branches.map(branch => ({
      isGroup: true,
      spliceType: 2,
      groupFilters: branch.map(condition => ({ ...condition, spliceType: 1 })).concat(scope),
    }));
  });
}
