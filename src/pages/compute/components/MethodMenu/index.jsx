import React, { lazy, Suspense, useState } from 'react';
import { Icon } from 'ming-ui';
import { Button, Dropdown, Flex, Tooltip } from 'ming-ui/antd-components';
import { canMentionCompute, queuePendingMingoTask } from 'src/components/Agent/promptAgents';
import { MINGO_TASK_TYPE } from 'src/components/Mingo/ChatBot/enum';
import { isProjectMingoEnabled } from 'src/components/Mingo/permission';
import mingoAvatar from 'src/pages/chat/containers/ChatList/Mingo/images/mingo.png';
import { emitter } from 'src/utils/platform/browser/dom';

const ConnectAiDialog = lazy(() => import('src/pages/ConnectAi/ConnectAiDialog'));

export default function MethodMenu({ mode = 'create', projectId, computeId, createSource, disabled = false, tooltip }) {
  const [open, setOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);
  if (!projectId) return null;

  const editing = mode === 'edit';
  const fromMingo = createSource === 'mingo';
  const aiConnectorEnabled = window.md?.global?.SysSettings?.enableAIConnector !== false;
  const methods = [
    {
      key: 'mingo',
      label: _l('使用 Mingo'),
      icon: <img src={mingoAvatar} width={26} height={26} className="circle" alt="" />,
      unavailable: !isProjectMingoEnabled(projectId) || !canMentionCompute(projectId),
      reason:
        editing && !fromMingo
          ? _l('此项目使用本地工具开发，暂不支持使用 Mingo 修改。')
          : editing && !computeId
            ? _l('缺少 Compute 标识')
            : '',
    },
  ];

  if (aiConnectorEnabled) {
    methods.push({
      key: 'connect',
      label: _l('连接其他 AI 工具'),
      icon: <Icon icon="workflow_c" style={{ fontSize: 26, color: 'var(--color-mingo)' }} aria-hidden="true" />,
      reason: editing && fromMingo ? _l('此项目由 Mingo 创建，暂不支持使用本地 AI 工具修改。') : '',
    });
  }

  const items = [
    {
      type: 'group',
      label: <span className="Font12 textTertiary">{editing ? _l('选择修改方式') : _l('选择创建方式')}</span>,
      children: methods.map(({ key, label, icon, reason, unavailable }) => {
        const option = (
          <Flex
            align="center"
            gap={8}
            tabIndex={reason ? 0 : undefined}
            aria-disabled={reason ? true : undefined}
            aria-label={reason ? `${label}，${reason}` : undefined}
            style={{ minHeight: 52, paddingInline: 12 }}
          >
            <Flex align="center" style={{ opacity: reason ? 0.45 : 1 }}>
              {icon}
            </Flex>
            <span className="flex">{label}</span>
            {reason && <Icon icon="info_outline" aria-hidden="true" />}
          </Flex>
        );
        return {
          key,
          disabled: Boolean(reason || unavailable),
          onClick: reason || unavailable || disabled ? undefined : () => selectMethod(key),
          style: reason ? { backgroundColor: 'var(--color-background-tertiary)' } : undefined,
          label: reason ? (
            <Tooltip
              title={reason}
              placement={key === 'mingo' ? 'top' : 'bottom'}
              trigger={['hover', 'focus', 'click']}
              maxWidth={250}
            >
              {option}
            </Tooltip>
          ) : (
            option
          ),
        };
      }),
    },
  ];

  function selectMethod(key) {
    setOpen(false);
    if (key === 'mingo') {
      queuePendingMingoTask({
        type: MINGO_TASK_TYPE.MINGDAO_HELP_ASSISTANT,
        computeEntry: editing ? { projectId, computeId, editing: true } : { projectId },
      });
      emitter.emit('SET_MINGO_VISIBLE', { mingoWindowed: false });
    } else if (key === 'connect') {
      setConnecting(true);
    }
  }

  const menuOpen = !disabled && open;
  const dropdown = (
    <Dropdown
      disabled={disabled}
      open={menuOpen}
      onOpenChange={setOpen}
      trigger={['click']}
      placement="bottomRight"
      styles={{ item: { padding: 0 } }}
      menu={{ items, style: { width: editing ? 300 : 340, maxWidth: 'calc(100vw - 24px)' } }}
    >
      <Button
        type={editing ? 'default' : 'primary'}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        icon={<Icon icon={editing ? 'edit' : 'add1'} />}
      >
        {editing ? _l('修改 Compute') : _l('创建 Compute')}
        <Icon icon={menuOpen ? 'arrow-up-border' : 'arrow-down-border'} aria-hidden="true" />
      </Button>
    </Dropdown>
  );

  return (
    <>
      {tooltip ? (
        <Tooltip title={tooltip} trigger={['hover', 'focus']}>
          <span tabIndex={disabled ? 0 : undefined} style={{ display: 'inline-flex' }}>
            {dropdown}
          </span>
        </Tooltip>
      ) : (
        dropdown
      )}
      {aiConnectorEnabled && connecting && (
        <Suspense fallback={null}>
          <ConnectAiDialog projectId={projectId} onCancel={() => setConnecting(false)} />
        </Suspense>
      )}
    </>
  );
}
