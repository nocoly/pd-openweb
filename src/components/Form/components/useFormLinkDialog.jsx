import React from 'react';
import { Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';

function FormLinkDialog({ visible, onClose, link }) {
  return (
    <Modal open={visible} width={640} title={null} footer={null} onCancel={onClose}>
      <iframe
        title={_l('链接')}
        width={640}
        height={600}
        frameBorder="0"
        allowTransparency
        allowFullScreen
        src={link}
      />
    </Modal>
  );
}

export function useFormLinkDialog() {
  return useFunctionWrapComponent(FormLinkDialog);
}
