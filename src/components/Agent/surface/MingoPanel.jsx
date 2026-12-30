// 会话面板（界面）：消息列表、多选分享、提问卡、输入区、历史与分享弹层。状态与动作全部来自会话控制器。
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleHelp } from 'lucide-react';
import { Button, Checkbox, Modal } from 'ming-ui/antd-components';
import SharePopup from 'mobile/components/SharePopup';
import { useUpgradeVersionDialog } from 'src/components/upgradeVersion';
import Share from 'src/pages/worksheet/components/Share';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { CodeBlockCard } from '../blocks/BlockView';
import { getDockedBlock } from '../blocks/registry';
import { getCurrentAppId, isAppListPage } from '../buildContext';
import { ProgressText } from '../progress/styles';
import { useSessionState } from '../runtime/useSession';
import { navigateToSessionApp, openDrawerHistoryInSessionScope } from '../sessionNavigation';
import { Conversation, ConversationSkeleton, SessionHistory, useAgentFeedback } from '../ui';
import { ChartSaveProvider } from '../ui/embed/chartSaveContext';
import { ConfirmPlanContext, getConfirmedPlanIds } from '../ui/embed/confirmPlanContext';
import { navigateToDelivery, openDeliveryInNewTab } from '../ui/embed/deliveryNavigation';
import { DeliveryNavigationContext } from '../ui/embed/deliveryNavigationContext';
import { TransferHumanDialog } from '../ui/TransferHuman';
import Composer from './Composer';
import { getDockedStatusText, useDockOverlap } from './dockedCard';
import { CHART_SAVE_ACTION, createChartSaveAction } from './hostActions';
import MessageRow from './MessageRow';
import { isBuildOrPlanAgent } from './messageRules';
import { buildTurnLayout } from './messageTurns';
import {
  CenteredMessages,
  ComposerSlot,
  ConversationArea,
  DockedAskLayer,
  DockedStatusLine,
  EmptyState,
  SelectableRow,
  SelectionBar,
  Wrap,
} from './styles';
import { useMessageSelection } from './useMessageSelection';
import { useRunGuard } from './useRunGuard';

