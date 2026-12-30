import _ from 'lodash';
import DataFormat from 'src/components/Form/core/DataFormat';
import { checkRulesErrorOfRow } from 'src/components/Form/core/formUtils/checkRulesError';
import { formatDepartmentDisplayValue } from 'src/utils/domain/control/department';
import { getSelectedOptions } from 'src/utils/domain/control/optionSelection';
import { controlState } from 'src/utils/domain/control/state';
import { checkCellIsEmpty, getControlCompareValue } from 'src/utils/domain/control/value';
import { WIDGETS_TO_API_TYPE_ENUM } from 'src/utils/domain/control/widgetTypes';
import { filterEmptyChildTableRows } from 'src/utils/domain/worksheet/childTable';
import { FORM_ERROR_TYPE, FORM_ERROR_TYPE_TEXT, FROM } from '../../../core/config';
import { checkRuleLocked } from '../../../core/formUtils';
import { checkValueByFilterRegex } from '../../../core/formUtils';

/**
 * 记录数据格式化为 关联表控件数据格式
 * @param  {} controls
 * @param  {} data
 */

export function getSubListError({ rows, rules }, controls = [], showControls = [], from = 3, masterData) {
  const result = {};

  try {
    filterEmptyChildTableRows(rows).forEach(async row => {
      const rulesResult = checkRulesErrorOfRow({
        from,
        rules,
        controls: controls.filter(
          c =>
            _.find(showControls, id => id === c.controlId) ||
            _.find(rules, rule => JSON.stringify(rule.filters).indexOf(c.controlId) > -1),
        ),
        row,
      });
      const rulesErrors = rulesResult.errors;
      const controldata = rulesResult.formData.filter(
        c => _.find(showControls, id => id === c.controlId) && controlState(c).visible && controlState(c).editable,
      );
      const isLock = checkRuleLocked(
        rules,
        rulesResult.formData.filter(c => _.find(showControls, id => id === c.controlId) && controlState(c).visible),
        row.rowid,
      );

      if (isLock) {
        return;
      }

      const formdata = new DataFormat({
        data: controldata.map(c => ({ ...c, isSubList: true })),
        from: FROM.NEWRECORD,
        masterData,
      });
      let errorItems = formdata.getErrorControls();
      rulesErrors.forEach(errorItem => {
        if (_.includes(showControls, errorItem.controlId)) {
          result[row.rowid + '-' + errorItem.controlId] = errorItem.errorMessage;
        }
      });
      errorItems.forEach(errorItem => {
        const errorControl = _.find(controldata, c => c.controlId === errorItem.controlId);
        result[row.rowid + '-' + errorItem.controlId] =
          errorItem.errorType === FORM_ERROR_TYPE.CUSTOM
            ? checkValueByFilterRegex(errorControl, _.get(errorControl, 'value'), controldata)
            : typeof FORM_ERROR_TYPE_TEXT[errorItem.errorType] === 'string'
              ? FORM_ERROR_TYPE_TEXT[errorItem.errorType]
              : FORM_ERROR_TYPE_TEXT[errorItem.errorType](errorControl);
      });
    });
    const uniqueControls = controls.filter(
      c => _.find(showControls, id => id === c.controlId) && (c.unique || c.uniqueInRecord),
    );
    uniqueControls.forEach(c => {
      const hadValueRows = rows.filter(
        row =>
          typeof row[c.controlId] !== 'undefined' &&
          !checkCellIsEmpty(row[c.controlId]) &&
          !row[c.controlId].startsWith('deleteRowIds'),
      );
      const uniqueValueRows = _.uniqBy(hadValueRows, row => getControlCompareValue(c, row[c.controlId]));

      if (hadValueRows.length !== uniqueValueRows.length) {
        const duplicateValueRows = hadValueRows.filter(vr => !_.find(uniqueValueRows, r => r.rowid === vr.rowid));
        duplicateValueRows.forEach(row => {
          const sameValueRows = hadValueRows.filter(
            r => getControlCompareValue(c, r[c.controlId]) === getControlCompareValue(c, row[c.controlId]),
          );

          if (sameValueRows.length > 1) {
            sameValueRows.forEach(r => {
              result[r.rowid + '-' + c.controlId] = FORM_ERROR_TYPE_TEXT.UNIQUE(c, true);
            });
          }
        });
      }
    });
    return result;
  } catch (err) {
    alert(_l('失败'), 3);
    console.log(err);
    throw err;
  }
}

