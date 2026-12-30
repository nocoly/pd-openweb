import React from 'react';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { Button, Flex } from 'ming-ui/antd-components';
import ConfigLayout from '../config/components/ConfigLayout';

const Page = styled(Flex)`
  height: 100%;
  min-height: 0;
  background: var(--color-background-primary);
  color: var(--color-text-primary);
`;

const Header = styled.header`
  height: 56px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--color-border-secondary);
`;

const HeaderInner = styled(Flex)`
  height: 100%;
  width: ${props => (props.$embedded ? '100%' : 'calc(100% - 48px)')};
  max-width: ${props => (props.$embedded ? 'none' : '1280px')};
  margin-inline: auto;
  padding-inline: ${props => (props.$embedded ? '20px' : '8px')};
  .backButton {
    max-width: 100%;
    height: 36px;
    padding: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--color-text-primary);
    .icon {
      font-size: 20px;
      color: var(--color-text-secondary);
    }
    .appName {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
`;

const Workspace = styled(Flex)`
  flex: 1;
  min-width: 0;
  min-height: 0;
  width: ${props => (props.$embedded ? '100%' : 'calc(100% - 48px)')};
  max-width: ${props => (props.$embedded ? 'none' : '1280px')};
  margin-inline: auto;
  .configLayout {
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .configActions {
    flex-shrink: 0;
    border-top: 1px solid var(--color-border-secondary);
    padding-block-start: 16px;
  }
`;

// 页面与 iframe 共用布局，仅根据实际承载窗口调整工作区宽度。
export default function LandingLayout({ appName, tabs = [], onClose, contextHolder, loading, children, ...props }) {
  const embedded = window.parent !== window;

  // 首屏信息就绪前只展示 Loading，避免临时标题和禁用导航闪现。
  if (loading && !appName) {
    return (
      <Page vertical>
        {contextHolder}
        <Flex align="center" justify="center" className="flex">
          <LoadDiv />
        </Flex>
      </Page>
    );
  }

  return (
    <Page vertical>
      <Header>
        <HeaderInner align="center" $embedded={embedded}>
          <Button type="text" className="backButton" onClick={onClose} icon={<Icon icon="backspace" />}>
            <span className="appName" title={appName}>
              {appName || _l('OAuth 配置')}
            </span>
          </Button>
        </HeaderInner>
      </Header>
      <Workspace vertical $embedded={embedded}>
        {tabs.length ? (
          <ConfigLayout {...props} tabs={tabs} contextHolder={contextHolder} loading={loading}>
            {children}
          </ConfigLayout>
        ) : (
          <>
            {contextHolder}
            {loading ? (
              <Flex align="center" justify="center" className="flex">
                <LoadDiv />
              </Flex>
            ) : (
              children
            )}
          </>
        )}
      </Workspace>
    </Page>
  );
}
