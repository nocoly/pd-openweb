// 一条消息的渲染：plan 阶段重排、气泡、页脚（由 ChatPanel 迁出）。
import React, { useMemo } from 'react';
import { Icon } from 'ming-ui';
import { BlockMessageContext, EventBlockCard } from '../blocks/BlockView';
import { eventBlockId } from '../blocks/registry';
import { formatPartTs, IS_DEBUG } from '../debug';
import useHistoryProgress from '../progress/useHistoryProgress';
import { getExecutionProgressText } from '../runtime/executionProgress';
import { getAssistantPlainText, getUserPlainText } from '../runtime/messages';
import { shouldHideUsage } from '../runtime/usage';
import { LoadingDots, Message, MessageContent, MessageFooter, MessageMeta, ThinkingSummary } from '../ui';
import { hasDeliveryBlock } from '../ui/embed/protocol';
import { stringValue } from '../valueUtils';
import { AssistantActions, CopyButton } from './MessageActions';
import { isRegenerateSupportedAgent } from './messageRules';
import PartView from './PartView';
import { DebugLine, LoadingRow, TurnReplyLine, TurnReplyMessage } from './styles';

// plan 阶段：消息含 plan-card 时启用重排——text → ThinkingSummary(reasoning) → plan-card → error
// tool / route part 直接隐藏（plan agent 的 load_skill 噪声），无 reasoning 时不渲染"已思考"
// 其它阶段（build / 普通对话）维持流式 part 原序渲染
function renderPlanLayout({
  message,
  parts,
  streamingLast,
  reasoningInProgress,
  onRespond,
  onOpenPlanVersion,
  activeVersionLabel,
}) {
  const textParts = parts.filter(p => p.kind === 'text');
  const reasoningParts = parts.filter(p => p.kind === 'reasoning');
  const planParts = parts.filter(p => p.kind === 'plan-card');
  const errorParts = parts.filter(p => p.kind === 'error');
  const attachmentParts = parts.filter(p => p.kind === 'attachment');

  return (
    <>
      {attachmentParts.map((part, idx) => (
        <PartView key={`a-${idx}`} part={part} role={message.role} message={message} />
      ))}
      {textParts.map((part, idx) => (
        <PartView
          key={`t-${idx}`}
          part={part}
          role={message.role}
          streaming={streamingLast && !planParts.length && idx === textParts.length - 1}
          streamingLast={streamingLast}
          message={message}
        />
      ))}
      {reasoningParts.length > 0 && (
        // reasoning 仍是当前活跃（最后）part 时才「思考中」；text/方案 开始流式即视为思考结束，
        // 否则会一直到 plan-card committed 才收起，出现「方案已在输出却还显示思考中」
        <ThinkingSummary items={reasoningParts} streaming={reasoningInProgress} />
      )}
      {planParts.map((part, idx) => (
        <EventBlockCard
          key={`p-${idx}`}
          part={part}
          message={message}
          env={{ onOpenPlanVersion, streamingLast, activeVersionLabel }}
        />
      ))}
      {errorParts.map((part, idx) => (
        <PartView
          key={`e-${idx}`}
          part={part}
          role={message.role}
          onRespond={result => onRespond(eventBlockId(message, part), result)}
          message={message}
        />
      ))}
    </>
  );
}