function getCellDisplayContent({ type, options, advancedSetting = {} }, value) {
  if (![10, 26, 27, 48].includes(type)) return { texts: [value] };

  const parsed = safeParse(value, 'array');
  const selected = Array.isArray(parsed) ? parsed : [];
  const items = selected.filter(_.isPlainObject);
  let labels;

  if (type === 10) {
    const keys = selected.filter(key => typeof key === 'string');
    const otherText = keys.find(key => key.startsWith('other:'))?.slice(6);
    labels = getSelectedOptions(options, keys, { advancedSetting }).map(option =>
      option.key === 'other' ? otherText || option.value : option.value,
    );
  } else if (type === 26) {
    labels = items.map(item => item.fullname || item.name || '');
  } else if (type === 27) {
    labels = formatDepartmentDisplayValue(items, advancedSetting || {}).map(item =>
      item.deleteCount > 1 ? `${item.departmentName} ${item.deleteCount}` : item.departmentName,
    );
  } else {
    labels = items.map(item => item.organizeName || _l('已删除'));
  }

  // 标签左右留白 16px；成员另需头像和姓名间距，总计 35px。标签间距为 4px。
  const tagPadding = type === 26 ? 35 : 16;
  return { texts: labels, padding: labels.length * tagPadding + Math.max(0, labels.length - 1) * 4 };
}

export const addWidthToColumns = (columns, dataSource) => {
  const measuredColumns = [];
  const newColumns = columns.map(col => {
    if (_.includes(['select', 'delete'], col.controlId)) return col;

    const control =
      col.type === 30
        ? { ...col, type: col.sourceControlType, advancedSetting: _.get(col, 'sourceControl.advancedSetting') }
        : col;

    // 标签、地区、等级、检查项、富文本、签名、条码及查询按钮等非纯文字单值不参与测量。
    const isFixedWidth =
      [9, 11, 19, 23, 24, 28, 36, 41, 42, 47, 49, 50].includes(control.type) ||
      ([26, 27, 48].includes(control.type) && control.enumDefault !== 1) ||
      ([29, 51].includes(control.type) && control.enumDefault === 1);

    if (isFixedWidth) {
      return { ...col, width: 200 };
    }

    const isMultipleSelection =
      control.type === 10 || ([26, 27, 48].includes(control.type) && control.enumDefault === 1);
    const column = { ...col };
    measuredColumns.push({
      column,
      control,
      maxWidth: control.type === 14 || isMultipleSelection ? 320 : 200,
    });
    return column;
  });

  if (!measuredColumns.length) return newColumns;

  // 创建一个隐藏的 div 用来计算文字宽度
  const wrapper = document.createElement('div');
  wrapper.style.position = 'absolute';
  wrapper.style.visibility = 'hidden';
  wrapper.style.whiteSpace = 'nowrap';
  wrapper.style.fontSize = '16px';
  document.body.appendChild(wrapper);

  const MIN_WIDTH = 80;
  const PADDING = 20; // 左右各 10
  const TOLERANCE = 10; // 预留10像素容错，避免计算误差
  const textWidths = new Map();

  // 同一批先写入全部测量节点，再统一读取宽度，避免每个单元格触发同步布局。
  const measureWidths = contents => {
    const pending = new Map();

    const collectText = value => {
      const text = String(value ?? '');

      if (!textWidths.has(text) && !pending.has(text)) {
        const node = document.createElement('div');
        node.style.fontSize = '1em';
        node.style.width = 'max-content';
        node.innerText = text;
        wrapper.appendChild(node);
        pending.set(text, node);
      }
    };

    contents.forEach(({ texts }) => texts.forEach(collectText));
    pending.forEach((node, text) => textWidths.set(text, node.offsetWidth));
    pending.forEach(node => wrapper.removeChild(node));
    return contents.map(({ texts, padding = 0 }) =>
      texts.reduce((width, value) => width + textWidths.get(String(value ?? '')), padding),
    );
  };

  try {
    const titleWidths = measureWidths(measuredColumns.map(({ column }) => ({ texts: [column.controlName] })));
    measuredColumns.forEach((item, index) => {
      item.column.width = _.clamp(titleWidths[index] + PADDING + TOLERANCE, MIN_WIDTH, item.maxWidth);
    });

    // 每行合并一次测量；达到宽度上限的列不再解析、测量后续数据。
    for (const row of dataSource) {
      const activeColumns = measuredColumns.filter(({ column, maxWidth }) => column.width < maxWidth);
      if (!activeColumns.length) break;
      const widths = measureWidths(
        activeColumns.map(({ column, control }) => getCellDisplayContent(control, row[column.controlId])),
      );
      activeColumns.forEach(({ column, maxWidth }, index) => {
        column.width = Math.max(column.width, Math.min(widths[index] + PADDING + TOLERANCE, maxWidth));
      });
    }

    return newColumns;
  } finally {
    document.body.removeChild(wrapper);
  }
};

