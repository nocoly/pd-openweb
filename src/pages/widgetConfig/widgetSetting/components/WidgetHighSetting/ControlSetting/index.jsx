import React, { Fragment } from 'react';
import _ from 'lodash';
import { Checkbox, Tooltip } from 'ming-ui/antd-components';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import AttachmentConfig from './AttachmentConfig';
import CascaderConfig from './CascaderConfig';
import DateConfig from './DateConfig';
import DropConfig from './DropConfig';
import FormulaDateConfig from './FormulaDateConfig';
import NumberConfig from './NumberConfig';
import RelateConfig from './RelateConfig';
import RelateSearchConfig from './RelateSearchConfig';
import RoleConfig from './RoleConfig';
import ScoreConfig from './ScoreConfig';
import SubListConfig from './SubListConfig';
import TelConfig from './TelConfig';
import TimeConfig from './TimeConfig';
import TimeZoneConfig from './TimeZoneConfig';

const TYPE_TO_COMP = {
  3: TelConfig,
  6: NumberConfig,
  14: AttachmentConfig,
  15: DateConfig,
  16: DateConfig,
  28: ScoreConfig,
  29: RelateConfig,
  31: NumberConfig,
  34: SubListConfig,
  35: CascaderConfig,
  37: NumberConfig,
  38: FormulaDateConfig,
  46: TimeConfig,
  48: RoleConfig,
  51: RelateSearchConfig,
};

