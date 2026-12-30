import React, { useEffect } from 'react';
import { Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';

function ChartContent({ content, onReady, onDestroy }) {
  useEffect(() => {
    const timer = setTimeout(onReady, 200);

    return () => {
      clearTimeout(timer);
      onDestroy();
    };
  }, [onReady, onDestroy]);
  return <div dangerouslySetInnerHTML={{ __html: content }} />;
}

function FolderChartDialog({ visible, onClose, ...props }) {
  return (
    <Modal open={visible} wrapClassName="folderChartMaxView" footer={null} width={860} onCancel={onClose}>
      <ChartContent {...props} />
    </Modal>
  );
}

export function useFolderChartDialog() {
  return useFunctionWrapComponent(FolderChartDialog);
}
