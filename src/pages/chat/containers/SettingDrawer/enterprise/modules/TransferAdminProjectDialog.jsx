import React from 'react';
import { Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import ExitDialog from './ExitDialog';

function TransferAdminProjectDialog({ visible, projectId, companyName, password, type, getData, onClose }) {
  const { open, holder } = useTransferAdminProjectDialog();
  const needTransfer = type === 3;

  return (
    <Modal
      open={visible}
      centered
      className="dialogBoxTransferAdminProject"
      closable
      keyboard
      width={416}
      footer={null}
      title={needTransfer ? _l('您是组织：%0 中唯一一个管理员', companyName) : _l('退出组织：%0', companyName)}
      onCancel={onClose}
    >
      {holder}
      <ExitDialog
        needTransfer={needTransfer}
        companyName={companyName}
        projectId={projectId}
        password={password}
        closeDialog={onClose}
        transferAdminProject={(nextProjectId, nextCompanyName, nextPassword, nextType) =>
          open({
            projectId: nextProjectId,
            companyName: nextCompanyName,
            password: nextPassword,
            type: nextType,
            getData,
          })
        }
        getData={getData}
      />
    </Modal>
  );
}

export function useTransferAdminProjectDialog() {
  return useFunctionWrapComponent(TransferAdminProjectDialog);
}
