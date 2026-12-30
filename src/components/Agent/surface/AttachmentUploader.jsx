// 登录态附件上传入口（由 ChatPanel 迁出）。
import React, { forwardRef } from 'react';
import { BgIconButton } from 'ming-ui';
import MingoAttachmentUploader from 'src/components/Mingo/ChatBot/components/AttachmentUploader';
import { AGENT_ATTACHMENT_MIME_TYPES } from '../agentService';
import { AttachmentTooltip } from '../ui';

const ATTACHMENT_TOKEN_TYPE = 71;
const MAX_ATTACHMENTS = 5;

function AttachmentUploader(
  { files, onChange, inputId, onAfterAdd, onChooseApp, buttonClassName, buttonIcon = 'attachment', children },
  ref,
) {
  return (
    <MingoAttachmentUploader
      ref={ref}
      tokenType={ATTACHMENT_TOKEN_TYPE}
      maxFilesLength={MAX_ATTACHMENTS}
      files={files}
      allowMimeTypes={AGENT_ATTACHMENT_MIME_TYPES}
      dropElementId={inputId}
      onChange={onChange}
      onAfterAdd={onAfterAdd}
      onChooseApp={onChooseApp}
    >
      {children || (
        <BgIconButton
          className={buttonClassName}
          style={{ borderRadius: '8px', padding: '6px' }}
          icon={buttonIcon}
          tooltip={<AttachmentTooltip max={MAX_ATTACHMENTS} />}
          popupPlacement="top"
          onClick={() => {}}
        />
      )}
    </MingoAttachmentUploader>
  );
}

export default forwardRef(AttachmentUploader);
