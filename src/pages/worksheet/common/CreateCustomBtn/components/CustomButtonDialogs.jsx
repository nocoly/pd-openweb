import React from 'react';
import WorkflowDialog from 'src/pages/workflow/components/WorkflowDialog';
import AppointDialog from './AppointDialog';
import DoubleConfirmDialog from './DoubleConfirmDialog';
import ShowBtnFilterDialog from './ShowBtnFilterDialog';

export default function CustomButtonDialogs({ props, state, setState, getProcessByTriggerId, updateRelationControl }) {
  const { appId, worksheetId, rowId, projectId, columns, sheetSwitchPermit, isListOption } = props;
  const {
    btnId,
    relationWorksheetInfo,
    doubleConfirm = {},
    showDoubleConfirmDialog,
    advancedSetting,
    cloneInfo,
    isEdit,
  } = state;

  return (
    <React.Fragment>
      {state.isShowBtnFilterDialog && (
        <ShowBtnFilterDialog
          sheetSwitchPermit={sheetSwitchPermit}
          projectId={projectId}
          appId={appId}
          columns={columns}
          filters={state.filters}
          isShowBtnFilterDialog={state.isShowBtnFilterDialog}
          showType={state.showType}
          setValue={value =>
            setState({
              filters: value.filters,
              isShowBtnFilterDialog: value.isShowBtnFilterDialog,
              showType: value.showType,
            })
          }
        />
      )}
      {showDoubleConfirmDialog && (
        <DoubleConfirmDialog
          visible={showDoubleConfirmDialog}
          cloneInfo={cloneInfo}
          info={{ advancedSetting, doubleConfirm }}
          onChange={data => setState({ showDoubleConfirmDialog: false, ...data })}
          onCancel={() => setState({ showDoubleConfirmDialog: false })}
        />
      )}
      {state.showAppointDialog && (
        <AppointDialog
          cannotRelate={isListOption && !isEdit}
          relationWorksheetInfo={relationWorksheetInfo}
          btnId={btnId}
          projectId={projectId}
          showAppointDialog={state.showAppointDialog}
          writeObject={state.writeObject}
          relationControl={state.relationControl}
          updateRelationControl={updateRelationControl}
          writeType={state.writeType}
          addRelationControlId={state.addRelationControlId}
          writeControls={state.writeControls}
          widgetList={state.widgetList}
          appId={appId}
          worksheetId={worksheetId}
          rowId={rowId}
          relationControls={state.relationControls}
          setValue={value =>
            setState({
              showAppointDialog: value.showAppointDialog,
              writeObject: value.writeObject,
              writeType: value.writeType,
              addRelationControlId: value.addRelationControlId,
              writeControls: value.writeControls,
              clickType: value.clickType,
              workflowType: value.workflowType,
            })
          }
          workflowType={state.workflowType}
          clickType={state.clickType}
          currentSheetInfo={props.currentSheetInfo}
        />
      )}
      {state.showWorkflowDialog && (
        <WorkflowDialog
          needChat
          flowId={state.workflowId}
          onBack={flowEnabled => {
            setState({ showWorkflowDialog: false, flowEnabled });
            if (state.btnId) getProcessByTriggerId(null, true);
          }}
        />
      )}
    </React.Fragment>
  );
}
