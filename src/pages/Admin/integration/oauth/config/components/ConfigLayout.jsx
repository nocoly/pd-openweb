import React from 'react';
import cx from 'classnames';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import { Button, Flex } from 'ming-ui/antd-components';

const Tabs = styled(Flex)`
  box-sizing: content-box;
  width: 190px;
  flex-shrink: 0;
  padding: 20px 8px 0;
  background: var(--color-background-card);
  border-right: 1px solid var(--color-border-secondary);
  .tabItem {
    height: 40px;
    line-height: 40px;
    font-size: 13px;
    font-weight: 400;
    padding-inline: 20px;
    text-align: start;
    justify-content: flex-start;
    position: relative;
    border-radius: 4px;
    &:not(:disabled) {
      color: var(--color-text-primary);
    }
    &.active,
    &.active:not(:disabled):hover,
    &.active:not(:disabled):active {
      background: var(--color-primary-transparent-light);
      &::before {
        content: '';
        position: absolute;
        inset-inline-start: 0;
        width: 3px;
        height: 18px;
        border-radius: 10px;
        background: var(--color-primary);
      }
    }
  }
`;

export const ConfigContent = styled(Flex).attrs({ vertical: true })`
  flex: 1;
  min-width: 0;
  min-height: 0;
  padding: 20px;
  overflow: hidden;
`;

export const ScopeContent = styled(ConfigContent)`
  .scopeToolbar {
    min-height: 24px;
    flex-shrink: 0;
  }
  .scopeAction {
    height: auto;
    padding: 0;
    font-weight: 400;
  }
  .scopeList {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    .noDataContent,
    .appList {
      flex: 1;
      min-height: 0;
    }
  }
`;

// 配置导航和加载状态独立于外层容器，确认框 holder 始终随布局保留。
export default function ConfigLayout({ tabs, activeTab, onTabChange, loading, contextHolder, children }) {
  return (
    <>
      {/* 加载页切换不能卸载确认框，否则退出动画无法释放确认状态。 */}
      {contextHolder}
      <Flex className="h100 configLayout">
        <Tabs vertical>
          {tabs.map(item => (
            <Button
              key={item.key}
              type="text"
              className={cx('tabItem', { active: activeTab === item.key })}
              disabled={item.disabled}
              onClick={() => onTabChange(item.key)}
            >
              {item.label}
            </Button>
          ))}
        </Tabs>
        {loading ? (
          <ConfigContent align="center" justify="center">
            <LoadDiv />
          </ConfigContent>
        ) : (
          children
        )}
      </Flex>
    </>
  );
}