export default function MingoPanel({
  controller,
  runtime = {},
  isSingleMingoPlan = false,
  promptInputRef,
  openCaptcha,
}) {
  const { open: upgradeVersionDialog, holder: upgradeVersionHolder } = useUpgradeVersionDialog();
  const [modal, contextHolder] = Modal.useModal();
  const { guardOwnRun, guardOtherRun, holder: runGuardHolder } = useRunGuard(controller, modal);
  const {
    anonymous = false,
    agentName: pinnedAgent,
    projectId: runtimeProjectId,
    contentTopInset = false,
    helpMode = false,
    // 是否提供选择性分享（消息勾选 → 分享条 → 分享弹层）：嵌入页等场景可整体关掉
    enableShare = true,
    // 落地页：搭建/预览可见时与对话并排成三栏（AppBuilder 中栏 + 对话右栏）
    landingLayout = false,
  } = runtime || {};
  const shareEnabled = enableShare && !(helpMode && anonymous);
  const isMobile = browserIsMobile();
  const { open: openAgentFeedback, holder: agentFeedbackHolder } = useAgentFeedback();
  const showAgentFeedback = !!window.platformENV?.isPlatform;
  const {
    sessionId,
    messages,
    backendSessionTitle,
    submitting,
    appBuilderVisible,
    historyLoading,
    historyVisible,
    sessionDeleted,
    historyScrollSignal,
    currentAppName,
    activeVersionLabel,
    stoppedAskKey,
    selectedMessageIds,
    selectedProjectId,
    hostActions,
  } = useSessionState(controller);
  const { set } = controller;
  // 帮助模式「转人工」分享弹层：非空 = 已取到会话分享链接并展示弹层（对齐老帮助中心：取到链接才开层）
  const [transferUrl, setTransferUrl] = useState('');
  const [shareSelectionVisible, setShareSelectionVisible] = useState(false);

  function regenerateAssistant(assistantId) {
    if (submitting) return;
    const list = controller.getState().messages;
    const idx = list.findIndex(m => m.id === assistantId);
    const target = idx >= 0 ? list[idx] : null;

    if (!target || target.role !== 'assistant' || !target.messageId) return;

    if (idx < list.length - 1) {
      modal.confirm({
        title: <span className="textError">{_l('确定重新生成该回复？')}</span>,
        width: window.innerWidth - 20 > 480 ? 480 : window.innerWidth - 20,
        content: _l('重新生成后，该回复之后的对话将被删除且不可恢复'),
        okButtonProps: { danger: true },
        onOk: () => controller.regenerate(assistantId),
      });
    } else {
      controller.regenerate(assistantId);
    }
  }

  function handleSelectSession(session) {
    if (session && session.sessionId)
      guardOwnRun(() => {
        if (openDrawerHistoryInSessionScope(session, runtime?.drawerSessionScope)) return;
        if (!helpMode && !runtime?.drawerSessionScope) navigateToSessionApp(session);
        controller.loadSession(session.sessionId);
      });
  }

  const lastMessageId = messages.length ? messages[messages.length - 1].id : null;
  const {
    messageGroups,
    groupIdsByMessageId,
    isGroupSelected,
    selectedGroupCount,
    selecting,
    allSelected,
    selectionShareProps,
    toggleSelectMessage,
    toggleSelectAll,
  } = useMessageSelection(controller, {
    messages,
    selectedMessageIds,
    sessionId,
    backendSessionTitle,
    shareSelectionVisible,
  });

  const lastMessage = messages.length ? messages[messages.length - 1] : null;
  // 按轮合并展示：卡片作答回传并入上一轮，轮内只在最后一条回复下出页脚
  const turnLayout = useMemo(() => buildTurnLayout(messages), [messages]);
  // 固定在输入区的卡片（如提问卡）：流完且 JSON 完整 → 可交互；流式中且围栏已出现 → 骨架占位；已「停止」的不再展示
  const dockedBlock = getDockedBlock(lastMessage, { submitting, stoppedKey: stoppedAskKey });
  const showDockedAsk = !!dockedBlock && !dockedBlock.streaming;
  const askStreaming = !!dockedBlock && dockedBlock.streaming;
  // 会话卡片（getBlocks 在消息不变时返回同一数组）：供正文卡片查状态、固定卡片取 id
  const blocks = controller.getBlocks();
  const blockStatusById = useMemo(() => new Map(blocks.map(block => [block.id, block.status])), [blocks]);
  const blockStatusOf = useCallback(id => blockStatusById.get(id), [blockStatusById]);
  const dockedBlockInfo = showDockedAsk
    ? blocks.find(
        block =>
          block.type === dockedBlock.type && block.anchor.messageId === (lastMessage.messageId || lastMessage.id),
      ) || null
    : null;
  const dockedBlockId = dockedBlockInfo ? dockedBlockInfo.id : '';
  const docked = (showDockedAsk || askStreaming) && !selecting;
  const dockedStatus = docked ? getDockedStatusText(dockedBlock, dockedBlockInfo) : '';
  const { layerRef: dockLayerRef, composerSlotRef, overlap: dockOverlap } = useDockOverlap(docked, showDockedAsk);
  // 输入框占位：应用内（URL /app/:appId 或本会话已建出应用）提示对当前应用提问/继续搭建；
  // 非应用内提示 @ 应用提问或搭建新应用。currentAppName 变更会触发重渲染，placeholder 随之更新。
  // 应用列表页（/app/my、/app/lib）显式判为不在应用下，避免续建会话的 appId 泄漏到列表页。
  const currentAppId = getCurrentAppId();
  const inAppContext = !isAppListPage() && !!(controller.getAppId() || currentAppId);
  // 落地页三栏并排：搭建/预览可见时 AppBuilder 占中栏、对话收右栏；非落地页维持原 absolute 全屏覆盖
  const builderSplit = landingLayout && appBuilderVisible;
  // 图表卡片的「保存」入口环境：会话登记了 chart.save 动作才给保存；projectId 供保存到自定义页面选应用用
  const chartSaveAction = hostActions[CHART_SAVE_ACTION];
  const chartSaveEnv = useMemo(
    () => ({
      save: chartSaveAction ? args => controller.executeAction(CHART_SAVE_ACTION, args) : null,
      projectId: runtimeProjectId || selectedProjectId || '',
    }),
    [chartSaveAction, controller, runtimeProjectId, selectedProjectId],
  );

  const messageById = useMemo(() => new Map(messages.map(message => [message.id, message])), [messages]);
  const confirmedPlanIds = useMemo(() => getConfirmedPlanIds(messages), [messages]);

  const openDeliveryObject = useCallback(
    async (href, item) => {
      await navigateToDelivery(href, item);
      controller.hideAppBuilder();
    },
    [controller],
  );

  // 一条消息行：列表与「已工作」折叠内容（同一轮之前的回复与作答）共用
  function renderMessageRow(message, extra) {
    if (turnLayout.get(message.id)?.hiddenReply) return null;
    return (
      <DeliveryNavigationContext.Provider
        value={!isMobile ? (landingLayout ? openDeliveryInNewTab : openDeliveryObject) : null}
      >
        <MessageRow
          message={message}
          isLast={message.id === lastMessageId}
          submitting={submitting}
          onRespond={controller.respond}
          onRegenerate={regenerateAssistant}
          onShare={controller.shareFromMessage}
          onFeedback={traceId =>
            openAgentFeedback({
              traceId,
              projectId: controller.getContextProjectId(),
            })
          }
          enableFeedback={showAgentFeedback}
          enableShare={shareEnabled}
          // 重新生成仅登录态可用（匿名调用 401）：匿名会话也拿不到后端 messageId，直接不提供入口
          enableRegenerate={!anonymous}
          selecting={selecting}
          // 按 agentName 逐条判定：搭建应用 / 方案生成 的 assistant 回复暂不支持分享（置灰）。
          // 用户提问的复制不受影响（永远可复制），故只对 assistant 计算。
          // 重新生成入口单独按 V6.3 服务端名单控制（见 MessageRow 的 showRegenerate），不走这里。
          opsDisabled={message.role === 'assistant' && isBuildOrPlanAgent(message.agentName)}
          onRefreshUsage={item => controller.refreshUsage(item)}
          onOpenPlanVersion={controller.openPlanVersion}
          onOpenPreview={controller.openPreview}
          currentAppName={currentAppName}
          activeVersionLabel={activeVersionLabel}
          blockStatusOf={blockStatusOf}
          {...extra}
        />
      </DeliveryNavigationContext.Provider>
    );
  }

  // 图表「保存到应用」登记为宿主动作：匿名会话（官网免登录漏斗）不登记
  useEffect(() => {
    if (anonymous) return undefined;
    return controller.registerAction(createChartSaveAction());
  }, [anonymous, controller]);

  const decisionCard = showDockedAsk ? (
    <CodeBlockCard
      key={`${sessionId}-${lastMessage.id}`}
      type={dockedBlock.type}
      id={dockedBlockId || undefined}
      data={dockedBlock.data}
      status={dockedBlockInfo ? dockedBlockInfo.status : undefined}
      docked
      respond={dockedBlockId ? result => controller.respond(dockedBlockId, result) : undefined}
      onStop={dockedBlockId ? () => controller.stopBlock(dockedBlockId) : undefined}
    />
  ) : askStreaming ? (
    <CodeBlockCard type={dockedBlock.type} skeleton docked />
  ) : null;

  return (
    <ConfirmPlanContext.Provider value={confirmedPlanIds}>
      {upgradeVersionHolder}

      <ChartSaveProvider value={chartSaveEnv}>
        <Wrap $dock={builderSplit}>
          {contextHolder}
          {runGuardHolder}
          {agentFeedbackHolder}
          <ConversationArea>
            <Conversation
              sessionId={sessionId}
              autoScroll={submitting}
              scrollBottomSignal={historyScrollSignal}
              stickBottomKey={docked ? `${sessionId}-${lastMessage.id}-${showDockedAsk ? 'ready' : 'streaming'}` : ''}
              bottomInset={dockOverlap}
              emptyState={
                <EmptyState>
                  <div className="title">{_l('开始一段新的 AI 会话')}</div>
                  <div>{_l('描述你想做的事，AI 会自动调用合适的 agent 完成任务。')}</div>
                </EmptyState>
              }
            >
              <CenteredMessages $topInset={contentTopInset} $docked={docked}>
                {historyLoading && !messages.length ? (
                  <ConversationSkeleton />
                ) : sessionDeleted && !messages.length ? (
                  // 会话已删除终态：比照空态样式展示；开始新对话 / 成功加载其它会话后自动清除
                  <EmptyState>
                    <div>{_l('会话已删除')}</div>
                  </EmptyState>
                ) : (
                  messages.map(message => {
                    const turn = turnLayout.get(message.id);

                    // 折进对应执行阶段「已工作」里的消息不单独渲染
                    if (turn && (turn.foldedInto || turn.hiddenReply)) return null;
                    // 并入上一轮的卡片作答、轮内非最后一条回复不单独出勾选框（整轮按同一组勾选）
                    const selectable = !!message.messageId && !message.turnReply && !(turn && turn.footerHidden);
                    const foldIds = turn?.foldIds?.filter(id => !turnLayout.get(id)?.hiddenReply);
                    const folded = foldIds ? foldIds.map(id => messageById.get(id)) : [];
                    const workLead =
                      folded.length || turn?.workDurationMs !== undefined
                        ? {
                            content: folded.map(item => (
                              <React.Fragment key={item.id}>
                                {renderMessageRow(item, { footerHidden: true, insideWork: true })}
                              </React.Fragment>
                            )),
                            durationMs: turn.workDurationMs,
                          }
                        : null;

                    return (
                      <SelectableRow key={message.id} className="agentMessageRow">
                        {/* checkbox 槽位只在多选态渲染：默认不占空间，点击某条回复的「分享」进入多选态后才出现 */}
                        {shareEnabled && selecting && (
                          <span className="selectSlot">
                            {selectable && (
                              <Checkbox
                                // 勾选态按整组回显：同一组的提问与回复一起选中、一起取消
                                checked={isGroupSelected(groupIdsByMessageId[message.messageId] || [message.messageId])}
                                onChange={() => toggleSelectMessage(message.messageId)}
                              />
                            )}
                          </span>
                        )}
                        <div className="messageBody">
                          {renderMessageRow(message, {
                            footerHidden: (!!turn && turn.footerHidden) || (docked && message.id === lastMessageId),
                            turnSummary: turn ? turn.summary : null,
                            workLead,
                          })}
                        </div>
                      </SelectableRow>
                    );
                  })
                )}
                {!!dockedStatus && (
                  <DockedStatusLine>
                    <CircleHelp size={17} aria-hidden="true" />
                    <ProgressText data-running="true">{dockedStatus}</ProgressText>
                  </DockedStatusLine>
                )}
              </CenteredMessages>
            </Conversation>
          </ConversationArea>

          {/* 多选态：输入区让位给「全选 / 已选择 N / M 组 / 取消 / 分享」操作条 */}
          {selecting && (
            <SelectionBar className="agentSelectionBar">
              <Checkbox
                checked={allSelected}
                indeterminate={!allSelected && !!selectedGroupCount}
                onChange={toggleSelectAll}
              >
                {_l('全选')}
              </Checkbox>
              <span className="selectedCount">{_l('已选择 %0 / %1 组', selectedGroupCount, messageGroups.length)}</span>
              <div className="flex" />
              <Button onClick={() => set.selectedMessageIds([])}>{_l('取消')}</Button>
              <Button type="primary" className="shareBtn" onClick={() => setShareSelectionVisible(true)}>
                {_l('分享')}
              </Button>
            </SelectionBar>
          )}
          {!selecting && (
            <ComposerSlot ref={composerSlotRef} $hidden={docked} aria-hidden={docked || undefined}>
              <Composer
                controller={controller}
                guardSubmit={guardOtherRun}
                runtime={runtime}
                isSingleMingoPlan={isSingleMingoPlan}
                promptInputRef={promptInputRef}
                openCaptcha={openCaptcha}
                inAppContext={inAppContext}
                upgradeVersionDialog={upgradeVersionDialog}
                onTransferUrl={setTransferUrl}
              />
            </ComposerSlot>
          )}
          {decisionCard && !selecting && (
            <DockedAskLayer ref={dockLayerRef} $isMobile={isMobile}>
              {decisionCard}
            </DockedAskLayer>
          )}

          {shareSelectionVisible &&
            (isMobile ? (
              <SharePopup {...selectionShareProps} onClose={() => setShareSelectionVisible(false)} />
            ) : (
              <Share {...selectionShareProps} onClose={() => setShareSelectionVisible(false)} />
            ))}
          {historyVisible && (
            <SessionHistory
              drawerSessionScope={runtime.drawerSessionScope}
              currentSessionId={sessionId}
              projectId={controller.getContextProjectId()}
              agentName={helpMode ? pinnedAgent : ''}
              enableShare={shareEnabled}
              onSelect={handleSelectSession}
              onDeleted={controller.sessionDeleted}
              onClose={() => set.historyVisible(false)}
            />
          )}
          {!!transferUrl && <TransferHumanDialog url={transferUrl} onClose={() => setTransferUrl('')} />}
        </Wrap>
      </ChartSaveProvider>
    </ConfirmPlanContext.Provider>
  );
}
