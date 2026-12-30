const STATIC_ONLY_DYNAMIC_IDS = {
  3: ['user-self'],
  5: ['user-self'],
  26: ['user-self'],
  27: ['user-departments'],
  48: ['user-role'],
};

const getStaticValueData = value => {
  if (typeof value !== 'string') return value;
  const parsedValue = safeParse(value);
  const isEmptyFallback =
    parsedValue == null ||
    (typeof parsedValue === 'object' && !Array.isArray(parsedValue) && !Object.keys(parsedValue).length);
  return isEmptyFallback ? value : parsedValue;
};

const includesDynamicId = (value, dynamicIds) => {
  if (Array.isArray(value)) return value.some(item => includesDynamicId(item, dynamicIds));
  if (value && typeof value === 'object') {
    return Object.values(value).some(item => includesDynamicId(item, dynamicIds));
  }

  return dynamicIds.includes(value);
};

const isStaticDefaultValue = (item, type) => {
  if (!item || typeof item !== 'object' || item.cid || item.rcid || item.isAsync === true) return false;
  if ([15, 16, 46].includes(type) && (item.staticValue === '2' || item.time === 'current')) return false;

  const dynamicIds = STATIC_ONLY_DYNAMIC_IDS[type] || [];

  return (
    !dynamicIds.length ||
    (!dynamicIds.includes(item.staticValue) && !includesDynamicId(getStaticValueData(item.staticValue), dynamicIds))
  );
};

export const sanitizeStaticDefsource = (defsource, type) => {
  const values = Array.isArray(defsource) ? defsource : safeParse(defsource, 'array');
  if (!Array.isArray(values)) return '';

  const staticValues = values.filter(item => isStaticDefaultValue(item, type));

  return staticValues.length ? JSON.stringify(staticValues) : '';
};
