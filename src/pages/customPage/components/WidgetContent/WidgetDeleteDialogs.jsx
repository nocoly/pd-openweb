import React, { createContext, Fragment, useMemo } from 'react';
import { Modal, useDeleteReconfirm } from 'ming-ui/antd-components';

export const WidgetDeleteContext = createContext(null);

export default function WidgetDeleteDialogs({ children }) {
  const [modal, confirmHolder] = Modal.useModal();
  const { open: openDeleteReconfirm, holder: reconfirmHolder } = useDeleteReconfirm();
  const dialogs = useMemo(() => ({ openConfirm: modal.confirm, openDeleteReconfirm }), [modal, openDeleteReconfirm]);

  return (
    <WidgetDeleteContext.Provider value={dialogs}>
      {children}
      <Fragment key="confirm">{confirmHolder}</Fragment>
      <Fragment key="reconfirm">{reconfirmHolder}</Fragment>
    </WidgetDeleteContext.Provider>
  );
}
