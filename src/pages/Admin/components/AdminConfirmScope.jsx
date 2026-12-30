import React, { forwardRef, useImperativeHandle } from 'react';
import { Modal } from 'ming-ui/antd-components';

export default forwardRef(function AdminConfirmScope({ children }, ref) {
  const [modal, contextHolder] = Modal.useModal();
  useImperativeHandle(ref, () => modal, [modal]);
  return (
    <>
      {contextHolder}
      {children && children(modal.confirm)}
    </>
  );
});
