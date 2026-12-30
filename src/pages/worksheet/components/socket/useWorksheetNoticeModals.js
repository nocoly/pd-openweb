import React, { lazy, Suspense, useCallback, useEffect, useRef } from 'react';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';

const ImportErrorModal = lazy(() => import('../../common/WorksheetBody/ImportDataFromExcel/ErrorDialog'));
const WorkflowResultModal = lazy(() => import('./workflowHistory'));

function ImportErrorHolder(props) {
  return (
    <Suspense fallback={null}>
      <ImportErrorModal {...props} />
    </Suspense>
  );
}

function WorkflowResultHolder(props) {
  return (
    <Suspense fallback={null}>
      <WorkflowResultModal {...props} />
    </Suspense>
  );
}

function useNoticeModal(Component) {
  const { open, holder } = useFunctionWrapComponent(Component);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // 完成通知可能晚于页面卸载，旧通知按钮不能再创建无 owner 的弹层。
  const openModal = useCallback(
    props => {
      if (mounted.current) open(props);
    },
    [open],
  );

  return { open: openModal, holder };
}

export function useImportErrorModal() {
  return useNoticeModal(ImportErrorHolder);
}

export function useWorkflowResultModal() {
  return useNoticeModal(WorkflowResultHolder);
}