export default function WidgetConfig(props) {
  const { data, onChange, from, capabilities, getCheckboxStatus } = props;
  const { type, enumDefault, enumDefault2, strDefault } = data;
  const { uselast, allowcustom, checkusertype, usetimezone = '0' } = getAdvanceSetting(data);
  const has = capability => !capabilities || capabilities.includes(capability);
  const getState = (capability, isChecked) =>
    getCheckboxStatus ? getCheckboxStatus(capability, isChecked) : { checked: isChecked(data), indeterminate: false };
  const handleCheckboxChange = (capability, checked, getNextData) =>
    onChange(getNextData(checked), capability, getCheckboxStatus ? { sourceData: getNextData(!checked) } : undefined);

  const renderCheckbox = ({ capability, isChecked, children, className, disabled, onCheckedChange }) => {
    if (!has(capability)) return null;

    const status = getState(capability, isChecked);
    return (
      <div className={className || 'labelWrap'}>
        <Checkbox
          checked={status.checked}
          disabled={disabled}
          indeterminate={status.indeterminate}
          onChange={event => onCheckedChange(event.target.checked)}
          size="small"
        >
          {children}
        </Checkbox>
      </div>
    );
  };

  // 文本、文本组合
  if (_.includes([2, 30, 32, 33], type) || (type === 53 && enumDefault2 === 2)) {
    return (
      <Fragment>
        {_.includes([2, 32, 53], type) &&
          renderCheckbox({
            capability: 'analysislink',
            isChecked: control => getAdvanceSetting(control).analysislink === '1',
            onCheckedChange: checked =>
              handleCheckboxChange('analysislink', checked, value =>
                handleAdvancedSettingChange(data, { analysislink: String(+value) }),
              ),
            children: <span>{_l('解析链接')}</span>,
          })}
        {!(type === 2 && enumDefault === 3) &&
          renderCheckbox({
            capability: 'sorttype',
            isChecked: control => (getAdvanceSetting(control).sorttype || 'zh') === 'zh',
            onCheckedChange: checked =>
              handleCheckboxChange('sorttype', checked, value =>
                handleAdvancedSettingChange(data, { sorttype: value ? 'zh' : 'en' }),
              ),
            children: (
              <Fragment>
                <span>{_l('支持拼音排序')}</span>
                <Tooltip
                  placement="bottom"
                  title={_l(
                    '勾选后，中文可按拼音A-Z进行排序。注意，勾选了支持拼音排序时排序索引不生效。如无需要，建议不勾选。',
                  )}
                >
                  <i className="icon icon-help textTertiary Font16"></i>
                </Tooltip>
              </Fragment>
            ),
          })}

        {type === 32 && <TimeZoneConfig {...props} />}
        {type === 33 && has('usetimezone') && (
          <div className="labelWrap">
            <Checkbox
              checked={usetimezone === '1'}
              onChange={event =>
                onChange(
                  handleAdvancedSettingChange(data, {
                    usetimezone: !event.target.checked ? '0' : '1',
                  }),
                  'usetimezone',
                )
              }
              size="small"
            >
              <span>{_l('按应用时区拼接')}</span>
              <Tooltip
                placement="bottom"
                title={_l('勾选后，当编号规则含时间相关字段时，对应的时间将按照应用时区显示。')}
              >
                <i className="icon icon-help textTertiary Font16"></i>
              </Tooltip>
            </Checkbox>
          </div>
        )}
      </Fragment>
    );
  }

  // 选项
  if (_.includes([9, 10, 11], type)) {
    return <DropConfig {...props} />;
  }

  // 定位
  if (type === 40) {
    return (
      <Fragment>
        {renderCheckbox({
          capability: 'locationMap',
          isChecked: control => Boolean(control.enumDefault),
          onCheckedChange: checked => handleCheckboxChange('locationMap', checked, value => ({ enumDefault: +value })),
          children: _l('显示地图'),
        })}
        {(strDefault || '00')[0] !== '1' && (
          <Fragment>
            {renderCheckbox({
              capability: 'locationCoordinate',
              isChecked: control => getAdvanceSetting(control).showxy === '1',
              onCheckedChange: checked =>
                handleCheckboxChange('locationCoordinate', checked, value =>
                  handleAdvancedSettingChange(data, { showxy: String(+value) }),
                ),
              children: _l('显示经纬度'),
            })}
            {has('locationAllowCustom') && (
              <div className="labelWrap">
                <Checkbox
                  checked={allowcustom === '1'}
                  onChange={event =>
                    onChange(
                      handleAdvancedSettingChange(data, { allowcustom: String(+event.target.checked) }),
                      'locationAllowCustom',
                    )
                  }
                  size="small"
                >
                  {_l('允许输入自定义位置')}
                </Checkbox>
              </div>
            )}
          </Fragment>
        )}
      </Fragment>
    );
  }

  // 地区
  if (_.includes([23, 24], type)) {
    return renderCheckbox({
      capability: 'areaLastLevel',
      isChecked: control => getAdvanceSetting(control).anylevel === '1',
      onCheckedChange: checked =>
        handleCheckboxChange('areaLastLevel', checked, value =>
          handleAdvancedSettingChange(data, { anylevel: String(+value) }),
        ),
      children: <span>{_l('必须选择到最后一级')}</span>,
    });
  }

  // 签名
  if (type === 42) {
    if (!has('signatureUseLast')) return null;
    return (
      <div className="labelWrap">
        <Checkbox
          checked={uselast === '1'}
          onChange={event =>
            onChange(handleAdvancedSettingChange(data, { uselast: String(+event.target.checked) }), 'signatureUseLast')
          }
          size="small"
        >
          <span>{_l('允许使用上次的签名')}</span>
        </Checkbox>
      </div>
    );
  }

  if (type === 26) {
    return (
      <Fragment>
        {from !== 'subList' &&
          renderCheckbox({
            capability: 'userNotice',
            isChecked: control => control.noticeItem === 1,
            onCheckedChange: checked =>
              handleCheckboxChange('userNotice', checked, value => ({ noticeItem: Number(value) })),
            children: _l('加入时收到通知'),
          })}
        {checkusertype !== '1' && has('checkusertype') && (
          <div className="labelWrap">
            <Checkbox
              className="checkboxWrap"
              onChange={event =>
                onChange(
                  handleAdvancedSettingChange(data, { checkusertype: String(+event.target.checked) }),
                  'checkusertype',
                )
              }
              checked={checkusertype === '1'}
              size="small"
            >
              {_l('仅按成员类型赋值')}
              <Tooltip
                placement="bottom"
                title={
                  <span>
                    {_l('成员类型为常规时，不写入外部门户类型的成员，反之亦然。对工作流API写入或者批量导入不生效')}
                  </span>
                }
              >
                <i className="icon icon-help textDisabled Font15 mLeft5 pointer" />
              </Tooltip>
            </Checkbox>
          </div>
        )}
      </Fragment>
    );
  }

  // 部门
  if (type === 27) {
    return (
      <Fragment>
        {renderCheckbox({
          capability: 'departmentPath',
          isChecked: control => getAdvanceSetting(control).allpath === '1',
          onCheckedChange: checked =>
            handleCheckboxChange('departmentPath', checked, value =>
              handleAdvancedSettingChange(data, { allpath: String(+value) }),
            ),
          children: <span>{_l('显示部门路径')}</span>,
        })}
        {renderCheckbox({
          capability: 'departmentShowDeleted',
          isChecked: control => getAdvanceSetting(control).showdelete === '1',
          onCheckedChange: checked =>
            handleCheckboxChange('departmentShowDeleted', checked, value =>
              handleAdvancedSettingChange(data, { showdelete: String(+value) }),
            ),
          children: (
            <Fragment>
              <span>{_l('显示已删除')}</span>
              <Tooltip placement="bottom" title={_l('勾选时，组织中被删除的部门显示为“已删除”，否则不显示')}>
                <i className="icon-help textDisabled Font15"></i>
              </Tooltip>
            </Fragment>
          ),
        })}
      </Fragment>
    );
  }

  if ((type === 37 && [2, 3].includes(enumDefault) && enumDefault2 === 16) || (type === 53 && enumDefault2 === 16)) {
    return <TimeZoneConfig {...props} />;
  }

  if (type === 53) {
    if (enumDefault2 === 6) return <NumberConfig {...props} />;
    return null;
  }

  const Comp = TYPE_TO_COMP[type];
  return <Comp {...props} />;
}
