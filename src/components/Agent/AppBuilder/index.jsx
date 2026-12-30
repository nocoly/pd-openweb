import React, { createContext, useCallback, useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import homeAppAjax from 'src/api/homeApp';
import { emitter } from 'src/utils/platform/browser/dom';
import { downloadBlob } from 'src/utils/platform/browser/download';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { useAgentBus } from '../agentBus';
import { AGENT_HEADER_EVENT, fetchBuildEstimate } from '../agentService';
import { IS_DEBUG } from '../debug';
import { useSessionState } from '../runtime/useSession';
import { entryByKey, entryByPath } from './fileRegistry';
import Header from './Header';
import {
  AiAssistantsPanel,
  CustomActionsPanel,
  CustomPagesPanel,
  OtherPanel,
  OverviewPanel,
  RolesPanel,
  WorkflowsPanel,
  WorksheetsPanel,
} from './panels';
import { buildPlanFileName, buildPlanMarkdown } from './planExport';
import PreviewFrame from './PreviewFrame';
import Sidebar from './Sidebar';
import SkeletonPanel from './SkeletonPanel';
import { useFileStore } from './useFileStore';

// 让 panels 内的 CardEditButton 读到会话的提交状态与待提交修改（AppBuilder 从会话读取后经 Context 下发）
export const ChatStateContext = createContext({ submitting: false, pendingEdits: [] });

const Wrap = styled.div`
  display: flex;
  background: var(--color-background-secondary);
  overflow: hidden;

  /* 落地页三栏（split）：作为中栏在文档流里 flex 占位，对话在右栏并排；
     非 split（应用内抽屉 / 官网 embed）：absolute 铺满 #containerWrapper 作搭建/预览浮层。 */
  ${p =>
    p.$split
      ? `position: relative; flex: 1; min-width: 0; height: 100%; order: 1;`
      : `position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 21;`}
`;

const Main = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

const Content = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 24px 30px;
`;

// 预览 overlay：盖在 Sidebar+Main 之上，自带 Header + iframe；不替换 AppBuilder 原本内容
const Overlay = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  display: flex;
  flex-direction: column;
  background: var(--color-background-overlay-white);
`;

const PreviewWrap = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  padding: 0 21px 24px;
  background: var(--color-background-secondary);
`;

// activeKey + 已知 ID 组合出 iframe src
// iframe 嵌入应用必须带 ?rp=no，避免主应用层的页头/侧栏在 iframe 内重复渲染
function buildPreviewUrl(
  activeKey,
  { appId, sectionIdByName, latestWorksheet, latestCustomPage, previewNonce, appLanguage },
) {
  if (!appId) return '';

  // sys_lang：与搭建应用 build stream 透传的 appLanguage（app.json.language）保持一致，
  // 让预览 iframe 按搭建语言渲染，避免预览语言与目标应用语言不一致。
  const withLang = appLanguage ? `&sys_lang=${encodeURIComponent(appLanguage)}` : '';
  const withRp = path => `${path}?rp=no${withLang}`;
  // 应用根这类静态预览 URL 不随产物变化，附加 nonce 让 src 变化以触发 PreviewFrame 重新导航刷新
  const withRefresh = path => `${withRp(path)}${previewNonce ? `&_r=${previewNonce}` : ''}`;

  switch (activeKey) {
    case 'roles':
      return withRp(`/app/${appId}/role`);
    case 'workflows':
      return withRp(`/app/${appId}/workflow`);
    case 'worksheets': {
      // 优先跳最近 iteration-completed 透出的具体 worksheet（含真实 worksheetId + sectionId）
      if (latestWorksheet && latestWorksheet.worksheetId && latestWorksheet.sectionId) {
        return withRp(`/app/${appId}/${latestWorksheet.sectionId}/${latestWorksheet.worksheetId}`);
      }

      const firstSection = Object.values(sectionIdByName || {})[0];

      return withRp(firstSection ? `/app/${appId}/${firstSection}` : `/app/${appId}`);
    }

    case 'customPages':
      // 自定义页面（仪表盘 + 工作台）：必须跳到被配置的具体页面 /app/{appId}/{sectionId}/{pageId}。
      // 跳应用根会被 HAP 重定向到默认空首页（非这些 dashboard），看着永远是空壳；带具体 pageId 后
      // 路由 routeKey 变化触发 getPageInfo 重拉，才会呈现配置后的组件。无具体页面时退回应用根。
      if (latestCustomPage && latestCustomPage.pageId && latestCustomPage.sectionId) {
        return withRefresh(`/app/${appId}/${latestCustomPage.sectionId}/${latestCustomPage.pageId}`);
      }

      return withRefresh(`/app/${appId}`);

    case 'customActions':
    case 'overview':
    default:
      return withRefresh(`/app/${appId}`);
  }
}

const DebugBar = styled.div`
  max-width: 762px;
  margin: 0 auto 12px;
  display: flex;
  justify-content: flex-end;
`;

const DebugToggle = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--color-border-secondary);
  border-radius: 4px;
  background: var(--color-background-card);
  color: var(--color-text-secondary);
  font-size: 12px;
  cursor: pointer;
  font-family: 'SFMono-Regular', 'SF Mono', Menlo, Consolas, monospace;

  &:hover {
    border-color: var(--color-border-hover);
    color: var(--color-text-primary);
  }
`;

const RawJson = styled.pre`
  max-width: 762px;
  margin: 0 auto;
  padding: 16px 18px;
  border: 1px solid var(--color-border-secondary);
  border-radius: 8px;
  background: var(--color-background-card);
  color: var(--color-text-primary);
  font-family: 'SFMono-Regular', 'SF Mono', Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 18px;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-x: auto;
`;

const PANEL_BY_KEY = {
  overview: ({ parsed }) => <OverviewPanel plan={parsed} />,
  roles: ({ parsed }) => <RolesPanel roles={parsed || []} />,
  worksheets: ({ parsed }) => <WorksheetsPanel worksheets={parsed || []} />,
  customPages: ({ parsed }) => <CustomPagesPanel pages={parsed || []} />,
  customActions: ({ parsed }) => <CustomActionsPanel customActions={parsed || []} />,
  workflows: ({ parsed }) => <WorkflowsPanel workflows={parsed || []} />,
  aiAssistants: ({ parsed }) => <AiAssistantsPanel pages={parsed || []} />,
};

function useStickyScroll(visible, focus, focusedContent) {
  const ref = useRef(null);
  const stickRef = useRef(true);

  useEffect(() => {
    const node = ref.current;

    if (!node) return undefined;
    const onUserScroll = () => {
      stickRef.current = false;
    };

    node.addEventListener('wheel', onUserScroll, { passive: true });
    node.addEventListener('touchmove', onUserScroll, { passive: true });
    node.addEventListener('keydown', onUserScroll);
    return () => {
      node.removeEventListener('wheel', onUserScroll);
      node.removeEventListener('touchmove', onUserScroll);
      node.removeEventListener('keydown', onUserScroll);
    };
  }, [visible]);

  useEffect(() => {
    if (!stickRef.current) return;
    const node = ref.current;

    if (!node) return;
    node.scrollTop = node.scrollHeight;
    requestAnimationFrame(() => {
      if (stickRef.current && ref.current) ref.current.scrollTop = ref.current.scrollHeight;
    });
  }, [visible, focus, focusedContent]);

  const reset = useCallback(() => {
    stickRef.current = true;
  }, []);

  return [ref, reset];
}

export default function AppBuilder({
  controller,
  visible = true,
  isSingleMingoPlan = false,
  split = false,
  sidebarCollapsed = false,
}) {
  const bus = useAgentBus();
  // 面板状态（方案文件、应用元信息、搭建阶段、预览跟随等）在会话里（builder/builderState.js），
  // 由会话事件驱动；面板卸载 / 后台运行后重新挂载直接读回
  const { builder, submitting: chatSubmitting, pendingEdits } = useSessionState(controller);
  const {
    appMeta,
    buildPhase,
    previewKey,
    previewNonce,
    planStreaming,
    kickingOff,
    overlayOpen,
    builtVersions,
    loadingFiles,
    fileBeginSeq,
    worksheetTarget,
    customPageTarget,
  } = builder;
  const { files, focus, focusByUser, sidebarItems } = useFileStore(controller);
  const setOverlayOpen = controller.builderSetOverlayOpen;
  // build 费用预估（信用点）：null = 未返回 / 取不到（渲染「计算中…」）；loading 控制提交后到返回前的过渡
  const [estimateCredits, setEstimateCredits] = useState(null);
  const [estimateLoading, setEstimateLoading] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);
  // 最近一次 build 出来的 worksheet：{ worksheetId, sectionId, name }；用来把 iframe 跳到该工作表
  const [latestWorksheet, setLatestWorksheet] = useState(null);
  // 当前要在预览里展示的自定义页面：{ sectionId, pageId }；驱动 buildPreviewUrl 跳到具体页面。
  const [latestCustomPage, setLatestCustomPage] = useState(null);
  // 建表阶段累积的 name → { worksheetId, sectionId } 映射；供视图配置阶段按 name 反查工作表跳转
  const worksheetByNameRef = useRef({});

  const focusedEntry = focus ? entryByPath(focus) : null;
  const focusedKey = focusedEntry ? focusedEntry.key : null;
  // focus 可能停在一个「无数据被侧栏过滤掉」的 tab 上（典型：方案不含 AI 助手时，流式末尾 focus 落在空的
  // ai-assistants.json）；此时该 tab 不在侧栏里，会出现「无选中项 + 右侧空白」。回落到侧栏中实际存在的最后一项
  // （流式自然停在末尾产物），都没有则退化到 overview。
  const sidebarHasKey = focusedKey && sidebarItems.some(it => it.key === focusedKey);
  const activeKey = sidebarHasKey
    ? focusedKey
    : sidebarItems.length
      ? sidebarItems[sidebarItems.length - 1].key
      : 'overview';
  const activeTitle = (entryByKey(activeKey) || {}).title || '';
  const focusedContent = focus && files[focus] ? files[focus].content : '';
  const [scrollRef, resetScroll] = useStickyScroll(visible, focus, focusedContent);

  // 新文件开始流：内容区恢复贴底跟随
  useEffect(() => {
    if (fileBeginSeq) resetScroll();
  }, [fileBeginSeq, resetScroll]);

  // ESC 关闭：预览 overlay 打开时先关 overlay，否则关闭整个搭建/预览面板（等价右上角 X）
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = e => {
      if (e.key !== 'Escape') return;
      if (overlayOpen) setOverlayOpen(false);
      else bus.emit('builder:close');
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [visible, overlayOpen, bus, setOverlayOpen]);

  // 跳到指定自定义页面：pageId 已知，getAppSimpleInfo 反查 sectionId，跳到 /app/:appId/:sectionId/:pageId。
  // 预览走软导航（PreviewFrame 的 refreshFirst：push 前先 await 刷新 sheetList，让新页面进入应用结构再跳，
  // WorkSheet 能识别并渲染，pageContent 按 pageId 变化自动重拉配置），不整页 reload。
  useEffect(() => {
    const pageId = customPageTarget && customPageTarget.pageId;

    if (!pageId) return undefined;
    let cancelled = false;

    homeAppAjax
      .getAppSimpleInfo({ workSheetId: pageId }, { silent: true })
      .then(info => {
        if (cancelled || !info || !info.appSectionId) return;
        console.log('[preview-trace] 10b.focusCustomPage', { pageId, sectionId: info.appSectionId });
        controller.builderSetPreviewKey('customPages');
        setLatestCustomPage({ pageId, sectionId: info.appSectionId });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [controller, customPageTarget]);

  // 跳到指定 worksheet：worksheetId 已知，sectionId 优先复用建表阶段缓存，缺失时 getAppSimpleInfo 反查。
  // 解析到 sectionId 后存为 latestWorksheet，触发 iframe 跳到 /app/:appId/:sectionId/:worksheetId；
  // 工作表 loadWorksheet 不走缓存，worksheetId 变化会重新拉取并呈现最新视图。switchTab=true 时顺带把侧栏切到工作表 tab。
  useEffect(() => {
    if (!worksheetTarget || !worksheetTarget.worksheetId) return undefined;
    const { worksheetId, name, switchTab } = worksheetTarget;
    let cancelled = false;

    const apply = sectionId => {
      if (cancelled || !sectionId) return;
      if (switchTab) controller.builderSetPreviewKey('worksheets');
      setLatestWorksheet({ worksheetId, sectionId, name });
      // 顺手维护 name → { worksheetId, sectionId } 缓存与 sectionIdByName（分组首页兜底 + 后续按名复用）
      if (name) {
        worksheetByNameRef.current[name] = { worksheetId, sectionId };
        controller.builderRememberSection(name, sectionId);
      }
    };

    // 同名且 worksheetId 一致时复用缓存的 sectionId，省一次请求
    const cached = name ? worksheetByNameRef.current[name] : null;

    if (cached && cached.sectionId && cached.worksheetId === worksheetId) {
      apply(cached.sectionId);
    } else {
      homeAppAjax
        .getAppSimpleInfo({ workSheetId: worksheetId }, { silent: true })
        .then(info => info && info.appSectionId && apply(info.appSectionId))
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [controller, worksheetTarget]);

  // 子实体精确 ID 兜底：拿到 appId 后 silent 拉取应用结构，给 buildPreviewUrl 留 hook
  useEffect(() => {
    if (!appMeta.appId) return undefined;
    let cancelled = false;

    homeAppAjax
      .getApp({ appId: appMeta.appId, getSection: true }, { silent: true })
      .then(detail => {
        if (cancelled || !detail) return;
        // 留位：后续可消费 detail.sections / .items，把名字 → 真实 worksheetId 映射进 buildPreviewUrl
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [appMeta.appId]);

  // 用户点侧栏切 tab：走 focusByUser 锁住焦点，后续流式产物不再把 tab 自动切走
  function setActiveKey(key) {
    const entry = entryByKey(key);

    focusByUser((entry && entry.file) || null);
  }

  // 方案是否含工作表：工作表是应用的最小数据载体，无工作表的空方案搭建无意义，禁止生成。
  const worksheetsEntry = entryByKey('worksheets');
  const worksheetsParsed = worksheetsEntry && files[worksheetsEntry.file] && files[worksheetsEntry.file].parsed;
  const hasWorksheets = Array.isArray(worksheetsParsed) && worksheetsParsed.length > 0;

  // 预估费用只在「生成应用」可点态才计算：plan 已生成完（无在途流）、含工作表、非 build 视图（无 appId）、
  // 当前版本未被搭建。与按钮可点条件严格对齐，避免 plan 流式途中 / 已进搭建后还去打预估接口。
  // 非平台版（platformENV.isPlatform 为 false，如普通私有部署）无信用点计费体系：不拉预估，
  // estimateCredits / estimateLoading 保持空值，Header 的「预估消耗」随之不展示。
  const canEstimate =
    window.platformENV.isPlatform &&
    !!appMeta.artifactId &&
    !appMeta.appId &&
    !chatSubmitting &&
    hasWorksheets &&
    !(appMeta.versionLabel && builtVersions[appMeta.versionLabel]);

  // 满足可点态后按 artifactId/versionId 拉取并轮询（后端异步算，status!=='ready' 每 2s 重试至多 15 次 ≈ 30s）；
  // 不满足（plan 未就绪 / 在途 / 已搭建）清空，Header 据此显示「计算中…」占位。
  useEffect(() => {
    if (!canEstimate) {
      const resetTimer = setTimeout(() => {
        setEstimateCredits(null);
        setEstimateLoading(false);
      }, 0);

      return () => clearTimeout(resetTimer);
    }

    let cancelled = false;
    let timer = null;
    let attempts = 0;
    const MAX_ATTEMPTS = 15;

    const run = () => {
      attempts += 1;
      fetchBuildEstimate(appMeta.artifactId, appMeta.versionId).then(({ status, credits }) => {
        if (cancelled) return;
        if (status === 'ready') {
          setEstimateCredits(credits);
          setEstimateLoading(false);
        } else if (status !== 'error' && attempts < MAX_ATTEMPTS) {
          timer = setTimeout(run, 2000);
        } else {
          setEstimateLoading(false);
        }
      });
    };

    timer = setTimeout(() => {
      if (cancelled) return;
      setEstimateLoading(true);
      setEstimateCredits(null);
      run();
    }, 0);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [canEstimate, appMeta.artifactId, appMeta.versionId]);

  // 点击「生成应用」：仅记录待搭建的方案版本（供消息发送标记 / 失败回滚定位），不在此乐观标「已搭建」——
  // 文案改为「已使用 v* 搭建」要等预检通过、搭建消息发送（builder:generate-accepted）后再切，
  // 避免预检被拦时按钮误显已搭建。
  function handleGenerate() {
    // 兜底：无工作表数据时不发起搭建（按钮已禁用，此处防其它触发路径）
    if (!hasWorksheets) return;

    // 记录待搭建版本并立即禁用（仍显示「生成应用」），覆盖异步预检窗口；发起结果出来后由生成态 / 拦截接管
    controller.builderStartGenerate();
    bus.emit('builder:generate', { files });
  }

  function renderPanel() {
    const entry = entryByKey(activeKey);

    if (!entry || !entry.file) return <OtherPanel />;
    const file = files[entry.file];
    const parsed = file && file.parsed;
    const renderUI = PANEL_BY_KEY[entry.key] || (() => <OtherPanel />);

    if (IS_DEBUG && entry.type === 'json') {
      return (
        <>
          <DebugBar>
            <DebugToggle type="button" onClick={() => setShowRawJson(v => !v)}>
              <Icon icon={showRawJson ? 'preview' : 'code'} />
              {showRawJson ? _l('查看 UI') : _l('查看 JSON')}
            </DebugToggle>
          </DebugBar>
          {showRawJson ? <RawJson>{(file && file.content) || ''}</RawJson> : renderUI({ parsed })}
        </>
      );
    }

    return renderUI({ parsed });
  }

  if (!visible) return null;

  // 应用图标/主色/语言：plan 产出的 /jsons/app.json（流式进 file store），规划期即可读到。
  const appMetaFile = files['/jsons/app.json'];
  const appMetaParsed = (appMetaFile && appMetaFile.parsed) || {};

  // 导出 icon 只在整份方案生成完毕后出现（生成过程中导出的是半截文档），四个条件缺一不可：
  // plan.md 已收流（它是最先收流的文件，单看它 ready 时 workflows / ai-assistants 还在排队写）、
  // 本轮请求已结束、本轮没有方案文件开过流、且没有任何文件仍停在 streaming
  // ——最后一条与侧栏转圈判据同源，保证「侧栏还在转」时不会出现导出入口。
  // 历史版本方案走 file:write 直接落 ready，加载完即可导出。
  const planFile = files['/plan.md'];
  const anyFileStreaming = Object.keys(files).some(path => (files[path] || {}).status === 'streaming');
  const canDownloadPlan = !!(
    planFile &&
    planFile.status === 'ready' &&
    (planFile.content || '').trim() &&
    !chatSubmitting &&
    !planStreaming &&
    !anyFileStreaming
  );

  // 导出整份搭建方案：头部信息 + 应用概览（plan.md）+ 各模块详细设计，按导出模板拼成一个 md 文件
  function handleDownloadPlan() {
    const now = new Date();
    const planAppName = appMetaParsed.appName || appMeta.name;
    const markdown = buildPlanMarkdown({ files, appName: planAppName, estimateCredits, now });
    const fileName = buildPlanFileName({ appName: planAppName, versionLabel: appMeta.versionLabel, now });

    downloadBlob(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }), fileName);
  }

  const hasAppId = !!appMeta.appId;
  const previewUrl = hasAppId
    ? buildPreviewUrl(previewKey, {
        ...appMeta,
        latestWorksheet,
        latestCustomPage,
        previewNonce,
        // appLanguage 即 build stream 透传的应用语言，作为预览 URL 的 sys_lang
        appLanguage: appMetaParsed.language,
      })
    : '';

  if (overlayOpen) {
    console.log(
      '[preview-trace] 4.render previewUrl=',
      previewUrl,
      '| key=',
      previewKey,
      '| latestWorksheet=',
      latestWorksheet,
    );
  }

  // 主视图状态盒：只在拿到 appId 后显示（plan 阶段不显示）
  const mainStatus = hasAppId ? buildPhase : 'idle';
  const inBuild = !!hasAppId;

  // 空窗骨架：已拿到应用元信息（app.json 在流式 / 已有字段）但还没有任何 tab 数据时，左右都用骨架占位，
  // 避免「左侧空列表 + 右侧空白卡片」的难看中间态。覆盖首次生成的起步阶段、整套重写的重置窗口，
  // 以及历史版本加载（loadingFiles）。一旦出现第一个 tab（sidebarItems 非空）即恢复正常渲染。
  const hasMeta = !!appMetaFile && (appMetaFile.status === 'streaming' || Object.keys(appMetaParsed).length > 0);
  const showSkeleton = loadingFiles || (sidebarItems.length === 0 && hasMeta);
  const showEmptyPlaceholder = split && !loadingFiles && !hasAppId && !hasMeta && sidebarItems.length === 0;

  // 当前查看的方案版本若已在本会话用于搭建，则把版本号给 Header 渲染「已使用 Vx 搭建」
  const builtVersionLabel = appMeta.versionLabel && builtVersions[appMeta.versionLabel] ? appMeta.versionLabel : '';

  if (showEmptyPlaceholder) return <Wrap $split={split} data-mingo-app-builder="true" aria-hidden="true" />;

  return (
    <Wrap $split={split} data-mingo-app-builder="true">
      <Sidebar
        appName={appMetaParsed.appName || appMeta.name}
        appIcon={appMetaParsed.appIcon || ''}
        appColor={appMetaParsed.appColor || '#2E7D6C'}
        items={sidebarItems}
        loading={showSkeleton}
        activeKey={activeKey}
        onSelect={setActiveKey}
        buildStatus={mainStatus}
        // 落地页三栏 + 左栏已收起：应用 icon 左侧显示「展开会话列表」icon
        showSidebarExpand={split && sidebarCollapsed}
        onExpandSidebar={() => emitter.emit(AGENT_HEADER_EVENT.EXPAND_SIDEBAR)}
        onStatusClick={() => {
          if (!hasAppId) return;
          // 完成态：直接新开 tab 进入应用；进行中：重新打开预览 overlay
          if (mainStatus === 'completed') window.open(pathCompletion(`/app/${appMeta.appId}`), '_blank');
          else setOverlayOpen(true);
        }}
      />
      <Main>
        <Header
          activeTitle={activeTitle}
          appName={appMeta.name}
          inBuild={inBuild}
          onGenerate={handleGenerate}
          generateDisabled={chatSubmitting || kickingOff || !hasWorksheets}
          builtVersionLabel={builtVersionLabel}
          estimateCredits={estimateCredits}
          estimateLoading={estimateLoading}
          onDownload={canDownloadPlan ? handleDownloadPlan : undefined}
          onClose={() => bus.emit('builder:close')}
          isSingleMingoPlan={isSingleMingoPlan}
        />
        <Content ref={scrollRef}>
          <ChatStateContext.Provider value={{ submitting: chatSubmitting, pendingEdits }}>
            {showSkeleton ? <SkeletonPanel /> : renderPanel()}
          </ChatStateContext.Provider>
        </Content>
      </Main>

      {overlayOpen && hasAppId && (
        <Overlay>
          <Header
            appName={appMeta.name}
            inBuild
            inOverlay
            buildStatus={buildPhase}
            onBack={() => setOverlayOpen(false)}
            onClose={() => bus.emit('builder:close')}
            isSingleMingoPlan={isSingleMingoPlan}
          />
          <PreviewWrap>
            <PreviewFrame
              src={previewUrl}
              refreshFirst={previewKey === 'customPages' && !!(latestCustomPage && latestCustomPage.pageId)}
            />
          </PreviewWrap>
        </Overlay>
      )}
    </Wrap>
  );
}
