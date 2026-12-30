import React, { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import { Flex, Modal, Skeleton } from 'ming-ui/antd-components';
import ScrollView from 'ming-ui/components/ScrollView';
import useAutoLoadUntilScrollable from 'ming-ui/hooks/useAutoLoadUntilScrollable';
import { getWorkspaceEnv } from 'src/utils/platform/runtime/workspaceEnv';
import { fetchAgentSessionPage } from '../agentService';
import { fetchAppsByIds } from '../appSource';
import { getCurrentAppId, getCurrentProjectId, isAppListPage } from '../buildContext';
import SessionAppFilter from './SessionAppFilter';
import SessionRow from './SessionRow';

const PAGE_SIZE = 30;
const SESSION_ROW_HEIGHT = 36;
const MODAL_STYLES = {
  container: { paddingBlock: 16, height: 'min(560px, calc(100vh - 48px))', display: 'flex', flexDirection: 'column' },
  header: { marginBottom: 8, minHeight: 32, display: 'flex', alignItems: 'center', flexShrink: 0 },
  close: { top: 16, insetInlineEnd: 24 },
  body: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 },
};
const Body = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  /* 类名避开通用的 .searchBox：后台等页面有同名全局样式，会穿透 styled 作用域造成冲突 */
  .sessionSearchBox {
    flex-shrink: 0;
    margin-bottom: 4px;
    height: 36px;
    padding: 0 10px;
    border: 1px solid var(--color-border-primary);
    border-radius: 4px;
    transition: border-color 0.2s ease;
    &:focus-within {
      border-color: var(--color-border-hover);
    }
    .icon-search {
      font-size: 18px;
      color: var(--color-text-tertiary);
    }
    input {
      flex: 1;
      margin: 0 8px;
      border: none;
      outline: none;
      background: transparent;
      font-size: 14px;
      color: var(--color-text-primary);
      &::placeholder {
        color: var(--color-text-secondary);
      }
    }
    .icon-cancel {
      font-size: 16px;
      color: var(--color-text-tertiary);
      cursor: pointer;
      &:hover {
        color: var(--color-text-secondary);
      }
    }
  }
  .sessionListContainer {
    flex: 1;
    min-height: 0;
  }
  .sessionList {
    flex: none;
    .scroll-viewport {
      scroll-snap-type: y mandatory;
    }
    .sessionItem {
      cursor: pointer;
      border-radius: 5px;
      padding: 0 12px;
      height: ${SESSION_ROW_HEIGHT}px;
      scroll-snap-align: start;
      font-size: 15px;
      color: var(--color-text-primary);
      .updateTime {
        margin-left: 12px;
        font-size: 12px;
        color: var(--color-text-disabled);
        white-space: nowrap;
      }
      .operateIcon {
        margin-left: 8px;
        width: 24px;
        height: 24px;
        flex-shrink: 0;
        border-radius: 3px;
        font-size: 14px;
        color: var(--color-text-secondary);
        cursor: pointer;
        display: none;
        justify-content: center;
        align-items: center;
      }
      &:hover,
      &.menuActive {
        background: var(--color-background-hover);
        .operateIcon {
          display: flex;
        }
        .updateTime {
          display: none;
        }
      }
      &.active {
        background: var(--color-mingo-transparent-light);
      }
    }
    .emptyStatus {
      padding: 24px 0;
      font-size: 14px;
      color: var(--color-text-tertiary);
      text-align: center;
    }
  }
