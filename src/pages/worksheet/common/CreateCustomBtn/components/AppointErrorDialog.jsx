import React from 'react';
import { Modal } from 'ming-ui/antd-components';

export default function AppointErrorDialog({ state, onClose }) {
  return (
    <Modal
      title={state.errerDialogTitle}
      okText={_l('确定')}
      okButtonProps={{ danger: true }}
      rootClassName="errerDialogForAppoint"
      mask={{ closable: true }}
      keyboard
      onCancel={onClose}
      onOk={onClose}
      open={state.showErrerDialog}
    >
      {state.errerDialogTxt}
    </Modal>
  );
}
