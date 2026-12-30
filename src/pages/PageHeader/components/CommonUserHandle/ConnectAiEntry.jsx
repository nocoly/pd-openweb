import React, { lazy, Suspense, useState } from 'react';
import { Icon } from 'ming-ui';
import { Button } from 'ming-ui/antd-components';
import { pathCompletion } from 'src/utils/platform/navigation/path';

const ConnectAiDialog = lazy(() => import('src/pages/ConnectAi/ConnectAiDialog'));

function ConnectAiEntry({ projectId }) {
  const [visible, setVisible] = useState(false);

  // 从连接弹层进入设置中的个人访问令牌列表。
  const openPersonalAccessTokens = () => {
    setVisible(false);

    if (typeof window.openSettingDrawer === 'function') {
      window.openSettingDrawer({ navType: 'auth', authTab: 'pat' });
      return;
    }

    location.href = pathCompletion('/dashboard');
  };

  return (
    <>
      <Button
        className="mRight12"
        color="var(--color-mingo)"
        style={{ border: '1px solid currentColor' }}
        variant="text"
        shape="round"
        icon={<Icon icon="workflow_c" className="Font18" aria-hidden="true" />}
        onClick={() => setVisible(true)}
      >
        <span className="bold textPrimary">{_l('连接 AI')}</span>
      </Button>
      {visible && (
        <Suspense fallback={null}>
          <ConnectAiDialog
            projectId={projectId}
            onCancel={() => setVisible(false)}
            onOpenPersonalAccessTokens={openPersonalAccessTokens}
          />
        </Suspense>
      )}
    </>
  );
}

export default ConnectAiEntry;
