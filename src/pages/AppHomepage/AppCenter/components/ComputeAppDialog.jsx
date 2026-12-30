import React, { useEffect, useId, useRef, useState } from 'react';
import { generate } from '@ant-design/colors';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Button, Checkbox, Flex, Input, Modal } from 'ming-ui/antd-components';
import ComputeWebsiteCreate from 'src/components/ComputeWebsiteCreate';
import ComputeWebsiteSelect from 'src/components/ComputeWebsiteSelect';
import { getThemeColors } from 'src/utils/services/project';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';

const DEFAULT_PUBLISH_TO = ['pc'];
const MODAL_STYLES = {
  container: {
    padding: '24px 24px 20px',
    minHeight: 564,
    display: 'flex',
    flexDirection: 'column',
    borderRadius: 8,
    boxShadow: 'none',
  },
  header: { marginBottom: 26 },
  body: { flex: 1 },
  title: { fontSize: 18, lineHeight: '26px', fontWeight: 700, color: 'var(--color-text-primary)' },
  close: { insetBlockStart: 16, insetInlineEnd: 16, width: 24, height: 24, color: 'var(--color-text-secondary)' },
  footer: { marginTop: 46 },
};
const Content = styled(Flex)`
  font-size: 13px;
  color: var(--color-text-primary);
  padding-block-end: 12px;

  .description {
    color: var(--color-text-secondary);
    line-height: 18px;
  }
  .appNameInput {
    height: 36px;
    border-radius: 6px;
  }
  .publishLabel {
    flex-shrink: 0;
    line-height: 22px;
  }
  .publishHint {
    color: var(--color-text-tertiary);
    line-height: 20px;
  }
`;

export default function ComputeAppDialog({
  onCancel,
  isEdit = false,
  record,
  projectId,
  myPermissions = [],
  createAppFromEmpty,
  onAppChange,
  embedded = false,
  autoFocus = true,
  formId,
  onBusyChange,
  onValidChange,
}) {
  const appNameId = useId();
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (embedded && autoFocus) nameInputRef.current?.focus({ preventScroll: true });
  }, [embedded, autoFocus]);
  const [name, setName] = useState(isEdit ? record?.name || '' : '');
  const [computeId, setComputeId] = useState(isEdit ? record?.externalLinkId : undefined);
  const [publishTo, setPublishTo] = useState(() =>
    isEdit
      ? [!record?.pcDisplay && 'pc', !record?.webMobileDisplay && 'webMobile', !record?.appDisplay && 'app'].filter(
          Boolean,
        )
      : DEFAULT_PUBLISH_TO,
  );
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const selectedId = typeof computeId === 'string' ? computeId.trim() : '';
  const canSubmit =
    !!projectId && projectId !== 'external' && !!name.trim() && !!selectedId && (!isEdit || !!record?.id);

  useEffect(() => {
    onValidChange?.(canSubmit);
  }, [canSubmit, onValidChange]);

  const handleCancel = () => {
    if (!pending.current) onCancel();
  };

  const handleSubmit = async () => {
    if (pending.current || !canSubmit) return;
    pending.current = true;
    setSaving(true);
    onBusyChange?.(true);

    try {
      const appInfo = {
        projectId,
        name: name.trim(),
        computeId: selectedId,
        pcDisplay: !publishTo.includes('pc'),
        webMobileDisplay: !publishTo.includes('webMobile'),
        appDisplay: !publishTo.includes('app'),
      };
      let result;

      if (isEdit) {
        result = await onAppChange({ ...appInfo, appId: record.id });
      } else {
        const colors = getThemeColors(projectId);
        const iconColor = colors[_.random(0, colors.length - 1)];
        result = await createAppFromEmpty({
          ...appInfo,
          createType: 2,
          icon: '0_lego',
          iconColor,
          navColor: iconColor,
          lightColor: generate(iconColor)[0],
        });
      }

      if (mounted.current && (isEdit ? result?.data : result === true)) {
        alert(isEdit ? _l('保存成功') : _l('创建成功'));
        onCancel();
      }
    } catch (error) {
      if (mounted.current) alertIfNotUnauthorized(error, isEdit ? _l('保存失败') : _l('创建失败'), 2);
    } finally {
      pending.current = false;
      if (mounted.current) {
        setSaving(false);
        onBusyChange?.(false);
      }
    }
  };

  const content = (
    <Content vertical gap={24}>
      <Flex justify="space-between" align="center" gap={8}>
        <div className="description">{_l('选择用代码开发并部署在 Compute 上的网站应用，添加到工作台，供成员访问')}</div>
        {embedded && !isEdit && (
          <ComputeWebsiteCreate
            projectId={projectId}
            myPermissions={myPermissions}
            disabled={saving}
            onCancel={handleCancel}
          />
        )}
      </Flex>
      <Flex vertical gap={24}>
        <Flex vertical gap={8}>
          <label className="Bold" htmlFor={appNameId}>
            {_l('名称')}
          </label>
          <Input
            ref={nameInputRef}
            id={appNameId}
            className="appNameInput"
            autoFocus={autoFocus && !embedded}
            value={name}
            onChange={event => setName(event.target.value)}
            disabled={saving}
            placeholder={_l('请输入应用名称')}
          />
        </Flex>
        <ComputeWebsiteSelect
          projectId={projectId}
          defaultValue={isEdit ? record?.externalLinkId : undefined}
          onChange={setComputeId}
          disabled={saving}
        />
        <Flex vertical gap={8}>
          <Flex gap={28}>
            <div className="publishLabel Bold">{_l('发布到')}</div>
            <Checkbox.Group value={publishTo} onChange={setPublishTo} disabled={saving}>
              <Flex gap={48} wrap>
                <Checkbox value="pc">{_l('PC端')}</Checkbox>
                <Checkbox value="webMobile">{_l('Web移动端')}</Checkbox>
                <Checkbox value="app">{_l('APP')}</Checkbox>
              </Flex>
            </Checkbox.Group>
          </Flex>
          <div className="publishHint">{_l('设置用户在哪些设备环境下可见此应用，管理员在 PC 端始终可见')}</div>
        </Flex>
      </Flex>
    </Content>
  );

  if (embedded) {
    return (
      <form
        id={formId}
        onSubmit={event => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          return handleSubmit();
        }}
      >
        {content}
      </form>
    );
  }

  return (
    <Modal
      open
      title={_l('编辑网站应用')}
      closeIcon={<Icon icon="close" className="Font24 textSecondary" />}
      width={680}
      styles={MODAL_STYLES}
      mask={{ closable: !saving }}
      keyboard={!saving}
      closable={!saving}
      onCancel={handleCancel}
      footer={
        <Flex justify="flex-end" gap={8}>
          <Button type="text" className="textTertiary" disabled={saving} onClick={handleCancel}>
            {_l('取消')}
          </Button>
          <Button type="primary" disabled={!canSubmit || saving} loading={saving} onClick={handleSubmit}>
            {_l('保存')}
          </Button>
        </Flex>
      }
    >
      {content}
    </Modal>
  );
}
