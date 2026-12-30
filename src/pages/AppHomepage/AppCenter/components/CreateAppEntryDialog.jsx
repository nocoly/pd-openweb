import React, { lazy, Suspense, useId, useState } from 'react';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { Button, Flex, Modal, Segmented } from 'ming-ui/antd-components';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { VersionProductType } from 'src/utils/domain/shared/productFeatures';
import { isComputeEnabled } from 'src/utils/platform/runtime/config';
import { getFeatureStatus } from 'src/utils/services/project';
import CreateAppEntryContent from './CreateAppEntryContent';

// 沿用创建自定义页面的留白和标题样式。
const MODAL_STYLES = {
  container: {
    padding: '24px 24px 20px',
    display: 'flex',
    flexDirection: 'column',
    borderRadius: 8,
    boxShadow: 'none',
  },
  header: { marginBottom: 26 },
  body: { flex: 1 },
  title: { fontSize: 18, lineHeight: '26px', fontWeight: 700, color: 'var(--color-text-primary)' },
  close: {
    insetBlockStart: 16,
    insetInlineEnd: 16,
    width: 24,
    height: 24,
    color: 'var(--color-text-secondary)',
  },
  footer: { marginTop: 46 },
};
const AI_MODAL_STYLES = {
  ...MODAL_STYLES,
  container: { ...MODAL_STYLES.container, padding: '24px 24px 28px' },
};
const METHOD_STYLES = { label: { fontWeight: 'inherit' } };
const LoadableCreateAppDialog = lazy(() => import('./CreateAppDialog'));
const LoadableComputeAppDialog = lazy(() => import('./ComputeAppDialog'));

const Content = styled.div`
  /* 在入口内容覆盖品牌色之前继承主题 AI 色。 */
  --creation-ai-color: var(--color-mingo);

  .sampleChip {
    padding: 7px 10px;
    font-size: 13px;
    line-height: 20px;
    overflow-wrap: anywhere;
  }
  .creationMethods {
    margin-block-end: 24px;
    border-radius: 6px;
    .hap-segmented-item-label {
      min-height: 32px;
      line-height: 32px;
    }
  }
  .creationPrompt {
    --color-mingo: var(--creation-ai-color);
    min-height: 231px;
    border: 1px solid transparent;
    border-radius: 8px;
    background:
      linear-gradient(var(--color-background-card), var(--color-background-card)) padding-box,
      linear-gradient(98.32deg, var(--color-mingo-accent), var(--color-mingo)) border-box;
    &:hover,
    &.focused {
      border-color: transparent;
    }
    .mentionEditor {
      min-height: 181px;
    }
    .sendButton.disabled {
      opacity: 0.12;
    }
    .promptInputFooter {
      padding-block: 2px 0;
      padding-inline: 9px 15px;
      > div {
        gap: 16px;
      }
      .footerStart {
        gap: 5px;
      }
    }
    .creationAttachmentButton {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      padding: 6px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: var(--color-text-secondary);
      cursor: pointer;
      &:hover {
        background: var(--color-background-hover);
      }
    }
  }
`;

export default function CreateAppEntryDialog(props) {
  const {
    actions = [],
    showAi = true,
    projectId,
    myPermissions,
    onAiSubmit = () => {},
    onSave,
    createAppFromEmpty,
    databaseSelector,
    initialMethod,
    onClose = () => {},
  } = props;
  const showCompute =
    isComputeEnabled() && !isSandboxEnvironment() && getFeatureStatus(projectId, VersionProductType.compute) === '1';
  const methods = [
    ...(showAi ? [{ label: _l('AI 创建'), value: 'ai' }] : []),
    ...(showCompute ? [{ label: _l('网站应用'), value: 'compute' }] : []),
    ...(actions.some(action => !action.hidden && action.id === 'createFromEmpty')
      ? [{ label: _l('空白应用'), value: 'blank' }]
      : []),
    ...(actions.some(action => !action.hidden && action.id !== 'createFromEmpty')
      ? [{ label: _l('其他'), value: 'other' }]
      : []),
  ];
  const [method, setMethod] = useState(
    methods.some(item => item.value === initialMethod) ? initialMethod : methods[0]?.value,
  );
  const [visited, setVisited] = useState(() => ({ [method]: true }));
  const [saving, setSaving] = useState(false);
  const [computeValid, setComputeValid] = useState(false);
  const formId = useId();
  const activeMethod = methods.some(item => item.value === method) ? method : methods[0]?.value;

  return (
    <Modal
      open
      title={_l('创建应用')}
      closeIcon={<Icon icon="close" className="Font24 textSecondary" />}
      width={680}
      styles={activeMethod === 'ai' ? AI_MODAL_STYLES : MODAL_STYLES}
      footer={
        ['ai', 'other'].includes(activeMethod) ? null : (
          <Flex justify="flex-end" gap={8}>
            <Button type="text" className="textTertiary" disabled={saving} onClick={onClose}>
              {_l('取消')}
            </Button>
            {activeMethod === 'blank' && (
              <Button type="primary" htmlType="submit" form={formId} loading={saving}>
                {_l('创建')}
              </Button>
            )}
            {activeMethod === 'compute' && (
              <Button
                type="primary"
                htmlType="submit"
                form={`${formId}-compute`}
                disabled={!computeValid || saving}
                loading={saving}
              >
                {_l('创建')}
              </Button>
            )}
          </Flex>
        )
      }
      mask={{ closable: !saving }}
      keyboard={!saving}
      closable={!saving}
      onCancel={() => !saving && onClose()}
    >
      <Content>
        <Segmented
          className="creationMethods"
          styles={METHOD_STYLES}
          block
          options={methods}
          value={activeMethod}
          disabled={saving}
          onChange={value => {
            setMethod(value);
            setVisited(values => ({ ...values, [activeMethod]: true, [value]: true }));
          }}
        />
        <CreateAppEntryContent
          actions={actions}
          showAi={showAi}
          creationMethod={activeMethod}
          projectId={projectId}
          onAiSubmit={onAiSubmit}
          onClose={onClose}
        />
        {(visited.blank || activeMethod === 'blank') && (
          <div hidden={activeMethod !== 'blank'}>
            <Suspense fallback={<LoadDiv className="mTop10" />}>
              <LoadableCreateAppDialog
                embedded
                formId={formId}
                autoFocus={activeMethod === 'blank'}
                onSave={onSave}
                onCancel={onClose}
                onBusyChange={setSaving}
              />
            </Suspense>
          </div>
        )}
        {showCompute && (visited.compute || activeMethod === 'compute') && (
          <div hidden={activeMethod !== 'compute'}>
            <Suspense fallback={<LoadDiv className="mTop10" />}>
              <LoadableComputeAppDialog
                embedded
                projectId={projectId}
                myPermissions={myPermissions}
                formId={`${formId}-compute`}
                autoFocus={activeMethod === 'compute'}
                createAppFromEmpty={createAppFromEmpty}
                onCancel={onClose}
                onBusyChange={setSaving}
                onValidChange={setComputeValid}
              />
            </Suspense>
          </div>
        )}
      </Content>
      {databaseSelector}
    </Modal>
  );
}
