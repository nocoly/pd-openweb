import React from 'react';
import { Icon } from 'ming-ui';
import { Input, Radio } from 'ming-ui/antd-components';
import ButtonAppearance from './ButtonAppearance';
import ButtonAvailability from './ButtonAvailability';
import ExecutionSettings from './ExecutionSettings';
import WorkflowCompletionTip from './WorkflowCompletionTip';

export default function ActionContent({
  state,
  columns,
  projectId,
  openDialogSelectIcon,
  setState,
  onNameChange,
  getProcessByTriggerId,
  renderFlowText,
}) {
  const {
    name,
    widgetList,
    relationControls = [],
    writeControls,
    relationControl,
    addRelationControlId,
    writeObject,
    clickType,
    writeType,
    workflowId,
    btnId,
    advancedSetting,
    color = '',
    icon = '',
    iconUrl = '',
    desc = '',
    showCustomIcon,
    isErrer,
  } = state;
  const dataControls = relationControl !== '' ? relationControls : widgetList;
  const isFillOutNull = writeObject !== 1 && !relationControl && writeType !== 1 && !addRelationControlId;

  return (
    <div className="createBtnBox mTop25">
      <h5 className="textPrimary Font13">{_l('按钮名称')}</h5>
      <Input
        value={name}
        placeholder={_l('例如：添加线索、关闭机会')}
        onChange={event => onNameChange(event.target.value)}
        maxLength="50"
        className="w100 mTop10"
        status={isErrer ? 'error' : undefined}
      />
      {isErrer && <p className="errorMessage mTop6 Font12 Red LineHeight1em">{_l('按钮名称重名，请重新修改')}</p>}
      <ButtonAppearance
        color={color}
        icon={icon}
        iconUrl={iconUrl}
        desc={desc}
        showCustomIcon={showCustomIcon}
        projectId={projectId}
        openDialogSelectIcon={openDialogSelectIcon}
        onChange={setState}
      />
      <div className="line"></div>
      <h5 className="textPrimary Font13">{_l('动作')}</h5>
      <Radio.Group
        className="w100"
        options={[
          { value: 1, text: _l('执行工作流') },
          { value: 3, text: _l('填写表单字段') },
        ].map(({ text, ...option }) => ({ ...option, label: text }))}
        size="small"
        onChange={event => {
          const value = event.target.value;

          if (value === 1) {
            if (!workflowId && btnId) {
              getProcessByTriggerId(() => setState({ workflowType: 1, clickType: 1 }), true);
            } else {
              setState({ workflowType: 1, clickType: 1 });
            }
          } else {
            setState({
              clickType: 3,
              ...(writeObject === '' || writeType === '' || isFillOutNull ? { showAppointDialog: true } : {}),
            });
          }
        }}
        value={clickType}
      />
      {clickType === 1 && (
        <React.Fragment>
          {renderFlowText()}
          <div className="mTop5">
            <WorkflowCompletionTip
              advancedSetting={advancedSetting}
              onChange={advancedSetting => setState({ advancedSetting })}
            />
          </div>
        </React.Fragment>
      )}
      {clickType === 3 && writeObject !== '' && writeType !== '' && !isFillOutNull && (
        <div className="filterTextCon w100 t-flex">
          <div className="txtFilter flex Font13">
            <span>
              {writeObject === 1 ? (
                <span className="mRight10">{_l('在当前记录中')}</span>
              ) : (
                <React.Fragment>
                  <span className="mRight10">{_l('在关联记录')}</span>
                  <span className="Bold mRight10 WordBreak">
                    “
                    {widgetList.some(item => relationControl === item.controlId) ? (
                      widgetList.find(item => relationControl === item.controlId).controlName
                    ) : (
                      <span className="textTertiary">{_l('关联记录已删除')}</span>
                    )}
                    ”
                  </span>
                  <span>{_l('中')}</span>
                </React.Fragment>
              )}
            </span>
            <span>
              {writeType === 1 ? (
                <React.Fragment>
                  <br />
                  <span className="mRight10">{_l('填写')}</span>
                </React.Fragment>
              ) : (
                <React.Fragment>
                  <span className="mRight10">{_l('新建')}</span>
                  {dataControls.length > 0 && addRelationControlId !== '' && (
                    <span className="Bold WordBreak">
                      {(dataControls.find(item => item.controlId === addRelationControlId) || {}).controlName || ''}
                    </span>
                  )}
                </React.Fragment>
              )}
            </span>
            {writeType === 1 &&
              dataControls.length > 0 &&
              writeControls.map((item, index) => {
                const control = dataControls.find(dataControl => dataControl.controlId === item.controlId);
                if (!control) return null;
                return (
                  <React.Fragment key={item.controlId}>
                    <span className="Bold WordBreak">
                      {control.controlName || (control.type === 22 ? _l('分割线') : _l('备注'))}
                    </span>
                    {writeControls.length > index + 1 ? '、' : ''}
                  </React.Fragment>
                );
              })}
          </div>
          <Icon
            icon="hr_edit"
            className="textTertiary Font18 editFilter Hand hoverColorPrimary"
            onClick={() => setState({ showAppointDialog: true })}
          />
        </div>
      )}
      <ExecutionSettings
        state={state}
        setState={setState}
        getProcessByTriggerId={getProcessByTriggerId}
        renderFlowText={renderFlowText}
      />
      <ButtonAvailability state={state} columns={columns} setState={setState} />
    </div>
  );
}
