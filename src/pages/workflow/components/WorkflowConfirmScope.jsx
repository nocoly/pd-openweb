import React from 'react';
import { Modal } from 'ming-ui/antd-components';

export default function WorkflowConfirmScope({ children }) {
  const [modal, holder] = Modal.useModal();
  return (
    <>
      {holder}
      {children(modal.confirm)}
    </>
  );
}
