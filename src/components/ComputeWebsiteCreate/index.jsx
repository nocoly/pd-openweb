import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Button, Dropdown } from 'ming-ui/antd-components';
import { canMentionCompute, queuePendingMingoTask } from 'src/components/Agent/promptAgents';
import { MINGO_TASK_TYPE } from 'src/components/Mingo/ChatBot/enum';
import { isProjectMingoEnabled } from 'src/components/Mingo/permission';
import { PERMISSION_ENUM } from 'src/utils/domain/security/permission';
import { emitter } from 'src/utils/platform/browser/dom';
import {
  FEATURE_PERMISSION,
  getMyPermissions,
  hasFeaturePermission,
  hasPermission,
} from 'src/utils/services/security/permission';

const ConnectAiDialog = lazy(() => import('src/pages/ConnectAi/ConnectAiDialog'));
const MENU_STYLE = {
  paddingBlock: 4,
  border: '1px solid var(--color-border-secondary)',
  borderRadius: 6,
  fontSize: 12,
  lineHeight: '18px',
};
const DROPDOWN_STYLES = { item: { boxSizing: 'border-box', minHeight: 44, fontSize: 13 } };

const CreateButton = styled(Button)`
  flex: none;
  height: auto;
  padding: 0;
  font-size: inherit;
  font-weight: 400;
`;

export default function ComputeWebsiteCreate({ projectId, myPermissions, disabled = false, onCancel }) {
  const buttonRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [connectAiOpen, setConnectAiOpen] = useState(null);
  const [permissions, setPermissions] = useState(null);
  const canCreate = hasFeaturePermission(projectId, FEATURE_PERMISSION.CREATE_COMPUTE);

  // 工作台已提供组织权限，自定义页面进入网站标签后按需读取。
  useEffect(() => {
    if (myPermissions !== undefined || canCreate || !projectId || projectId === 'external') return;
    let active = true;
    getMyPermissions(projectId, false)
      .then(ids => {
        if (active) setPermissions({ projectId, ids });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [projectId, myPermissions, canCreate]);

  const permissionIds = myPermissions ?? (permissions?.projectId === projectId ? permissions?.ids : undefined);
  if (!canCreate && !hasPermission(permissionIds || [], PERMISSION_ENUM.CREATE_COMPUTE_FEATURE)) return null;

  const mingoEnabled = canMentionCompute(projectId) && isProjectMingoEnabled(projectId);
  const open = menuOpen && !disabled;

  return (
    <>
      <Dropdown
        autoFocus
        disabled={disabled}
        open={open}
        onOpenChange={setMenuOpen}
        trigger={['click']}
        placement="bottomRight"
        styles={DROPDOWN_STYLES}
        menu={{
          style: MENU_STYLE,
          items: [
            {
              key: 'creationMethods',
              type: 'group',
              label: <span className="Font12 textTertiary">{_l('选择创建方式')}</span>,
              children: [
                { key: 'mingo', label: _l('使用 Mingo'), disabled: !mingoEnabled },
                ...(window.md?.global?.SysSettings?.enableAIConnector !== false
                  ? [{ key: 'connectAi', label: _l('连接其他 AI 工具') }]
                  : []),
              ],
            },
          ],
          onClick: ({ key }) => {
            if (disabled) return;
            setMenuOpen(false);
            if (key === 'connectAi') {
              setConnectAiOpen(true);
            } else if (key === 'mingo' && mingoEnabled) {
              queuePendingMingoTask({
                type: MINGO_TASK_TYPE.MINGDAO_HELP_ASSISTANT,
                computeEntry: { projectId },
              });
              onCancel();
              emitter.emit('SET_MINGO_VISIBLE', { mingoWindowed: false });
            }
          },
        }}
      >
        <CreateButton
          ref={buttonRef}
          type="link"
          htmlType="button"
          disabled={disabled}
          aria-haspopup="menu"
          aria-expanded={open}
          icon={<Icon icon={open ? 'expand_less' : 'expand_more'} className="textTertiary" aria-hidden="true" />}
          iconPlacement="end"
        >
          {_l('创建网站应用')}
        </CreateButton>
      </Dropdown>
      {connectAiOpen !== null && (
        <Suspense fallback={null}>
          <ConnectAiDialog
            projectId={projectId}
            open={connectAiOpen}
            onCancel={() => setConnectAiOpen(false)}
            afterClose={() => {
              setConnectAiOpen(null);
              buttonRef.current?.focus({ preventScroll: true });
            }}
          />
        </Suspense>
      )}
    </>
  );
}
