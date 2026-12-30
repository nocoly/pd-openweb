// 按「轮」合并展示：卡片作答回传（提问卡作答、确认卡同意执行）会触发新请求，但与前后回复同属一轮。
// 一轮内只在最后一条回复下展示页脚（操作栏 + 时间 + 信用点），复制取整轮正文、信用点为整轮合计。
import { extractCodeBlocks } from '../blocks/registry';
import { executionTimeRange } from '../progress/records';
import { getAssistantPlainText, groupTurns } from '../runtime/messages';
import {
  CARD_CONFIRM_REPLY_TYPE,
  CARD_CONFIRM_TYPE,
  extractDockedFence,
  extractEmbedSegments,
  hasDeliveryBlock,
} from '../ui/embed/protocol';

// 信用点合计：浮点相加后去掉尾差（0.1 + 0.2）；全无结算值时为 null（不展示费用）
function sumCredits(values) {
  const settled = values.filter(value => typeof value === 'number');

  if (!settled.length) return null;
  return Number(settled.reduce((total, value) => total + value, 0).toFixed(6));
}

// 执行摘要和实时记录都按单次请求取起止区间，再合并重叠区间。
function workDuration(messages) {
  const intervals = [];
  let duration = 0;
  let known = false;

  for (const { parts = [], executionTiming } of messages) {
    const phase = parts.find(part => part.kind === 'work');
    const summary = phase?.summary;
    const records = Object.values(executionTiming || {});

    if (records.some(({ startedAt, finishedAt }) => !Number.isFinite(finishedAt) || finishedAt < startedAt)) {
      return null;
    }

    const range = records.length
      ? {
          startedAt: Math.min(...records.map(record => record.startedAt)),
          finishedAt: Math.max(...records.map(record => record.finishedAt)),
        }
      : executionTimeRange(parts);
    const start = summary ? summary.startedAt : range ? range.startedAt : phase?.ts;
    const end = summary ? summary.finishedAt : range ? range.finishedAt : phase?.finishedAt;

    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      intervals.push([start, end]);
      known = true;
    } else if (Number.isFinite(summary?.durationSeconds)) {
      duration += summary.durationSeconds * 1000;
      known = true;
    } else if (summary || range) {
      return null;
    }
  }

  let end = -Infinity;
  intervals
    .sort(([a], [b]) => a - b)
    .forEach(([start, finish]) => {
      duration += Math.max(0, finish - Math.max(start, end));
      end = Math.max(end, finish);
    });
  return known ? duration : null;
}

// 仅当紧随其后的助手已接受并提供完整问答事实时，收敛旧回执卡；错误/旧协议仍保留回顾。
function hasAnswerDetails(parts, ids) {
  return (parts || []).some(part =>
    part.kind === 'work'
      ? hasAnswerDetails(part.children, ids)
      : part.kind === 'step-group' &&
        part.standardExecution &&
        part.steps.some(
          step =>
            step.action === 'ask_user' &&
            step.answers?.length === ids.length &&
            step.answers.every(answer => ids.includes(answer.id)),
        ),
  );
}

