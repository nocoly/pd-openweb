// 消息片段（part）的渲染（由 ChatPanel 迁出）。
import React from 'react';
import AddedFiles from 'src/components/Mingo/ChatBot/components/AddedFiles';
import { CodeBlockCard, EventBlockCard, InlineCodeBlockCard, isEventBlock } from '../blocks/BlockView';
import { IS_DEBUG } from '../debug';
import StepGroup from '../progress/StepGroup';
import { ExtractStatus, MessageResponse, Reasoning, ToolCall, WorkPhase } from '../ui';
import {
  ASK_SUFFIX,
  CARD_ASK_TYPE,
  CARD_CONFIRM_TYPE,
  extractDockedFence,
  stripDockedBlocks,
  stripEmbedBlock,
} from '../ui/embed/protocol';
import { stripIncompleteWorkEndMark } from '../workParts';
import { PlainUserText } from './styles';

export default function PartView({
  part,
  role,
  streaming,
  onRespond,
  planDriftDisabled,
  message,
  currentAppName,
  onOpenPreview,
  onOpenPlanVersion,
  streamingLast,
  activeVersionLabel,
  workLead,
  hideBuildApp = false,
  historyProgress,
  insideWork = false,
}) {
  if (part.kind === 'step-group') return <StepGroup group={part} />;

  if (part.kind === 'reasoning') {
    return (
      <Reasoning streaming={streaming} defaultOpen={part.open}>
        {part.text}
      </Reasoning>
    );
  }

  if (part.kind === 'work') {
    return (
      <WorkPhase
        items={part.children}
        lead={workLead ? workLead.content : null}
        startedAt={part.ts}
        durationMs={workLead?.durationMs}
        inline={insideWork && part.summaryOnly}
        finishedAt={part.finishedAt}
        summary={part.summary}
        defaultOpen={part.defaultOpen}
        progress={part.historyPending ? historyProgress : null}
      />
    );
  }

  if (part.kind === 'tool') {
    // 仅在 localStorage.isDebug 开启时展示；正常用户看不到工具调用噪声
    if (!IS_DEBUG) return null;
    return (
      <ToolCall title={part.title} status={part.status} input={part.input} output={part.output} error={part.error} />
    );
  }

  if (part.kind === 'extract') {
    return <ExtractStatus part={part} />;
  }

  // ② 事件卡片（构建进度、确认卡、错误卡）：统一走登记表
  if (isEventBlock(part.kind)) {
    return (
      <EventBlockCard
        part={part}
        message={message}
        respond={onRespond}
        env={{
          disabled: planDriftDisabled,
          currentAppName,
          onOpenPreview,
          onOpenPlanVersion,
          streamingLast,
          activeVersionLabel,
        }}
      />
    );
  }

  if (part.kind === 'attachment') {
    return (
      <AddedFiles
        readonly
        hideShare
        files={(part.items || []).map(item => ({
          id: `${message.id}-att-${item.url || item.name}`,
          name: item.name,
          size: item.size,
          type: item.type === 'image' ? 'image/' : '',
          url: item.url,
          status: 'uploaded',
        }))}
      />
    );
  }

  // ① 代码块卡片（用户侧的修改计划、提问作答回顾等）
  if (part.kind === 'embed') {
    return <CodeBlockCard type={part.suffix} data={part.data} />;
  }

  // 用户消息不走 markdown：纯文本渲染（保留换行），embed 已在上面单独处理
  if (role === 'user') {
    return <PlainUserText>{part.text}</PlainUserText>;
  }

  // 完成标记在流式途中可能只到了一半，闭合前先隐藏，避免标签文本闪现。
  const partIndex = message?.parts?.indexOf(part) ?? -1;
  const prefix =
    partIndex > 0
      ? message.parts
          .slice(0, partIndex)
          .filter(item => item.kind === 'text')
          .map(item => item.text || '')
          .join('')
      : '';
  const rawText = streaming ? stripIncompleteWorkEndMark(prefix + (part.text || '')).slice(prefix.length) : part.text;
  // 固定在输入区的卡片（如提问卡）围栏从气泡正文里剥掉：待答时固定底部、作答后由回传回顾呈现，正文只留引导语
  const docked = stripDockedBlocks(rawText);
  // 同一条回复已有交付卡片：旧的 build_app 对象清单不再重复展示
  const text = hideBuildApp ? stripEmbedBlock(docked, 'build_app') : docked;
  const decision = extractDockedFence(rawText);
  const plan =
    decision?.type === CARD_CONFIRM_TYPE && typeof decision.data?.content === 'string' && decision.data.content.trim();
  // 卡片可能横跨多个文本 part，终态按与底部卡片相同的完整消息判定，避免误报半片段。
  const finalDecision =
    !streaming && !streamingLast && decision?.opened && message?.parts
      ? extractDockedFence(
          message.parts
            .filter(item => item.kind === 'text')
            .map(item => item.text || '')
            .join('\n\n'),
        )
      : decision;

  return (
    <>
      <MessageResponse role={role} streaming={streaming}>
        {text}
      </MessageResponse>
      {!streaming &&
        !streamingLast &&
        role === 'assistant' &&
        decision?.opened &&
        finalDecision?.opened &&
        !finalDecision.data &&
        (finalDecision.type === ASK_SUFFIX || finalDecision.type === CARD_ASK_TYPE) && (
          <div role="status">{_l('问题卡片生成失败，请直接输入补充需求继续。')}</div>
        )}
      {!!plan && (
        <InlineCodeBlockCard
          type={CARD_CONFIRM_TYPE}
          data={decision.data}
          code={decision.json}
          isStreaming={streaming}
        />
      )}
    </>
  );
}
