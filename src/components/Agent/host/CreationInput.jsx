import React, { useEffect, useId, useRef, useState } from 'react';
import { Icon } from 'ming-ui';
import { Flex, Modal, Popover, Tooltip } from 'ming-ui/antd-components';
import AddedFiles from 'src/components/Mingo/ChatBot/components/AddedFiles';
import { canBuildAppWithMingo, canUseMingoOtherAssistant } from 'src/components/Mingo/permission';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { mapAttachmentForRequest } from '../agentService';
import { openCreationInMingo } from '../creationEntry';
import { getRunningController } from '../runtime/registry';
import AttachmentUploader from '../surface/AttachmentUploader';
import { confirmStopRunning } from '../surface/useRunGuard';
import PromptInput from '../ui/PromptInput';
import { RECOMMEND_LOADING, RECOMMEND_LOADING_STYLE, RecommendButton, Trigger, Wrap } from './CreationInputStyle';

const POPOVER_STYLES = { container: { padding: 0, boxShadow: 'none', background: 'transparent' } };
const POPOVER_SIZE = { width: 480, maxWidth: 'calc(100vw - 32px)' };
const SIDE_ALIGN = { offset: [16, -10] };
const ROLE_ALIGN = { offset: [12, 8] };

function CreationInputContent({
  appId,
  projectId,
  groupId,
  worksheetId,
  worksheetName,
  objectType,
  roleScope,
  existingObjects,
  constraints,
  inline = false,
  expanded = false,
  autoFocus = false,
  iconOnly = false,
  stretch = false,
  placement = 'bottomRight',
  onSent,
  onBusyChange,
}) {
  const uniqueId = useId();
  const inputId = `creation-prompt-${uniqueId.replace(/:/g, '')}`;
  const promptRef = useRef(null);
  const [files, setFiles] = useState([]);
  const uploading = files.some(file => file.status === 'uploading' || file.status === 'added');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const requestRef = useRef(null);
  const [modal, modalHolder] = Modal.useModal();
  useEffect(
    () => () => {
      requestRef.current = false;
    },
    [],
  );
  const target = { appId, projectId, groupId, worksheetId, worksheetName, objectType, roleScope, constraints };

  const deliver = (text, recommend = false) => {
    if (requestRef.current || uploading) return;
    requestRef.current = true;
    setBusy(true);
    onBusyChange?.(true);
    const release = () => {
      if (!requestRef.current) return;
      requestRef.current = false;
      setBusy(false);
      onBusyChange?.(false);
    };

    confirmStopRunning(modal, {
      running: !!getRunningController(),
      onCancel: release,
      onOk: () => {
        if (!requestRef.current) return;
        let sent;

        try {
          sent = openCreationInMingo({
            ...target,
            message: text,
            recommend,
            existingObjects,
            attachments: files.filter(file => file.status === 'uploaded').map(mapAttachmentForRequest),
          });
        } finally {
          release();
        }

        if (sent) {
          setOpen(false);
          setDraft('');
          setFiles([]);
          onSent?.();
        }
      },
    });
  };

  const generate = () => deliver(undefined, true);

  const send = (text = draft) => {
    if (requestRef.current || uploading || !text.trim()) return;
    deliver(text);
  };

  const content = (
    <Wrap
      className="creationEntry"
      $inline={inline}
      $compact={inline && objectType !== 'workflow'}
      $expanded={expanded}
      aria-busy={busy}
    >
      <Flex vertical gap={12}>
        <PromptInput
          autoFocus={autoFocus}
          className="creationPrompt"
          ref={promptRef}
          inputId={inputId}
          placeholder={_l('请描述您的需求或让 AI 推荐')}
          value={draft}
          disabled={busy || uploading}
          enableMention={false}
          showMentionButton={false}
          onChange={setDraft}
          onSubmit={send}
          attachments={
            files.length ? (
              <div className="creationAttachments" inert={busy ? '' : undefined}>
                <AddedFiles
                  hideShare
                  files={files}
                  onRemove={id => !requestRef.current && setFiles(items => items.filter(file => file.id !== id))}
                />
              </div>
            ) : null
          }
          attachmentSlot={
            busy ? (
              <button type="button" className="creationAttachmentButton" disabled aria-label={_l('添加附件')}>
                <Icon icon="add" className="Font20" />
              </button>
            ) : (
              <AttachmentUploader files={files} onChange={setFiles} inputId={inputId} buttonIcon="add">
                <button type="button" className="creationAttachmentButton" aria-label={_l('添加附件')}>
                  <Icon icon="add" className="Font20" />
                </button>
              </AttachmentUploader>
            )
          }
          footerStart={
            <RecommendButton
              type="text"
              icon={<Icon icon="auto_awesome" />}
              loading={busy ? RECOMMEND_LOADING : false}
              aria-busy={busy}
              style={busy ? RECOMMEND_LOADING_STYLE : undefined}
              disabled={uploading}
              onClick={generate}
            >
              {busy ? _l('生成中…') : _l('AI 推荐')}
            </RecommendButton>
          }
        />
      </Flex>
    </Wrap>
  );
  return (
    <>
      {modalHolder}
      {inline ? (
        content
      ) : (
        <Popover
          trigger="click"
          placement={placement}
          align={placement === 'rightTop' ? (iconOnly ? ROLE_ALIGN : SIDE_ALIGN) : undefined}
          styles={POPOVER_STYLES}
          open={open}
          onOpenChange={value => {
            if (!requestRef.current) setOpen(value);
          }}
          content={<div style={POPOVER_SIZE}>{content}</div>}
        >
          <Tooltip title={iconOnly ? _l('AI 创建') : undefined}>
            <Trigger
              className="creationTrigger"
              $stretch={stretch}
              $iconOnly={iconOnly}
              $plainIcon={iconOnly && objectType === 'custom_action'}
              shape="round"
              aria-label={_l('AI 创建')}
              icon={<Icon icon="auto_awesome" />}
              disabled={busy || open}
            >
              {!iconOnly && _l('AI 创建')}
            </Trigger>
          </Tooltip>
        </Popover>
      )}
    </>
  );
}

export default function CreationInput(props) {
  if (
    isSandboxEnvironment() ||
    !props.appId ||
    !props.projectId ||
    !canUseMingoOtherAssistant(props.projectId) ||
    !canBuildAppWithMingo(props.projectId)
  )
    return null;
  return (
    <CreationInputContent
      key={`${props.appId}:${props.worksheetId || ''}:${props.objectType}:${props.roleScope || ''}`}
      {...props}
    />
  );
}
