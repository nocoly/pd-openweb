import React from 'react';
import { Icon, Support } from 'ming-ui';
import { Modal } from 'ming-ui/antd-components';
import ConnectAi from './index';

const MODAL_STYLES = {
  container: { padding: 0, position: 'relative', boxShadow: 'none', maxHeight: 'calc(100vh - 48px)' },
  header: {
    padding: '18px 24px 12px',
    marginBottom: 0,
    background: 'linear-gradient(90deg, var(--color-primary-transparent-light), var(--color-background-secondary))',
    borderBottom: '1px solid var(--color-border-secondary)',
    flexShrink: 0,
  },
  title: { color: 'var(--color-text-primary)', fontWeight: 400 },
  body: { display: 'flex', padding: 0 },
  mask: { background: 'var(--color-background-overlay)' },
  close: { insetBlockStart: 18, insetInlineEnd: 20, width: 32, height: 32 },
};

export default function ConnectAiDialog({ projectId, open = true, onCancel, afterClose, onOpenPersonalAccessTokens }) {
  return (
    <Modal
      open={open}
      rootClassName="connectAiDialog"
      width={800}
      footer={null}
      mask={{ closable: true }}
      closeIcon={<Icon icon="close" className="Font20 textSecondary" aria-hidden="true" />}
      onCancel={onCancel}
      afterClose={afterClose}
      styles={MODAL_STYLES}
      title={
        <div>
          <div className="Font18 Bold LineHeight28">{_l('连接 AI')}</div>
          <div className="mTop2 Font13 LineHeight22">
            {_l('连接 HAP 与 AI Agent 工具，助力 AI 编程与自动化')}
            <Support className="mLeft6" type={3} text={_l('使用指南')} href="https://help.mingdao.com/ai/connect-ai" />
          </div>
        </div>
      }
    >
      {/* 切换组织时重新加载对应的令牌和 CLI 策略。 */}
      <ConnectAi key={projectId} projectId={projectId} onOpenPersonalAccessTokens={onOpenPersonalAccessTokens} />
    </Modal>
  );
}
