import React, { lazy, Suspense } from 'react';
import { ZIndexContext } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import RecordInfoWrapper from 'worksheet/common/recordInfo/RecordInfoWrapper';

const NewRecord = lazy(() => import('worksheet/common/newRecord'));

function WorkflowPushRecordModal({ create, parentModalZIndex, onClose, ...props }) {
  return (
    <ZIndexContext.Provider value={parentModalZIndex}>
      {create ? (
        <Suspense fallback={null}>
          <NewRecord {...props} hideNewRecord={onClose} />
        </Suspense>
      ) : (
        <RecordInfoWrapper {...props} hideRecordInfo={onClose} />
      )}
    </ZIndexContext.Provider>
  );
}

export function useWorkflowPushRecordModal() {
  return useFunctionWrapComponent(WorkflowPushRecordModal);
}
