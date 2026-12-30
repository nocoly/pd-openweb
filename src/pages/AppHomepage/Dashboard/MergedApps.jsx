import React, { lazy, Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { Button, Flex, Tabs } from 'ming-ui/antd-components';
import { navigateTo } from 'src/router/navigation/navigateTo';
import CollectionApps from './CollectionApps';
import RecentApps from './RecentApps';
import { MODULE_TYPES } from './utils';

const Wrapper = styled.div`
  --merged-tab-color: ${({ $themeColor }) => $themeColor};
  padding-block-end: 8px;

  .hap-tabs-nav {
    margin: 0;
    padding-inline: 20px;
    &::before {
      border: none;
    }
  }
  .hap-tabs-tab {
    padding-block: 12px;
    font-size: 14px;
    font-weight: 700;
  }
  .mergedTabIcon {
    display: block;
    width: 24px;
    height: 24px;
    margin-inline-end: 16px;
  }
  .hap-tabs-nav .hap-tabs-tab.hap-tabs-tab-active .hap-tabs-tab-btn,
  .hap-tabs-tab:hover {
    color: var(--merged-tab-color);
  }
  .hap-tabs-ink-bar {
    background: var(--merged-tab-color);
  }
  .mergedAppActions .cardTitle {
    padding: 0;
    gap: 6px;
    .titleBtn {
      margin: 0;
      white-space: nowrap;
    }
  }
  .viewAll {
    color: var(--color-text-tertiary);
  }
  .appContent .autosize {
    height: auto !important;
  }
  .scrollContent {
    max-height: 252px;
    overflow: auto;
  }
`;

const LoadableRecordFav = lazy(() => import('src/pages/AppHomepage/RecordFav'));
const TAB_STYLES = { header: { height: 48, minHeight: 48 } };

export default function MergedApps(props) {
  const {
    projectId,
    tabs,
    loading,
    dashboardColor,
    apps,
    markedApps,
    recentApps,
    recentAppItems,
    appLang,
    onMarkApp,
    onMarkApps,
    onAppSorted,
    onDataCountChange,
    currentTheme,
  } = props;
  const [actionsContainer, setActionsContainer] = useState(null);
  const storageKey = `dashboardMergedTab_${md.global.Account.accountId}_${projectId}`;
  const [tab, setTab] = useState(() => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  });
  const activeTab = tabs.some(item => item.key === tab) ? tab : tabs[0]?.key;
  const firstTabIcon = {
    [MODULE_TYPES.APP_COLLECTION]: currentTheme.appCollectIcon,
    [MODULE_TYPES.RECENT]: currentTheme.recentIcon,
    [MODULE_TYPES.ROW_COLLECTION]: currentTheme.recordFavIcon,
  }[tabs[0]?.key];

  // 配置加载完成后才写缓存，避免默认显隐覆盖上次选中项。
  useEffect(() => {
    if (!loading && activeTab !== undefined) {
      safeLocalStorageSetItem(storageKey, activeTab);
    }
  }, [activeTab, loading, storageKey]);

  return (
    <Wrapper $themeColor={dashboardColor.themeColor}>
      <Tabs
        styles={TAB_STYLES}
        activeKey={activeTab}
        onChange={setTab}
        destroyOnHidden={false}
        tabBarExtraContent={{
          left: firstTabIcon ? <img className="mergedTabIcon" src={firstTabIcon} alt="" /> : null,
          right: (
            <Flex align="center" gap={8}>
              <Flex ref={setActionsContainer} className="mergedAppActions" align="center" />
              {activeTab === String(MODULE_TYPES.ROW_COLLECTION) && (
                <Button type="text" size="small" className="viewAll" onClick={() => navigateTo('/favorite')}>
                  <Flex align="center" gap={4}>
                    {_l('全部')}
                    <Icon icon="arrow-right-border" className="Font16" />
                  </Flex>
                </Button>
              )}
            </Flex>
          ),
        }}
        items={tabs.map(item => {
          let content;

          switch (item.key) {
            case String(MODULE_TYPES.APP_COLLECTION):
              content = (
                <Flex vertical className="appContent">
                  <CollectionApps
                    projectId={projectId}
                    apps={apps}
                    markedApps={markedApps}
                    appLang={appLang}
                    loading={loading}
                    onMarkApp={onMarkApp}
                    onMarkApps={onMarkApps}
                    onAppSorted={onAppSorted}
                    currentTheme={currentTheme}
                    renderHeader={header =>
                      activeTab === item.key && actionsContainer ? createPortal(header, actionsContainer) : null
                    }
                  />
                </Flex>
              );
              break;
            case String(MODULE_TYPES.RECENT):
              content = (
                <Flex vertical className="scrollContent">
                  <RecentApps
                    embedded
                    projectId={projectId}
                    recentApps={recentApps}
                    recentAppItems={recentAppItems}
                    appLang={appLang}
                    loading={loading}
                    onMarkApp={onMarkApp}
                    dashboardColor={dashboardColor}
                    currentTheme={currentTheme}
                  />
                </Flex>
              );
              break;
            case String(MODULE_TYPES.ROW_COLLECTION):
              content = (
                <Flex vertical className="scrollContent">
                  <Suspense fallback={<LoadDiv className="mTop10" />}>
                    <LoadableRecordFav
                      className="pLeft5 pRight5"
                      projectId={projectId}
                      forCard
                      loading={loading}
                      onDataCountChange={onDataCountChange}
                    />
                  </Suspense>
                </Flex>
              );
              break;
            default:
              break;
          }

          return { ...item, disabled: loading, children: content };
        })}
      />
    </Wrapper>
  );
}
