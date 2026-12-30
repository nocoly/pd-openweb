import React from 'react';
import { Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import { ATTACHMENT_TYPE } from './enum';
import MobileShareDialog from './MobileShareDialog';

const DEFAULT_OPTIONS = {
  attachmentType: ATTACHMENT_TYPE.COMMON,
  file: {},
  sendToType: 1,
};

function MobileShareModal({ attachmentType, file, onClose, open, sendToType }) {
  return (
    <Modal open={open} wrapClassName="sendToMobile" width={540} title={_l('分享')} footer={null} onCancel={onClose}>
      <MobileShareDialog attachmentType={attachmentType} file={file} sendToType={sendToType} />
    </Modal>
  );
}

const getMobileShareDialogProps = options => ({ ...DEFAULT_OPTIONS, ...options, visibleName: 'open' });

export function useMobileShareDialog() {
  return useFunctionWrapComponent(MobileShareModal, getMobileShareDialogProps);
}
