import React, { Fragment } from 'react';
import _ from 'lodash';
import { Checkbox, Tooltip } from 'ming-ui/antd-components';
import { NOT_NEED_SET_READONLY_CONTROL } from 'src/utils/domain/control/config';
import { updateConfig } from 'src/utils/domain/control/editorSetting';
import AutoIcon from '../../components/Icon';

const getPermissionStatus = (controls, index) => {
  const isAll = controls.every(item => (item.fieldPermission || '111')[index] === '0');
  const isNotAll = !isAll && controls.some(item => (item.fieldPermission || '111')[index] === '0');

  return { isAll, isNotAll };
};

const supportsReadonly = item => {
  const editable = (item.fieldPermission || '111')[1];
  return (item.type === 43 && editable === '0') || !_.includes(NOT_NEED_SET_READONLY_CONTROL, item.type);
};

export default ({ from, data, onChange, batchActive = [], batchMode, onBatchChange }) => {
  let { fieldPermission = '111', type } = data || {};
  fieldPermission = fieldPermission || '111';
  const [visible, editable, canAdd] = fieldPermission.split('');
  const controls = batchMode && batchActive.length ? batchActive : [data];

  const handleChange = (event, index) => {
    if (batchMode) {
      onBatchChange({ value: +!event.target.checked, index }, 'fieldPermission');
      return;
    }

    onChange({
      fieldPermission: updateConfig({
        config: fieldPermission,
        value: +!event.target.checked,
        index,
      }),
    });
  };

  const readonlyStatus = getPermissionStatus(controls, 1);
  const visibleStatus = getPermissionStatus(controls, 0);
  const canAddStatus = getPermissionStatus(controls, 2);
  const showReadonly = controls.every(supportsReadonly);

  return (
    <Fragment>
      {showReadonly && (
        <div className="labelWrap">
          <Checkbox
            className="customWidgetCheckbox"
            checked={batchMode ? readonlyStatus.isAll : editable === '0'}
            indeterminate={batchMode && readonlyStatus.isNotAll}
            onChange={event => handleChange(event, 1)}
            size="small"
          >
            <span style={{ marginRight: '4px' }}>{_l('只读')}</span>
            <Tooltip
              placement="bottom"
              title={
                type === 52
                  ? _l('设为只读后，标签页内所有字段均为只读。但仍可在自定义按钮和工作流中编辑')
                  : _l('设为只读的字段将不允许被用户直接编辑。但仍可以在自定义按钮和工作流中填写或更新')
              }
            >
              <AutoIcon icon="help" />
            </Tooltip>
          </Checkbox>
        </div>
      )}
      <div className="labelWrap">
        <Checkbox
          className="customWidgetCheckbox"
          checked={batchMode ? visibleStatus.isAll : visible === '0'}
          indeterminate={batchMode && visibleStatus.isNotAll}
          onChange={event => handleChange(event, 0)}
          size="small"
        >
          <span style={{ marginRight: '4px' }}>{_l('隐藏')}</span>
          <Tooltip
            placement="bottom"
            title={_l('设为隐藏的字段将不会对用户直接显示。但仍可以在自定义按钮和工作流中调用')}
          >
            <AutoIcon icon="help" />
          </Tooltip>
        </Checkbox>
      </div>

      {from !== 'subList' && (
        <div className="labelWrap">
          <Checkbox
            className="customWidgetCheckbox"
            checked={batchMode ? canAddStatus.isAll : canAdd === '0'}
            indeterminate={batchMode && canAddStatus.isNotAll}
            onChange={event => handleChange(event, 2)}
            size="small"
          >
            <span style={{ marginRight: '4px' }}>{_l('新增记录时隐藏')}</span>
            <Tooltip
              placement="bottom"
              title={_l(
                '通常用于隐藏一些不需要在新增记录时显示的字段。如：用于新订单的后续处理的字段，可以在新增记录时隐藏。',
              )}
            >
              <AutoIcon icon="help" />
            </Tooltip>
          </Checkbox>
        </div>
      )}
    </Fragment>
  );
};
