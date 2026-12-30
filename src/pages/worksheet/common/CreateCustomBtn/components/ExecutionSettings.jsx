import React from 'react';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Checkbox, Tooltip } from 'ming-ui/antd-components';
import WorkflowCompletionTip from './WorkflowCompletionTip';

export default function ExecutionSettings({ state, setState, getProcessByTriggerId, renderFlowText }) {
  const {
    clickType,
    enableConfirm,
    verifyPwd,
    doubleConfirm,
    advancedSetting,
    workflowType,
    workflowId,
    btnId,
    writeObject,
    writeType,
  } = state;
  const updateAdvancedSetting = value => setState({ advancedSetting: value });

  return (
    <React.Fragment>
      <h5 className="textPrimary mTop32 Font13">{clickType === 1 ? _l('点击按钮时') : _l('提交时')}</h5>
      <Checkbox
        className="checkBox"
        checked={enableConfirm || clickType === 2}
        onChange={() =>
          setState({
            enableConfirm: !(enableConfirm || clickType === 2),
            showDoubleConfirmDialog: !(enableConfirm || clickType === 2),
          })
        }
      >
        {_l('需要二次确认 / 填写备注')}
      </Checkbox>
      <br />
      {(enableConfirm || clickType === 2) && (
        <div className="filterTextCon w100 t-flex">
          <div className="txtFilter flex Font13">
            <p className="t-flex">
              <span className="titleTxt textPrimary Font13 LineHeight22 InlineBlock">{_l('提示文字')}</span>
              <span className="txt textPrimary breakAll flex Font13">{_.get(doubleConfirm, 'confirmMsg')}</span>
            </p>
            {!!(_.get(advancedSetting, 'confirmcontent') || '').trim() && (
              <p className="mTop5 t-flex">
                <span className="titleTxt textPrimary Font13 LineHeight22 InlineBlock">{_l('详细内容')}</span>
                <span className="txt textPrimary breakAll flex Font13">{advancedSetting.confirmcontent}</span>
              </p>
            )}
            {_.get(advancedSetting, 'enableremark') === '1' && (
              <p className="mTop5 t-flex">
                <span className="titleTxt textPrimary Font13 LineHeight22 InlineBlock">{_l('填写备注')}</span>
                <span className="txt textPrimary breakAll flex Font13">
                  {_.get(advancedSetting, 'remarkrequired') === '1' ? _l('必填') : _l('启用')}
                </span>
              </p>
            )}
          </div>
          <Icon
            icon="hr_edit"
            className="textTertiary Font18 editFilter Hand hoverColorPrimary"
            onClick={() => setState({ showDoubleConfirmDialog: true })}
          />
        </div>
      )}
      <Checkbox className="checkBox" checked={verifyPwd} onChange={() => setState({ verifyPwd: !verifyPwd })}>
        <span>
          {_l('启用安全验证')}
          <Tooltip
            placement="bottom"
            title={_l('开启后，执行该操作时需完成身份校验，验证方式以操作人个人账户的安全设置为准。')}
          >
            <Icon icon="help_center" className="textTertiary mLeft5 Font16 TxtMiddle" />
          </Tooltip>
        </span>
      </Checkbox>
      {clickType === 3 && (
        <React.Fragment>
          <h5 className="textPrimary mTop32 Font13">{_l('提交后')}</h5>
          <Checkbox
            className="checkBox"
            checked={workflowType === 1}
            onChange={() => {
              const nextWorkflowType = workflowType === 1 ? 2 : 1;

              if (!workflowId && workflowType !== 1 && btnId) {
                getProcessByTriggerId(() => setState({ workflowType: nextWorkflowType }), true);
              } else {
                setState({ workflowType: nextWorkflowType });
              }
            }}
          >
            {_l('继续执行工作流')}
          </Checkbox>
          {renderFlowText()}
          {workflowType === 1 && (
            <WorkflowCompletionTip advancedSetting={advancedSetting} onChange={updateAdvancedSetting} />
          )}
          {workflowType === 1 && writeObject === 1 && writeType === 1 && (
            <Checkbox
              className="checkBox"
              checked={_.get(advancedSetting, 'continuewrite') === '1'}
              onChange={() =>
                updateAdvancedSetting({
                  ...advancedSetting,
                  continuewrite: _.get(advancedSetting, 'continuewrite') === '1' ? '' : '1',
                })
              }
            >
              {_l('执行完成后继续填写')}
            </Checkbox>
          )}
        </React.Fragment>
      )}
    </React.Fragment>
  );
}
