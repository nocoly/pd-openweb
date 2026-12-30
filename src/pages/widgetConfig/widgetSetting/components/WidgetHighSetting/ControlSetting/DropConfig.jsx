import React, { Fragment, useState } from 'react';
import _ from 'lodash';
import { Checkbox, Tooltip } from 'ming-ui/antd-components';
import { handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import AssignValue from '../../OptionList/AssignValue';

export default function DropConfig(props) {
  const { data, onChange, fromPortal, capabilities, getCheckboxStatus, batchMode } = props;
  const [visible, setVisible] = useState(false);
  const { type, dataSource, advancedSetting: { showtype, checktype } = {}, options = [], enumDefault } = data;

  const hasScore = _.find(options, (i = {}) => _.isNumber(i.score));
  const has = capability => !capabilities || capabilities.includes(capability);
  const getState = (capability, isChecked) =>
    getCheckboxStatus ? getCheckboxStatus(capability, isChecked) : { checked: isChecked(data), indeterminate: false };
  const readonlyState = getState(
    'readonlyshowall',
    control => _.get(control, 'advancedSetting.readonlyshowall') === '1',
  );
  const allowAddState = getState('allowadd', control => _.get(control, 'advancedSetting.allowadd') === '1');
  const selectAllState = getState('showselectall', control => _.get(control, 'advancedSetting.showselectall') === '1');
  const handleCheckboxChange = (capability, checked, key) =>
    onChange(
      handleAdvancedSettingChange(data, { [key]: String(+checked) }),
      capability,
      getCheckboxStatus ? { sourceData: handleAdvancedSettingChange(data, { [key]: String(+!checked) }) } : undefined,
    );

  return (
    <Fragment>
      {!dataSource && !fromPortal && has('optionScore') && (
        <div className="labelWrap" style={{ justifyContent: 'space-between' }}>
          <Checkbox
            checked={!!enumDefault}
            onChange={event => {
              const checked = !event.target.checked;

              if (checked) {
                onChange({
                  enumDefault: +checked,
                });
              } else {
                setVisible(true);
              }
            }}
            size="small"
          >
            <span>{_l('为选项赋分值')}</span>
          </Checkbox>
          {!!enumDefault && (
            <div className="pointer textSecondary hoverColorPrimary" onClick={() => setVisible(true)}>
              {hasScore && <span className="mRight6">{_l('已设置')}</span>}
              <span className="icon-settings Font15"></span>
            </div>
          )}
        </div>
      )}
      {has('optionScore') && visible && (
        <AssignValue
          options={options}
          enableScore={enumDefault === 1}
          onOk={({ options, enableScore }) => {
            onChange({ options, enumDefault: +enableScore });
            setVisible(false);
          }}
          onCancel={() => setVisible(false)}
        />
      )}
      {(type === 9 || (type === 10 && checktype !== '1')) && has('readonlyshowall') && (
        <div className="labelWrap">
          <Checkbox
            checked={readonlyState.checked}
            indeterminate={readonlyState.indeterminate}
            onChange={event => handleCheckboxChange('readonlyshowall', event.target.checked, 'readonlyshowall')}
            size="small"
          >
            <span>{_l('只读时显示全部选项')}</span>
          </Checkbox>
        </div>
      )}
      {has('allowadd') && (batchMode || (type === 11 && showtype !== '2') || (type === 10 && checktype === '1')) && (
        <div className="labelWrap">
          <Checkbox
            checked={allowAddState.checked}
            indeterminate={allowAddState.indeterminate}
            onChange={event => handleCheckboxChange('allowadd', event.target.checked, 'allowadd')}
            size="small"
          >
            <span>{_l('允许用户增加选项')}</span>
            <Tooltip
              placement="bottom"
              title={_l(
                '勾选后，用户填写时可输入不在备选项中的内容，并添加至选项列表。若不勾选，通过工作流、API写入、批量导入等操作仍可将新的选项添加至选项列表。',
              )}
            >
              <i className="icon-help tipsIcon textTertiary Font16 pointer"></i>
            </Tooltip>
          </Checkbox>
        </div>
      )}
      {type === 10 && has('showselectall') && (
        <div className="labelWrap">
          <Checkbox
            checked={selectAllState.checked}
            indeterminate={selectAllState.indeterminate}
            onChange={event => handleCheckboxChange('showselectall', event.target.checked, 'showselectall')}
            size="small"
          >
            <span>{_l('显示全选操作')}</span>
          </Checkbox>
        </div>
      )}
    </Fragment>
  );
}
