import React from 'react';
import useCustomButtonEditor from '../hooks/useCustomButtonEditor';
import ActionContent from './ActionContent';
import CustomButtonDialogs from './CustomButtonDialogs';
import CustomButtonFooter from './CustomButtonFooter';
import WorkflowSummary from './WorkflowSummary';

export default function CustomButtonEditor(props) {
  const { state, setState, onNameChange, getProcessByTriggerId, updateRelationControl, handleSave, hasChanged } =
    useCustomButtonEditor(props);
  const renderWorkflowSummary = () => (
    <WorkflowSummary
      state={state}
      isListOption={props.isListOption}
      onChange={setState}
      onEditWorkflow={() => setState({ showWorkflowDialog: true })}
    />
  );

  return (
    <React.Fragment>
      <div className="flex" style={{ overflow: 'auto' }}>
        <ActionContent
          state={state}
          columns={props.columns}
          projectId={props.projectId}
          openDialogSelectIcon={props.openDialogSelectIcon}
          setState={setState}
          onNameChange={onNameChange}
          getProcessByTriggerId={getProcessByTriggerId}
          renderFlowText={renderWorkflowSummary}
        />
      </div>
      <CustomButtonFooter state={state} hasChanged={hasChanged} onCancel={props.onClose} onSave={handleSave} />
      <CustomButtonDialogs
        props={props}
        state={state}
        setState={setState}
        getProcessByTriggerId={getProcessByTriggerId}
        updateRelationControl={updateRelationControl}
      />
    </React.Fragment>
  );
}
