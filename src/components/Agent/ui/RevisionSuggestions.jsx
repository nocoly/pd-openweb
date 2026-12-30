import React, { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import styled from 'styled-components';
import { Flex, Skeleton } from 'ming-ui/antd-components';
import appManagement from 'src/api/appManagement';
import processVersion from 'src/pages/workflow/api/processVersion';
import { createAgentSessionId, getCompletedText, requestAgentStream } from '../agentService';
import { fetchAppItems, getAppItems } from '../appItems';

const SuggestionList = styled.div`
  .revisionSuggestion {
    display: block;
    width: 100%;
    padding: 10px 6px;
    border: 0;
    border-bottom: 1px solid var(--color-border-secondary);
    background: transparent;
    color: var(--color-text-primary);
    text-align: start;
    cursor: pointer;
    font-size: 14px;
    line-height: 20px;
    &:last-child {
      border-bottom: 0;
    }
    &:hover {
      background: var(--color-background-hover);
    }
    &:focus-visible {
      outline: 2px solid var(--color-mingo);
      outline-offset: 2px;
    }
  }
  .suggestionTitle {
    min-width: 0;
    flex: 1;
  }
  .suggestionType {
    flex-shrink: 0;
    font-size: 11px;
  }
  .suggestionDescription {
    font-size: 12px;
    line-height: 20px;
    color: var(--color-text-tertiary);
  }
`;

export function parseRevisionSuggestions(raw) {
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const types = ['worksheet', 'role', 'workflow', 'custom_page'];
    return Array.isArray(data?.suggestions)
      ? data.suggestions
          .filter(
            item =>
              item &&
              types.includes(item.type) &&
              typeof item.title === 'string' &&
              item.title.trim() &&
              typeof item.description === 'string',
          )
          .slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

const summarizeAppItems = items =>
  items.map(({ type, name, remark, groupName }) => ({
    type: type === 'worksheet' ? 0 : type === 'custom_page' ? 1 : type,
    name,
    remark,
    groupName,
  }));

function RevisionSuggestions({ appInfo, projectId, onSelect, onLoadingChange }, ref) {
  const [refreshKey, setRefreshKey] = useState('0');
  const [result, setResult] = useState({ items: [], status: 'loading' });
  const appId = appInfo?.id;
  const language = getCurrentLang();
  // 默认重开复用缓存，只有用户主动换批才生成唯一键，避免重挂后再次命中旧的“第1批”。
  useImperativeHandle(ref, () => ({ refresh: () => setRefreshKey(createAgentSessionId()) }), []);
  const summary = JSON.stringify({
    name: appInfo?.name || '',
    remark: typeof appInfo?.description === 'string' ? appInfo.description.replace(/<[^>]*>/g, '').slice(0, 200) : '',
    items: summarizeAppItems(getAppItems(appInfo)),
  });
  useEffect(() => {
    if (!appId || !projectId) return undefined;
    const controller = new AbortController();
    let failed = false;
    let text = '';
    let completedData;
    const timer = setTimeout(async () => {
      setResult({ items: [], status: 'loading' });
      onLoadingChange?.(true);
      try {
        const appSummary = JSON.parse(summary);
        const [roleResult, workflowResult, itemResult] = await Promise.allSettled([
          appManagement.getAppRoleSummary({ appId }, { silent: true }),
          processVersion.listAll({ relationId: appId }, { silent: true }),
          appSummary.items.length
            ? appSummary.items
            : fetchAppItems(appId, { abortController: controller }).then(summarizeAppItems),
        ]);
        if (controller.signal.aborted) return;
        appSummary.items = itemResult.status === 'fulfilled' ? itemResult.value : undefined;
        const roleInfos = roleResult.status === 'fulfilled' ? roleResult.value?.roleInfos : null;
        const workflowGroups = workflowResult.status === 'fulfilled' ? workflowResult.value : null;
        // 查询失败或不可见保持“未知”，不能把它们当成应用没有角色/流程。
        const roles = Array.isArray(roleInfos)
          ? roleInfos
              .filter(item => item?.roleId)
              .map(({ name, description }) => ({
                name,
                ...(typeof description === 'string' ? { remark: description } : {}),
              }))
          : null;
        const workflows = Array.isArray(workflowGroups)
          ? workflowGroups.flatMap(group =>
              Array.isArray(group?.processList)
                ? group.processList
                    .filter(item => item?.id)
                    .map(({ name, explain }) => ({
                      name,
                      ...(typeof explain === 'string' ? { remark: explain } : {}),
                    }))
                : [],
            )
          : null;
        await requestAgentStream(
          {
            sessionId: createAgentSessionId(),
            agentName: 'app-revision-recommender',
            message: '生成当前应用的搭建推荐',
            projectId,
            appId,
            context: {
              // 服务端在存在 currentApp 时只从其中读取 appId。应用名称已包含在 appInfo 中。
              appInfo: appSummary,
              roles,
              workflows,
              language,
              refreshKey: String(refreshKey),
            },
          },
          {
            onEvent: event => {
              if (controller.signal.aborted) return;
              if (event.eventName === 'error') failed = true;
              if (event.eventName === 'text-delta') text += event.payload.delta || '';
              if (event.eventName === 'completed') {
                completedData = event.payload.data;
                text = getCompletedText(completedData) || text;
              }
            },
          },
          controller.signal,
        );
        if (!controller.signal.aborted) {
          const items = parseRevisionSuggestions(completedData?.suggestions ? completedData : text);
          setResult({ items, status: failed || !items.length ? 'error' : 'done' });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ items: [], status: 'error' });
      } finally {
        if (!controller.signal.aborted) onLoadingChange?.(false);
      }
    }, 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [appId, projectId, summary, language, refreshKey, onLoadingChange]);
  const typeLabels = { worksheet: _l('工作表'), role: _l('角色'), workflow: _l('流程'), custom_page: _l('页面') };
  return (
    <SuggestionList>
      {result.status === 'loading' ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : result.items.length ? (
        result.items.map((item, index) => (
          <button
            type="button"
            key={`${item.type}:${item.title}:${index}`}
            className="revisionSuggestion"
            onClick={() => onSelect(`${item.title}\n${item.description}`)}
          >
            <Flex vertical gap={4}>
              <Flex justify="space-between" align="center" gap={12}>
                <span className="suggestionTitle">{item.title}</span>
                <span className="suggestionType textTertiary">{typeLabels[item.type]}</span>
              </Flex>
              <span className="suggestionDescription">{item.description}</span>
            </Flex>
          </button>
        ))
      ) : (
        <span className="textTertiary">
          {result.status === 'error' ? _l('推荐加载失败，请重试') : _l('暂无搭建推荐')}
        </span>
      )}
    </SuggestionList>
  );
}

export default forwardRef(RevisionSuggestions);
