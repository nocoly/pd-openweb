import React, { useRef, useState } from 'react';
import JsonView from '@mingdaocom/json-view';
import styled from 'styled-components';
import { Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';

const JsonInput = styled.textarea`
  padding: 12px;
  border-radius: 4px;
  height: 340px;
  overflow: auto;
  width: 100%;
  border: 1px solid var(--color-border-primary);
  resize: none;
  &:focus {
    border-color: var(--color-primary);
  }
`;

function GenerateJsonDialog({ visible, onClose, title, value = '', okText, onOk }) {
  const [json, setJson] = useState(value || '');
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  const submit = async () => {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      if ((await onOk(json.trim())) !== false) onClose();
    } catch {
      // 请求层负责错误提示；失败时保留输入，允许重试。
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      open={visible}
      width={640}
      title={title}
      okText={okText}
      onCancel={onClose}
      onOk={submit}
      confirmLoading={saving}
    >
      <JsonInput value={json} onChange={event => setJson(event.target.value)} />
    </Modal>
  );
}

function JsonPreviewDialog({ visible, onClose, json }) {
  return (
    <Modal open={visible} width={720} title={_l('查看')} footer={null} onCancel={onClose}>
      <JsonView data={json} />
    </Modal>
  );
}

export function useGenerateJsonDialog() {
  return useFunctionWrapComponent(GenerateJsonDialog);
}

export function useJsonPreviewDialog() {
  return useFunctionWrapComponent(JsonPreviewDialog);
}
