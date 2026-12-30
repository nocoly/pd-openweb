import React, { useState } from 'react';
import cx from 'classnames';
import styled from 'styled-components';
import { getRgbaByColor } from 'src/utils/platform/theme/color';
import RecentOrCollectAppList from './RecentOrCollectAppList';

const Wrapper = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;

  .tabList {
    display: flex;
    padding: 0 20px;
    .tabItem {
      display: flex;
      align-items: center;
      padding: 8px 16px;
      position: relative;
      cursor: pointer;
      border-radius: 4px;
      font-size: 14px;
      font-weight: bold;
      &::after {
        content: '';
        position: absolute;
        height: 3px;
        left: 8px;
        right: 8px;
        bottom: 0px;
        display: inline-block;
      }
      &.isCur {
        font-weight: bold;
        color: ${({ $themeColor }) => $themeColor};
        &::after {
          background-color: ${({ $themeColor }) => $themeColor};
        }
        &:hover {
          background: var(--color-background-primary) !important;
        }
      }
      &:hover {
        background: var(--color-background-hover);
      }
    }
  }
  .overflowAuto {
    overflow: auto;
  }
  &.embedded {
    .cardTitle {
      height: 36px;
      padding: 0;
    }
    .tabItem {
      padding: 4px 12px;
      font-size: 12px;
      &::after {
        display: none;
      }
      &.isCur {
        background: ${({ $themeColor }) => getRgbaByColor($themeColor, '0.08')};
        &:hover {
          background: ${({ $themeColor }) => getRgbaByColor($themeColor, '0.08')} !important;
        }
      }
    }
  }
`;

const getTabs = () => [
  { key: 'app', text: _l('应用') },
  { key: 'item', text: _l('应用项') },
];

export default function RecentApps(props) {
  const { projectId, onMarkApp, recentApps, appLang, recentAppItems, dashboardColor, loading, currentTheme, embedded } =
    props;
  const [currentTab, setCurrentTab] = useState('app');

  return (
    <Wrapper $themeColor={dashboardColor.themeColor} className={cx({ embedded })}>
      <div className="cardTitle">
        {!embedded && (
          <div className="titleText">
            {currentTheme.recentIcon && <img src={currentTheme.recentIcon} />}
            {_l('最近使用')}
          </div>
        )}
        <div className="tabList">
          {getTabs().map(item => {
            return (
              <div
                key={item.key}
                className={cx('tabItem', { isCur: item.key === currentTab })}
                onClick={() => setCurrentTab(item.key)}
              >
                {item.text}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex overflowAuto">
        <RecentOrCollectAppList
          projectId={projectId}
          apps={currentTab === 'app' ? recentApps : recentAppItems}
          appLang={appLang}
          onMarkApp={onMarkApp}
          loading={loading}
          draggable={false}
        />
      </div>
    </Wrapper>
  );
}
