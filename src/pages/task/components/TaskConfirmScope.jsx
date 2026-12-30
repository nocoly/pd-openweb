import React from 'react';
import { Modal } from 'ming-ui/antd-components';

export default function TaskConfirmScope({ children }) {
  const [modal, holder] = Modal.useModal();
  return (
    <>
      {holder}
      {children(modal.confirm)}
    </>
  );
}
