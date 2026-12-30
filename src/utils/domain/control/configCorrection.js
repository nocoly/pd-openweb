const isRows = rows => Array.isArray(rows) && rows.every(row => row && typeof row === 'object' && !Array.isArray(row));

/** 返回历史异常控件配置需要修改的高级设置；正常配置返回 null。 */
export function getControlConfigCorrection(control = {}) {
  const setting = control.advancedSetting || {};

  if (control.type === 29 && typeof setting.filters === 'string' && setting.filters) {
    let filters;

    try {
      filters = JSON.parse(setting.filters);
    } catch {
      return null;
    }

    if (!Array.isArray(filters)) return null;

    let hasNull = false;
    const removeNullGroupFilters = items =>
      items.reduce((result, item) => {
        if (item === null) {
          hasNull = true;
          return result;
        }

        if (item && Array.isArray(item.groupFilters)) {
          result.push({ ...item, groupFilters: removeNullGroupFilters(item.groupFilters) });
        } else {
          result.push(item);
        }

        return result;
      }, []);

    const nextFilters = filters.map(item =>
      item && Array.isArray(item.groupFilters)
        ? { ...item, groupFilters: removeNullGroupFilters(item.groupFilters) }
        : item,
    );
    return hasNull ? { filters: JSON.stringify(nextFilters) } : null;
  }

  if (control.type !== 34 || setting.defaulttype !== '0' || !setting.defsource) return null;

  let source;

  try {
    source = JSON.parse(setting.defsource);
  } catch {
    source = null;
  }

  if (Array.isArray(source)) {
    if (!source.length) return null;

    const first = source[0];
    const isDefaultEntry = first && typeof first === 'object' && 'staticValue' in first;

    if (isDefaultEntry) {
      let rows = first.staticValue;

      if (typeof rows === 'string') {
        try {
          rows = JSON.parse(rows);
        } catch {
          rows = null;
        }
      }

      if (isRows(rows)) {
        return typeof first.staticValue === 'string'
          ? null
          : { defsource: JSON.stringify([{ ...first, staticValue: JSON.stringify(rows) }, ...source.slice(1)]) };
      }
    } else if (isRows(source)) {
      return {
        defsource: JSON.stringify([{ rcid: '', cid: '', staticValue: JSON.stringify(source), isAsync: false }]),
      };
    }
  }

  return { defsource: '', defaulttype: '' };
}
