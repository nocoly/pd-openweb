import _ from 'lodash';
import { WIDGETS_TO_API_TYPE_ENUM } from 'src/utils/domain/control/widgetTypes';
import { FILTER_CONDITION_TYPE } from './filterConstants';

/** 将快速筛选等级值归一化为字符串集合。 */
export function formatQuickFilterScoreValues(values = []) {
  return (_.isArray(values) ? values : [])
    .filter(value => value !== undefined && value !== null && value !== '')
    .map(String);
}

/** 为动态联动提供等级集合，比较模式从单值生成。 */
export function getQuickFilterScoreValues(condition = {}) {
  return [FILTER_CONDITION_TYPE.GTE, FILTER_CONDITION_TYPE.LTE].includes(Number(condition.filterType))
    ? formatQuickFilterScoreValues([condition.value])
    : formatQuickFilterScoreValues(condition.values);
}

/** 将快速筛选条件转换为控件值。 */
export function formatQuickFilterValueToControlValue(type, condition) {
  if (type === WIDGETS_TO_API_TYPE_ENUM.SCORE) {
    const scoreValues = getQuickFilterScoreValues(condition);
    return scoreValues.length === 1 ? scoreValues[0] : '';
  }

  if (
    _.includes(
      [
        WIDGETS_TO_API_TYPE_ENUM.TEXT, // 文本
        WIDGETS_TO_API_TYPE_ENUM.TELEPHONE, // 电话号码
        WIDGETS_TO_API_TYPE_ENUM.MOBILE_PHONE, // 手机号码
        WIDGETS_TO_API_TYPE_ENUM.EMAIL, // 邮件地址
        WIDGETS_TO_API_TYPE_ENUM.CRED, // 证件
        WIDGETS_TO_API_TYPE_ENUM.CONCATENATE, // 文本组合
        WIDGETS_TO_API_TYPE_ENUM.AUTO_ID, // 自动编号
        WIDGETS_TO_API_TYPE_ENUM.SEARCH, // API查询
      ],
      type,
    )
  ) {
    return (_.get(condition, 'values') || [])[0];
  }

  if (
    _.includes(
      [
        WIDGETS_TO_API_TYPE_ENUM.NUMBER, // 数值
        WIDGETS_TO_API_TYPE_ENUM.MONEY, // 金额
        WIDGETS_TO_API_TYPE_ENUM.FORMULA_NUMBER, // 公式
        WIDGETS_TO_API_TYPE_ENUM.SWITCH, // 检查框
      ],
      type,
    )
  ) {
    return _.get(condition, 'value');
  }

  if (
    _.includes(
      [
        WIDGETS_TO_API_TYPE_ENUM.RELATE_SHEET, // 关联
        WIDGETS_TO_API_TYPE_ENUM.CASCADER, // 级联
      ],
      type,
    )
  ) {
    return JSON.stringify(
      (_.get(condition, 'values') || []).map(row => ({
        sid: row.rowid,
      })),
    );
  }

  if (
    _.includes(
      [
        WIDGETS_TO_API_TYPE_ENUM.FLAT_MENU, // 单选
        WIDGETS_TO_API_TYPE_ENUM.MULTI_SELECT, // 多选
        WIDGETS_TO_API_TYPE_ENUM.DROP_DOWN, // 下拉
        WIDGETS_TO_API_TYPE_ENUM.USER_PICKER, // 成员
        WIDGETS_TO_API_TYPE_ENUM.DEPARTMENT, // 部门
        WIDGETS_TO_API_TYPE_ENUM.ORG_ROLE, // 组织角色
        WIDGETS_TO_API_TYPE_ENUM.AREA_PROVINCE, // 地区 省
        WIDGETS_TO_API_TYPE_ENUM.AREA_CITY, // 地区 省-市
        WIDGETS_TO_API_TYPE_ENUM.AREA_COUNTY, // 地区 省-市-县
      ],
      type,
    )
  ) {
    return JSON.stringify(_.get(condition, 'values') || []);
  }

  if (
    _.includes(
      [
        WIDGETS_TO_API_TYPE_ENUM.DATE, // 日期  * 类型无法转换成控件值
        WIDGETS_TO_API_TYPE_ENUM.DATE_TIME, // 日期时间 * 类型无法转换成控件值
        WIDGETS_TO_API_TYPE_ENUM.TIME, //  时间 * 类型无法转换成控件值
      ],
      type,
    )
  ) {
    return;
  }

  return;
}

/** 获取快速筛选使用的实际控件类型。 */
export function getType(control) {
  let { type } = control;

  if (type === WIDGETS_TO_API_TYPE_ENUM.SHEET_FIELD && control) {
    type = control.sourceControlType || -10000;
  }

  if (type === WIDGETS_TO_API_TYPE_ENUM.SUBTOTAL && control) {
    type = control.enumDefault2 || 6;
  }

  if (type === WIDGETS_TO_API_TYPE_ENUM.SEARCH) {
    type = WIDGETS_TO_API_TYPE_ENUM.TEXT;
  }

  if (type === WIDGETS_TO_API_TYPE_ENUM.FORMULA_FUNC) {
    type = control.enumDefault2;
  }

  return type;
}