// 关联类型字段的 dataType 列表，其 values 可能包含对象格式，需转换为纯 ID
const RELATION_FILTER_TYPES = [
  WIDGETS_TO_API_TYPE_ENUM.USER_PICKER,
  WIDGETS_TO_API_TYPE_ENUM.DEPARTMENT,
  WIDGETS_TO_API_TYPE_ENUM.RELATE_SHEET,
  WIDGETS_TO_API_TYPE_ENUM.CASCADER,
  WIDGETS_TO_API_TYPE_ENUM.AREA_PROVINCE,
  WIDGETS_TO_API_TYPE_ENUM.AREA_CITY,
  WIDGETS_TO_API_TYPE_ENUM.AREA_COUNTY,
  WIDGETS_TO_API_TYPE_ENUM.ORG_ROLE,
];

function normalizeSDKFilterValueItem(v) {
  if (typeof v === 'object' && v !== null) {
    return v.accountId || v.id || v.departmentId || v.organizeId || v.rowid;
  }

  if (typeof v === 'string' && v.startsWith('{')) {
    const parsed = safeParse(v);

    if (parsed && typeof parsed === 'object') {
      return parsed.id || parsed.accountId;
    }
  }

  return v;
}

// 将单条 SDK 筛选条件规范化为与 PC 端 formatConditionForSave 输出一致的格式
function normalizeSDKCondition(fc) {
  const result = {
    controlId: fc.controlId,
    dataType: fc.dataType,
    spliceType: fc.spliceType || 1,
    filterType: fc.filterType,
    dateRange: fc.dateRange,
    dateRangeType: fc.dateRangeType,
    maxValue: fc.maxValue,
    minValue: fc.minValue,
    isDynamicsource: fc.isDynamicsource,
    dynamicSource: fc.dynamicSource || [],
    value: fc.value,
    values: fc.values || [],
  };

  Object.keys(result).forEach(k => result[k] === undefined && delete result[k]);

  // SDK 会传空字符串，PC 端不传此字段时直接省略
  if (result.maxValue === '') delete result.maxValue;
  if (result.minValue === '') delete result.minValue;

  // 日期/日期时间字段（type 15/16）指定日期时间（dateRange=18）场景：
  // SDK 使用 filterType=17（DATEENUM）+ dateRangeType=3（DAY），
  // PC 使用 filterType=37（DATE_EQ）+ dateRangeType=1（MINUTE），需对齐
  if (_.includes([15, 16], result.dataType) && result.filterType === 17 && result.dateRange === 18) {
    result.filterType = 37;
    result.dateRangeType = 1;
  }

  if (_.includes(RELATION_FILTER_TYPES, result.dataType) && result.values && result.values.length) {
    result.values = result.values.map(normalizeSDKFilterValueItem).filter(Boolean);
  }

  return result;
}

// SDK 返回扁平条件数组，API 要求分组格式 [{isGroup: true, groupFilters: [...]}]，此函数完成转换并规范化字段
export function normalizeSDKFilterControls(filterControls) {
  if (!filterControls || !filterControls.length) return filterControls;

  if (filterControls.some(fc => fc.isGroup && fc.groupFilters)) {
    return filterControls.map(fc => {
      if (fc.isGroup && fc.groupFilters) {
        return { ...fc, groupFilters: fc.groupFilters.map(normalizeSDKCondition) };
      }

      return normalizeSDKCondition(fc);
    });
  }

  const normalizedConditions = filterControls.map(normalizeSDKCondition);
  const spliceType = (normalizedConditions[0] && normalizedConditions[0].spliceType) || 1;

  return [{ isGroup: true, spliceType, groupFilters: normalizedConditions }];
}

export function getTableScrollers(root) {
  const scrollers = Array.from(root?.querySelectorAll('.hap-table-body, .hap-table-content') || []);

  return {
    horizontalScroller: scrollers.find(scroller => scroller.scrollWidth > scroller.clientWidth),
    verticalScroller: scrollers.find(scroller => scroller.scrollHeight > scroller.clientHeight),
  };
}

export function getTableBodyHeight(root) {
  if (!root?.clientHeight) return 0;

  const headerHeight = root.querySelector('.hap-table-thead')?.offsetHeight || 40;
  const table = root.querySelector('.hap-table');
  const tableStyle = table ? window.getComputedStyle(table) : {};
  const borderHeight = (parseFloat(tableStyle.borderTopWidth) || 0) + (parseFloat(tableStyle.borderBottomWidth) || 0);

  return Math.max(root.clientHeight - headerHeight - borderHeight, 0);
}
