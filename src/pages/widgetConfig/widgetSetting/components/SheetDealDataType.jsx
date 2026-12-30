import React, { Fragment } from 'react';
import _ from 'lodash';
import { Checkbox, Tooltip } from 'ming-ui/antd-components';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { getBatchCheckboxStatus } from '../batch';

const TIPS = {
  2: [
    _l('勾选后，在移动端App创建记录时会首先调取扫码输入。此功能在自定义按钮填写时也会生效。'),
    _l(
      '勾选后，在移动端App获得扫码结果后会自动提交表单。配合上个功能，用户在扫码录入的特定场景下可以无需中间步骤，一次完成操作。此功能在自定义按钮填写时也会生效。',
    ),
  ],
};
const DEFAULT_TIP = [
  _l('勾选后，在移动端App创建记录时会首先调取拍摄输入。此功能在自定义按钮填写时也会生效。'),
  _l(
    '勾选后，在移动端App获得拍摄结果后会自动提交表单。配合上个功能，用户在拍摄录入的特定场景下可以无需中间步骤，一次完成操作。此功能在自定义按钮填写时也会生效。',
  ),
];

export default function SheetDealDataType({ data, onChange, batchActive = [], batchMode }) {
  const { type } = data;
  const tip = TIPS[type] || DEFAULT_TIP;
  const { getinput, getsave, createnext } = getAdvanceSetting(data);
  const getStatus = (key, defaultValue = '0') =>
    getBatchCheckboxStatus({
      data,
      batchActive,
      batchMode,
      isChecked: control => _.get(control, ['advancedSetting', key], defaultValue) === '1',
    });
  const getInputStatus = getStatus('getinput');
  const getSaveStatus = getStatus('getsave');
  const createNextStatus = getStatus('createnext', '1');
  const handleCheckboxChange = (key, checked) =>
    onChange(handleAdvancedSettingChange(data, { [key]: String(+checked) }), {
      sourceData: handleAdvancedSettingChange(data, { [key]: String(+!checked) }),
    });

  return (
    <Fragment>
      <div className="labelWrap">
        <Checkbox
          checked={batchMode ? getInputStatus.checked : getinput === '1'}
          indeterminate={getInputStatus.indeterminate}
          onChange={event => handleCheckboxChange('getinput', event.target.checked)}
          size="small"
        >
          <span style={{ marginRight: '4px' }}>{_l('在显示表单前先获取输入')}</span>
          <Tooltip placement="bottom" title={tip[0]}>
            <i className="icon-help textTertiary Font16"></i>
          </Tooltip>
        </Checkbox>
      </div>
      <div className="labelWrap">
        <Checkbox
          checked={batchMode ? getSaveStatus.checked : getsave === '1'}
          indeterminate={getSaveStatus.indeterminate}
          onChange={event => handleCheckboxChange('getsave', event.target.checked)}
          size="small"
        >
          <span style={{ marginRight: '4px' }}>{_l('获取后直接提交表单')}</span>
          <Tooltip placement="bottom" title={tip[1]}>
            <i className="icon-help textTertiary Font16"></i>
          </Tooltip>
        </Checkbox>
      </div>
      {(batchMode ? getSaveStatus.checked : getsave === '1') && (
        <div className="labelWrap pLeft24">
          <Checkbox
            checked={batchMode ? createNextStatus.checked : createnext !== '0'}
            indeterminate={createNextStatus.indeterminate}
            onChange={event => handleCheckboxChange('createnext', event.target.checked)}
            size="small"
          >
            <span style={{ marginRight: '4px' }}>{_l('提交后继续创建下一条')}</span>
          </Checkbox>
        </div>
      )}
    </Fragment>
  );
}