// 返回 Map<message.id, { footerHidden, summary, foldedInto, foldIds }>：
// footerHidden —— 轮内非最后一条回复，隐藏页脚；summary —— 多段回复的轮在最后一条回复上的整轮汇总；
// 每个执行阶段结束时，仅将本阶段的澄清与作答回传折进对应「已工作」，已交付结果保留在外：
// 被折叠的消息带 foldedInto（不在列表单独渲染），对应阶段回复带 foldIds（按序渲染进折叠内容）
export function buildTurnLayout(messages) {
  const layout = new Map();
  const set = (id, patch) => layout.set(id, { footerHidden: false, summary: null, ...layout.get(id), ...patch });

  const richPlanIds = new Set();

  messages.forEach((message, index) => {
    const parts = message.parts || [];

    if (message.role === 'assistant') {
      parts
        .filter(part => part.kind === 'text')
        .forEach(part => {
          extractCodeBlocks(message.messageId || message.id, part.text).forEach(block => {
            if (
              block.type === CARD_CONFIRM_TYPE &&
              typeof block.data.content === 'string' &&
              block.data.content.trim()
            ) {
              richPlanIds.add(block.id);
            }
          });
        });
      return;
    }

    if (message.role !== 'user' || !message.turnReply) return;
    // 有完整方案卡时，其「已确认」状态已表达同意执行；旧卡或缺少原方案的历史仍保留回执。
    const confirmed = extractEmbedSegments(message.rawText).some(
      segment =>
        segment.suffix === CARD_CONFIRM_REPLY_TYPE &&
        segment.data.action === 'agree' &&
        richPlanIds.has(segment.data.id),
    );

    const plainReply = parts.length === 1 && parts[0].kind === 'text' ? parts[0].text : '';
    const standardReply = typeof plainReply === 'string' && ['同意执行', _l('同意执行')].includes(plainReply.trim());

    if (confirmed && standardReply) {
      set(message.id, { hiddenReply: true });
      return;
    }

    if (parts.length !== 1 || parts[0].kind !== 'embed' || !['ask_reply', 'card_ask_reply'].includes(parts[0].suffix))
      return;
    const answers = parts[0].data?.answers;
    const next = messages[index + 1];
    if (
      Array.isArray(answers) &&
      answers.length &&
      answers.every(answer => typeof answer?.id === 'string' && answer.id) &&
      next?.role === 'assistant' &&
      hasAnswerDetails(
        next.parts,
        answers.map(answer => answer.id),
      )
    )
      set(message.id, { hiddenReply: true });
  });

  groupTurns(messages).forEach(indexes => {
    const assistants = indexes.map(index => messages[index]).filter(message => message.role === 'assistant');
    const last = assistants[assistants.length - 1];
    const summary =
      assistants.length > 1
        ? {
            text: assistants.map(getAssistantPlainText).filter(Boolean).join('\n\n'),
            credits: sumCredits(assistants.map(message => message.credits)),
            pending: assistants.some(message => message.creditsPending),
            pendingMessages: assistants.filter(message => message.creditsPending),
          }
        : null;

    assistants.forEach(message => {
      set(message.id, { footerHidden: message !== last, summary: message === last ? summary : null });
    });

    let pending = [];
    let completed = false;

    indexes.forEach(index => {
      const message = messages[index];

      if (index === indexes[0] && message.role === 'user') return;
      // 正式结果之后的补充消息同样属于已交付内容；收到新的卡片作答才开始下一个执行阶段。
      if (completed) {
        if (message.role !== 'user' || !message.turnReply) return;
        completed = false;
      }

      const parts = message.parts || [];
      const next = messages[index + 1];
      // 全部跳过的作答在实时和历史列表都会省略，仍可从前一条回复的提问卡识别续接。
      const continues =
        (next?.role === 'user' && next.turnReply) ||
        (next?.role === 'assistant' && parts.some(part => part.kind === 'text' && extractDockedFence(part.text)?.data));
      const work = message.role === 'assistant' && parts.find(part => part.kind === 'work');
      const ended = message.role === 'assistant' && parts.some(part => part.workEndSeen);
      const delivered =
        ended ||
        (message.role === 'assistant' && parts.some(part => part.kind === 'text' && hasDeliveryBlock(part.text)));
      const hasWork = work ? !work.summaryOnly || !continues || delivered : ended && pending.length > 0;

      if (!hasWork && !delivered) {
        pending.push(message);
        return;
      }

      if (hasWork && message.executionTiming && !pending.length) {
        set(message.id, { workDurationMs: workDuration([message]) });
      }

      if (hasWork && pending.length) {
        pending.forEach(item => set(item.id, { foldedInto: message.id }));
        set(message.id, {
          foldIds: pending.map(item => item.id),
          workDurationMs: workDuration([...pending.filter(item => item.role === 'assistant'), message]),
        });
      }

      pending = [];
      completed = true;
    });
  });

  return layout;
}
