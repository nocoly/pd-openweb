import React from 'react';
import styled from 'styled-components';
import { Flex } from 'ming-ui/antd-components';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { getCurrentProject } from 'src/utils/services/project';
import ConnectAi from './index';

const Page = styled.main`
  height: 100%;
  min-height: 0;
  background: var(--color-background-primary);
  color: var(--color-text-primary);
`;

const Panel = styled(Flex)`
  width: 100%;
  max-width: 800px;
  height: 100%;
  min-height: 0;
  margin-inline: auto;

  > [role='status'] {
    padding: 16px 24px;
  }
`;

function openPersonalAccessTokens() {
  // 工作台需要完整的侧栏，避免继承隐藏侧栏的参数。
  const url = new URL(pathCompletion('/dashboard#connect-ai'), location.origin);
  url.search = '';
  window.open(url.href, '_blank', 'noopener,noreferrer');
}

export default function ConnectAiPage({ match }) {
  const { projectId } = match.params;
  const enabled = md.global.SysSettings.enableAIConnector !== false;

  return (
    <Page>
      <Panel vertical>
        {enabled && getCurrentProject(projectId).projectId ? (
          <ConnectAi key={projectId} projectId={projectId} onOpenPersonalAccessTokens={openPersonalAccessTokens} />
        ) : (
          <div className="textSecondary" role="status">
            {enabled ? _l('当前账号无法访问此组织') : _l('连接 AI 功能未开启')}
          </div>
        )}
      </Panel>
    </Page>
  );
}