/** 判断快速筛选条件是否具有有效值。 */
export function validate(condition) {
  let dataType = getType({ type: condition.dataType });

  if (dataType === WIDGETS_TO_API_TYPE_ENUM.ATTACHMENT) {
    return _.includes([FILTER_CONDITION_TYPE.ISNULL, FILTER_CONDITION_TYPE.HASVALUE], condition.filterType);
  }

  if (dataType === WIDGETS_TO_API_TYPE_ENUM.SCORE) {
    if ([FILTER_CONDITION_TYPE.GTE, FILTER_CONDITION_TYPE.LTE].includes(condition.filterType)) {
      return (
        condition.value !== '' &&
        condition.value != null &&
        Number.isFinite(Number(condition.value)) &&
        Number(condition.value) > 0
      );
    }

    return (
      condition.filterType === FILTER_CONDITION_TYPE.EQ &&
      condition.values &&
      condition.values.filter(_.identity).length
    );
  }

  if (
    _.includes(
      [
        WIDGETS_TO_API_TYPE_ENUM.TEXT, // 文本
        WIDGETS_TO_API_TYPE_ENUM.RICH_TEXT, // 富文本
        WIDGETS_TO_API_TYPE_ENUM.TELEPHONE, // 电话号码
        WIDGETS_TO_API_TYPE_ENUM.MOBILE_PHONE, // 手机号码
        WIDGETS_TO_API_TYPE_ENUM.EMAIL, // 邮件地址
        WIDGETS_TO_API_TYPE_ENUM.CRED, // 证件
        WIDGETS_TO_API_TYPE_ENUM.CONCATENATE, // 文本组合
        WIDGETS_TO_API_TYPE_ENUM.AUTO_ID, // 自动编号
        WIDGETS_TO_API_TYPE_ENUM.RELATE_SHEET, // 关联
        WIDGETS_TO_API_TYPE_ENUM.CASCADER, // 级联
        WIDGETS_TO_API_TYPE_ENUM.FLAT_MENU, // 单选
        WIDGETS_TO_API_TYPE_ENUM.MULTI_SELECT, // 多选
        WIDGETS_TO_API_TYPE_ENUM.DROP_DOWN, // 下拉
        WIDGETS_TO_API_TYPE_ENUM.USER_PICKER, // 成员
        WIDGETS_TO_API_TYPE_ENUM.DEPARTMENT, // 成员
        WIDGETS_TO_API_TYPE_ENUM.ORG_ROLE, // 组织角色
        WIDGETS_TO_API_TYPE_ENUM.AREA_PROVINCE, // 地区 省
        WIDGETS_TO_API_TYPE_ENUM.AREA_CITY, // 地区 省-市
        WIDGETS_TO_API_TYPE_ENUM.AREA_COUNTY, // 地区 省-市-县
      ],
      dataType,
    )
  ) {
    return condition.values && condition.values.filter(_.identity).length;
  }

  if (
    _.includes(
      [
        WIDGETS_TO_API_TYPE_ENUM.NUMBER, // 数值
        WIDGETS_TO_API_TYPE_ENUM.MONEY, // 金额
        WIDGETS_TO_API_TYPE_ENUM.FORMULA_NUMBER, // 公式
      ],
      dataType,
    )
  ) {
    const isNumberStr = value => {
      return value !== '' && typeof +value === 'number' && !isNaN(+value);
    };

    return condition.filterType === FILTER_CONDITION_TYPE.BETWEEN
      ? isNumberStr(condition.minValue) || isNumberStr(condition.maxValue)
      : isNumberStr(condition.value);
  }

  if (
    _.includes(
      [
        WIDGETS_TO_API_TYPE_ENUM.SWITCH, // 检查框
      ],
      dataType,
    )
  ) {
    return _.includes([FILTER_CONDITION_TYPE.NE, FILTER_CONDITION_TYPE.EQ], condition.filterType);
  }

  if (
    _.includes(
      [
        WIDGETS_TO_API_TYPE_ENUM.DATE, // 日期
        WIDGETS_TO_API_TYPE_ENUM.DATE_TIME, // 日期时间
        WIDGETS_TO_API_TYPE_ENUM.TIME, // 时间
      ],
      dataType,
    )
  ) {
    if (condition.dateRange === 18 && condition.filterType === FILTER_CONDITION_TYPE.DATE_BETWEEN) {
      return !!condition.minValue && !!condition.maxValue;
    } else if (condition.dateRange === 18) {
      return !_.isUndefined(condition.value) && condition.value !== '';
    } else {
      return !!condition.dateRange;
    }
  }

  return false;
}