`;

function SessionHistoryContent({
  allApps,
  currentSessionId,
  agentName = '',
  currentAppId = '',
  currentAppName = '',
  projectId,
  enableShare = true,
  onSelect = () => {},
  onDeleted = () => {},
}) {
  const [modal, contextHolder] = Modal.useModal();
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [keyword, setKeyword] = useState('');
  const [selectedAppId, setSelectedAppId] = useState(allApps ? currentAppId : '');
  const [appNames, setAppNames] = useState({});
  const appId = allApps ? selectedAppId : currentAppId || selectedAppId;
  const missingAppIds = [
    ...new Set(
      sessions.map(session => session.appId).filter(id => id && !Object.prototype.hasOwnProperty.call(appNames, id)),
    ),
  ].join(',');
  useEffect(() => {
    if (!missingAppIds || (!allApps && currentAppId) || agentName) return undefined;
    let active = true;
    const ids = missingAppIds.split(',');
    fetchAppsByIds(ids)
      .then(apps => {
        if (active)
          setAppNames(previous => ({
            ...previous,
            ...Object.fromEntries(ids.map(id => [id, apps.find(app => app.id === id)?.name || ''])),
          }));
      })
      .catch(() => {
        /* 无权读取应用信息时保留“已关联应用”，仍可打开自己的历史。 */
      });
    return () => {
      active = false;
    };
  }, [missingAppIds, allApps, currentAppId, agentName]);
  const rememberApps = useCallback(
    apps => setAppNames(previous => ({ ...previous, ...Object.fromEntries(apps.map(app => [app.id, app.name])) })),
    [],
  );
  const pageRef = useRef(1);
  const listContainerRef = useRef(null);
  const [listHeight, setListHeight] = useState();
  const scrollViewRef = useRef(null);
  const seqRef = useRef(0); // 每次关键词检索自增，用于丢弃过期的“加载更多”响应
  const loadingMoreRef = useRef(false); // 同步防抖，避免触底事件重复触发
  const searchInputRef = useRef(null); // 搜索框引用：弹窗打开即聚焦

  // 按完整行收敛可视高度，窗口缩放或筛选栏变化时也不在底部露出半行文字。
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setListHeight(Math.floor(entry.contentRect.height / SESSION_ROW_HEIGHT) * SESSION_ROW_HEIGHT);
    });
    observer.observe(listContainerRef.current);
    return () => observer.disconnect();
  }, []);

  // 弹窗打开即聚焦搜索框（Dialog 挂载/动画后再 focus 更稳）
  useEffect(() => {
    const timer = setTimeout(() => searchInputRef.current && searchInputRef.current.focus(), 0);
    return () => clearTimeout(timer);
  }, []);

  // 关键词变化时由后端检索（/api/agent/sessions?keyword=xxx），输入时做防抖
  useEffect(() => {
    const value = keyword.trim();
    const seq = ++seqRef.current;
    pageRef.current = 1;
    loadingMoreRef.current = false;
    const timer = setTimeout(
      () => {
        setIsLoadingMore(false);
        setIsLoading(true);
        fetchAgentSessionPage({ page: 1, size: PAGE_SIZE, keyword: value, agentName, appId, projectId })
          .then(({ items, hasMore: nextHasMore }) => {
            if (seq !== seqRef.current) return;
            setSessions(items);
            setHasMore(nextHasMore);
          })
          .catch(err => {
            if (seq === seqRef.current) {
              setSessions([]);
              setHasMore(false);
            }

            console.error('[agent] fetch sessions failed', err);
          })
          .finally(() => {
            if (seq !== seqRef.current) return;
            setIsLoading(false);
          });
      },
      value ? 300 : 0,
    );

    return () => {
      clearTimeout(timer);
      seqRef.current = seq + 1;
    };
  }, [keyword, agentName, appId, projectId]);

  const handleLoadMore = () => {
    if (isLoading || loadingMoreRef.current || !hasMore) return;
    const seq = seqRef.current;
    const nextPage = pageRef.current + 1;
    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    fetchAgentSessionPage({
      page: nextPage,
      size: PAGE_SIZE,
      keyword: keyword.trim(),
      agentName,
      appId,
      projectId,
    })
      .then(({ items, hasMore: nextHasMore }) => {
        if (seq !== seqRef.current) return;
        pageRef.current = nextPage;
        setSessions(prev => {
          const existed = new Set(prev.map(item => item.sessionId));
          return prev.concat(items.filter(item => !existed.has(item.sessionId)));
        });
        setHasMore(nextHasMore);
      })
      .catch(err => console.error('[agent] load more sessions failed', err))
      .finally(() => {
        if (seq !== seqRef.current) return;
        loadingMoreRef.current = false;
        setIsLoadingMore(false);
      });
  };

  // 同左栏：一页数据经 session-bot- 过滤后可能撑不满弹窗列表，没有滚动条就再也触发不了翻页
  useAutoLoadUntilScrollable({
    scrollViewRef,
    hasMore,
    loading: isLoading,
    loadingMore: isLoadingMore,
    contentKey: sessions.length,
    onLoadMore: handleLoadMore,
  });

  const handleRenamed = (sessionId, newTitle) => {
    setSessions(prev => prev.map(s => (s.sessionId === sessionId ? { ...s, title: newTitle } : s)));
  };

  const handleDeleted = sessionId => {
    setSessions(prev => prev.filter(s => s.sessionId !== sessionId));
    onDeleted(sessionId);
  };

  return (
    <>
      {contextHolder}
      <Body>
        <div className="sessionSearchBox t-flex t-items-center">
          <i className="icon-search" />
          <input
            ref={searchInputRef}
            value={keyword}
            placeholder={_l('搜索历史对话')}
            onChange={e => setKeyword(e.target.value)}
          />
          {!!keyword && <i className="icon-cancel" onClick={() => setKeyword('')} />}
        </div>
        {!agentName && (
          <Flex align="center" justify="space-between" style={{ paddingBlock: 4 }}>
            <span className="textTertiary Font12">
              {appId
                ? _l('应用：%0', appNames[appId] || (appId === currentAppId ? currentAppName : '') || _l('当前应用'))
                : _l('全部')}
            </span>
            {(allApps || !currentAppId) && (
              <SessionAppFilter
                projectId={projectId}
                value={selectedAppId}
                onChange={setSelectedAppId}
                onOptions={rememberApps}
              />
            )}
          </Flex>
        )}
        <Flex ref={listContainerRef} vertical className="sessionListContainer">
          <ScrollView
            ref={scrollViewRef}
            className="sessionList"
            style={{ height: listHeight }}
            onScrollEnd={handleLoadMore}
          >
            {isLoading ? (
              <Skeleton
                className="pAll20"
                active
                paragraph={{
                  rows: 4,
                  width: [100, '100%', '100%', '50%'],
                }}
              />
            ) : !sessions.length ? (
              <div className="emptyStatus">{keyword ? _l('未找到相关对话') : _l('暂无历史对话')}</div>
            ) : (
              <React.Fragment>
                {sessions.map(item => (
                  <SessionRow
                    key={item.sessionId}
                    item={{ ...item, appName: item.appName || appNames[item.appId] || '' }}
                    showAppName={!agentName && (allApps || (!currentAppId && !appId))}
                    modal={modal}
                    showUpdateTime
                    enableShare={enableShare}
                    active={currentSessionId && item.sessionId === currentSessionId}
                    onSelect={onSelect}
                    onRenamed={handleRenamed}
                    onDeleted={handleDeleted}
                  />
                ))}
                {isLoadingMore && <LoadDiv className="mTop6 mBottom6" size={20} />}
              </React.Fragment>
            )}
          </ScrollView>
        </Flex>
      </Body>
    </>
  );
}

export default function SessionHistory({ onClose = () => {}, projectId, drawerSessionScope, ...props }) {
  const env = getWorkspaceEnv();
  const allApps = drawerSessionScope === 'global';
  const currentAppId =
    props.agentName || allApps || isAppListPage() ? '' : drawerSessionScope || getCurrentAppId() || env.appId || '';
  // 应用内历史始终按应用所属组织查询，避免首页与会话详情传入不同组织导致列表骤减。
  const historyProjectId =
    (currentAppId && env.appId === currentAppId && env.projectId) ||
    projectId ||
    env.projectId ||
    getCurrentProjectId();
  return (
    <Modal
      open
      mask={{ closable: true }}
      keyboard
      width={800}
      centered
      title={_l('对话历史')}
      footer={null}
      styles={MODAL_STYLES}
      onCancel={onClose}
    >
      <SessionHistoryContent
        allApps={allApps}
        currentAppId={currentAppId}
        currentAppName={env.appId === currentAppId ? env.appName : ''}
        projectId={historyProjectId}
        {...props}
      />
    </Modal>
  );
}

SessionHistory.propTypes = {
  drawerSessionScope: PropTypes.string,
  currentSessionId: PropTypes.string,
  // 仅展示该 agent 名下的会话（如帮助中心 help-agent）；空则不过滤
  agentName: PropTypes.string,
  // 会话行是否提供「分享」：智能客服不支持会话分享
  enableShare: PropTypes.bool,
  onSelect: PropTypes.func,
  onDeleted: PropTypes.func,
  onClose: PropTypes.func,
};