export default function MessageRow({
  message: rawMessage,
  isLast,
  submitting,
  onFeedback,
  enableFeedback,
  onRespond,
  onRegenerate,
  onShare,
  enableShare,
  enableRegenerate,
  selecting,
  opsDisabled,
  onRefreshUsage,
  onOpenPlanVersion,
  onOpenPreview,
  currentAppName,
  activeVersionLabel,
  blockStatusOf,
  footerHidden = false,
  turnSummary = null,
  workLead = null,
  insideWork = false,
}) {
  const { message, progress: historyProgress } = useHistoryProgress(rawMessage, insideWork);
  const parts = message.parts || [];
  const lastIdx = parts.length - 1;
  // 正文（markdown）里的代码块卡片经此取 id、状态与回传；消息标识与卡片汇总一致（后端 messageId 优先）
  const messageKey = message.messageId || message.id;
  const blockContext = useMemo(
    () =>
      message.role === 'assistant' && onRespond
        ? {
            messageKey,
            latest: !!isLast,
            respond: onRespond,
            statusOf: id => (blockStatusOf ? blockStatusOf(id) : undefined),
          }
        : null,
    [message.role, messageKey, isLast, onRespond, blockStatusOf],
  );
  const streamingLast = submitting && isLast;
  const executionProgressText =
    streamingLast && message.role === 'assistant' ? getExecutionProgressText(message.executionProgress) : '';
  const isPlanStage =
    message.role === 'assistant' &&
    !parts.some(p => p.kind === 'step-group' || p.kind === 'work') &&
    parts.some(p => p.kind === 'plan-card');
  // build 阶段消息里已经有 BuildProgress 组件展示进度（自带 spinner / 三点），不需要再叠消息级 LoadingDots
  const isBuildStage = parts.some(p => p.kind === 'build-progress');
  // Reasoning 流式中自带「思考中」三点，message 级 LoadingDots 会和它叠加；
  // 但 reasoning 结束、text 还没开始的间隙仍需要 message loading 占位提示「在生成」
  const reasoningInProgress = streamingLast && parts[lastIdx] && parts[lastIdx].kind === 'reasoning';
  // 有解析行在场（含完成态，它同样带三点）：ExtractStatus 已经在转，message 级 LoadingDots 再出一组就是两个 loading
  const extractInProgress = parts.some(p => p.kind === 'extract');

  // 附件卡片移到气泡外（仍随用户消息右对齐）：白色文件卡塞进有色气泡里显得局促，
  // 且会继承气泡的大行高导致文件名换行被遮挡。仅纯附件无正文时不再渲染空气泡。
  const attachmentParts = parts.filter(p => p.kind === 'attachment');
  // embed（如「修改搭建计划」）与附件一样移到气泡外渲染：自带卡片样式，不套有色气泡。
  // mingo_ask 提问卡不内联渲染：待答时固定在底部输入区，作答后由 ask_reply 回顾进入对话。
  const embedParts = parts.filter(p => p.kind === 'embed' && p.suffix !== 'ask');
  const bubbleParts = parts.filter(p => p.kind !== 'attachment' && p.kind !== 'embed');

  if (workLead?.content.length && !bubbleParts.some(part => part.kind === 'work')) {
    bubbleParts.unshift({ kind: 'work', children: [] });
  }

  const bubbleLastIdx = bubbleParts.length - 1;
  // 本条回复带交付卡片时，隐藏同条消息里旧的 build_app 对象清单
  const delivered = message.role === 'assistant' && parts.some(p => p.kind === 'text' && hasDeliveryBlock(p.text));
  // 同一轮之前的内容折进本条第一个「已工作」
  const leadWorkIdx = workLead ? bubbleParts.findIndex(p => p.kind === 'work') : -1;
  // 确认类卡片（plan 漂移 / rebuild 二选一）是交互 halt 而非计费产物，
  // 「请确认下一步操作」这类消息不展示信用点，避免让用户误以为确认动作要扣费。
  const isConfirmCard = parts.some(p => p.kind === 'rebuild-confirm' || p.kind === 'plan-drift');

  // 回复操作栏（复制 / 朗读 / 重新生成 / 分享）：仅 assistant 且非在途、非确认卡时展示。
  // 无正文且不可分享的回复仍可通过 TraceID 使用反馈或复制 ID。
  // 多段回复合并为一轮时（卡片作答后续写），最后一条回复的复制 / 朗读作用于整轮正文
  const assistantPlainText =
    message.role === 'assistant' ? (turnSummary ? turnSummary.text : getAssistantPlainText(message)) : '';
  const userPlainText = message.role === 'user' ? getUserPlainText(message) : '';
  const traceId = stringValue(message.traceId);
  const shareable = !!enableShare && !!message.messageId;
  // 重新生成（V6.3 服务端重跑）：所有 assistant 回复都提供入口；对中间某条重生成会把其之后的对话
  // 全部物理删除（不管相不相关），由 regenerateAssistant 弹确认兜底。
  // 不支持的 agent（带写工具家族）直接不显示按钮而非置灰。
  const showRegenerate =
    !!enableRegenerate &&
    !message.handoff &&
    message.role === 'assistant' &&
    isRegenerateSupportedAgent(message.agentName);
  const hideUsage = isConfirmCard || shouldHideUsage(message.agentName);
  const showAssistantActions =
    message.role === 'assistant' &&
    !streamingLast &&
    !isConfirmCard &&
    (!!assistantPlainText || shareable || !!traceId);

  // 卡片作答回传（提问卡作答 / 确认卡同意执行）：并入上一轮回复，不作为用户提问气泡展示，
  // 作答回顾卡片随回复左对齐，「同意执行」等文字以弱化状态行展示，无用户页脚
  if (message.role === 'user' && message.turnReply) {
    return (
      <TurnReplyMessage role="assistant">
        {embedParts.map((part, idx) => (
          <PartView key={`em-${idx}`} part={part} role={message.role} message={message} />
        ))}
        {bubbleParts
          .filter(part => part.kind === 'text')
          .map((part, idx) => (
            <TurnReplyLine key={`r-${idx}`}>
              <Icon icon="done" />
              {part.text.trim()}
            </TurnReplyLine>
          ))}
      </TurnReplyMessage>
    );
  }

  return (
    <BlockMessageContext.Provider value={blockContext}>
      <Message role={message.role}>
        {!isPlanStage &&
          attachmentParts.map((part, idx) => (
            <PartView key={`a-${idx}`} part={part} role={message.role} message={message} />
          ))}
        {!isPlanStage &&
          embedParts.map((part, idx) => (
            <PartView key={`em-${idx}`} part={part} role={message.role} message={message} />
          ))}
        {isPlanStage ? (
          <MessageContent role={message.role}>
            {renderPlanLayout({
              message,
              parts,
              streamingLast,
              reasoningInProgress,
              onRespond,
              onOpenPlanVersion,
              activeVersionLabel,
            })}
          </MessageContent>
        ) : (
          (bubbleParts.length > 0 || (submitting && isLast)) && (
            <MessageContent role={message.role}>
              {bubbleParts.map((part, idx) => (
                <React.Fragment key={part.kind === 'tool' ? `t-${part.id}` : `${part.kind[0]}-${idx}`}>
                  <PartView
                    part={part}
                    role={message.role}
                    streaming={streamingLast && idx === bubbleLastIdx}
                    onRespond={result => onRespond(eventBlockId(message, part), result)}
                    planDriftDisabled={submitting}
                    message={message}
                    currentAppName={currentAppName}
                    onOpenPreview={onOpenPreview}
                    onOpenPlanVersion={onOpenPlanVersion}
                    streamingLast={streamingLast}
                    activeVersionLabel={activeVersionLabel}
                    workLead={idx === leadWorkIdx ? workLead : null}
                    hideBuildApp={delivered}
                    historyProgress={historyProgress}
                    insideWork={insideWork}
                  />
                  {IS_DEBUG && part.ts && (
                    <DebugLine>
                      {part.kind} · {formatPartTs(part.ts)}
                    </DebugLine>
                  )}
                </React.Fragment>
              ))}
              {streamingLast &&
                !isBuildStage &&
                (!reasoningInProgress || executionProgressText) &&
                !extractInProgress && (
                  <LoadingRow role="status" aria-live="polite">
                    {executionProgressText && <span>{executionProgressText}</span>}
                    <LoadingDots dotNumber={3} />
                  </LoadingRow>
                )}
            </MessageContent>
          )
        )}
        {/* 回复底部页脚：操作栏（复制 / 朗读 / 重新生成 / 分享）+ 元信息（时间 + 扣费信用点）同一行。
          整行最新一条常驻、旧消息 hover 才显现；最后一条仍在 streaming（本轮在途）时不展示，
          等流式结束再出现，避免在途消息底部跳动。settled →「X 信用点」/ pending →「费用计算中…」+ 刷新；
          help-agent 不计费、非平台版无计费时 credits 置空只显示时间。 */}
        {message.role === 'assistant' && !streamingLast && !footerHidden && (
          <MessageFooter role="assistant">
            {showAssistantActions && (
              <AssistantActions
                text={assistantPlainText}
                always={isLast}
                shareable={shareable}
                traceId={traceId}
                enableFeedback={enableFeedback}
                onFeedback={onFeedback}
                submitting={submitting}
                selecting={selecting}
                opsDisabled={opsDisabled}
                showRegenerate={showRegenerate}
                regenerateDisabled={!message.messageId}
                onRegenerate={() => onRegenerate(message.id)}
                onShare={() => onShare(message.messageId)}
              />
            )}
            <MessageMeta
              time={message.time}
              credits={hideUsage ? null : turnSummary ? turnSummary.credits : message.credits}
              pending={hideUsage ? false : turnSummary ? turnSummary.pending : message.creditsPending}
              always={isLast}
              onRefresh={() =>
                turnSummary ? turnSummary.pendingMessages.forEach(onRefreshUsage) : onRefreshUsage(message)
              }
            />
          </MessageFooter>
        )}
        {/* 用户提问：发送时间 + 复制（右对齐同一行）。复制永远可用，不因搭建 / 方案而置灰。 */}
        {message.role === 'user' && (
          <MessageFooter role="user">
            <MessageMeta time={message.time} always={isLast}>
              {!!userPlainText && <CopyButton text={userPlainText} />}
            </MessageMeta>
          </MessageFooter>
        )}
      </Message>
    </BlockMessageContext.Provider>
  );
}
