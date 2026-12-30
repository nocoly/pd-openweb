import React from 'react';
import _ from 'lodash';
import { Radio } from 'ming-ui/antd-components';

export default function WorkflowSummary({ state, isListOption, onChange, onEditWorkflow }) {
  const { workflowType, isBatch, isEdit, flowName, flowEnabled } = state;

  if (workflowType === 2) return null;

  if (isEdit && flowName) {
    return (
      <div className="filterTextCon w100 t-flex alignItemsCenter">
        <div className="txtFilter flex Font13">
          <div className="Bold">
            {flowName}
            {!flowEnabled && <span className="Font13 mLeft5 Red">{_l('未启用')}</span>}
          </div>
          <div className="flexRow Font13 mTop6 Bold">
            <span className="textSecondary">{_l('数据源')}:</span>
            <span className="mLeft3">{isBatch ? _l('多条记录') : _l('单条记录')}</span>
          </div>
        </div>
        <div className="Hand colorPrimary" onClick={onEditWorkflow}>
          {_l('编辑工作流')}
        </div>
      </div>
    );
  }

  const isRecordDetailCreate = !_.isUndefined(isListOption) && !isListOption && !isEdit;

  return (
    <div className={`filterTextCon createCon w100 ${isRecordDetailCreate ? 'pTop10 pBottom10' : 'pTop16 pBottom20'}`}>
      <div className="txtFilter textPrimary Bold Font13 flex">{_l('添加按钮后自动创建流程')}</div>
      {!isRecordDetailCreate && (
        <React.Fragment>
          <div className="mTop14">{_l('数据源')}</div>
          <Radio.Group
            options={[
              { value: 0, label: _l('单条记录') },
              { value: 1, label: _l('多条记录') },
            ]}
            size="small"
            onChange={event => onChange({ isBatch: event.target.value === 1 })}
            value={isBatch ? 1 : 0}
          />
        </React.Fragment>
      )}
    </div>
  );
}
