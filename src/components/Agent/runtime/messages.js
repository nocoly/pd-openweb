// 会话消息的构造与整理：本地消息结构、后端 messageId 对齐、标题取值（由 ChatPanel 原样迁出）。
import { getCreationSessionTitle } from '../creationRecommendation';
import {
  CARD_CONFIRM_REPLY_TYPE,
  extractEmbedSegments,
  isSilentEmbedSegment,
  isTurnReplySegment,
  stripDeliveryBlocks,
  stripDockedBlocks,
} from '../ui/embed/protocol';

export const ASSISTANT_NAME = 'Mingo';

export const uid = prefix => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;

// 把会话消息列表（时间正序）的后端 messageId 对齐回填到本地消息：从尾部按角色逐条比对，
// 遇角色不齐即停，避免隐藏 / 汇总消息错位导致错配；已被占用的 id 不复用。
// 返回补齐后的新数组；无任何补齐则返回 null。
export function alignMessageIds(list, history) {
  // 先按已知的服务端段编号核实；不得按角色把未保存段配给另一条历史消息。
  const historyIds = new Set(history.map(m => m.messageId).filter(Boolean));
  const identified = list.map(m =>
    m.streamMessageId && !m.messageId && historyIds.has(m.streamMessageId) ? { ...m, messageId: m.streamMessageId } : m,
  );
  const usedIds = new Set(identified.map(m => m.messageId).filter(Boolean));
  const next = [...identified];
  let i = next.length - 1;
  let j = history.length - 1;
  let patched = identified.some((m, index) => m !== list[index]);

  while (i >= 0 && j >= 0) {
    const knownId = next[i].messageId || next[i].streamMessageId;

    if (knownId) {
      const at = history.findIndex(m => m.messageId === knownId);

      // 没有持久化的段不能占用另一段的编号，也不消耗历史游标。
      if (at < 0) {
        i--;
        continue;
      }

      if (at > j) break;
      j = at;
    }

    if (next[i].role !== history[j].role) break;
    const historyId = history[j].messageId;

    if (!next[i].messageId && historyId && !usedIds.has(historyId)) {
      next[i] = { ...next[i], messageId: historyId };
      usedIds.add(historyId);
      patched = true;
    }

    i--;
    j--;
  }

  return patched ? next : null;
}

// 纯确认回执需要保留展示内容，供即时消息、历史和分享恢复确认状态。
export function getUserMessageSegments(text) {
  const segments = extractEmbedSegments(text);
  const [segment] = segments;

  if (
    segments.length === 1 &&
    segment.type === 'embed' &&
    segment.suffix === CARD_CONFIRM_REPLY_TYPE &&
    segment.data.action === 'agree'
  ) {
    segments.push({ type: 'text', text: _l('同意执行') });
  }

  return segments;
}

export function userMessageFrom(text, attachments) {
  const parts = [];

  if (attachments.length) parts.push({ kind: 'attachment', items: attachments, ts: Date.now() });
  // 用户消息不走 markdown：把 ```mingo_embed_data_*``` 抽成独立 embed part，其余按纯文本渲染
  let turnReply = false;

  if (text) {
    getUserMessageSegments(text).forEach(seg => {
      if (seg.type === 'embed') {
        if (isTurnReplySegment(seg.suffix)) turnReply = true;
        // 静默段（系统触发语 / 全部跳过的 ask_reply）不进 parts：parts 为空时整条消息不渲染（见 submitPrompt）
        if (isSilentEmbedSegment(seg.suffix, seg.data)) return;
        parts.push({ kind: 'embed', suffix: seg.suffix, data: seg.data, ts: Date.now() });
      } else if (seg.text.trim()) {
        parts.push({ kind: 'text', text: seg.text, ts: Date.now() });
      }
    });
  }

  // time：用户消息发送时间，与助手消息一致地在 meta 行展示
  // turnReply：卡片作答回传，不单独成轮（见 groupTurns）
  return { id: uid('user'), role: 'user', name: _l('你'), parts, time: Date.now(), turnReply, rawText: text || '' };
}

// assistant 回复正文（供复制 / 朗读）：只取文本 part（工作过程已由 carveWorkParts 折进 work part），
// 剥掉固定在输入区的卡片围栏（如提问卡）与交付卡片的对象清单后拼接，即为回复的文字内容。
export function getAssistantPlainText(message) {
  return (message.parts || [])
    .filter(part => part.kind === 'text')
    .map(part => stripDeliveryBlocks(stripDockedBlocks(part.text || '')))
    .join('\n\n')
    .trim();
}

// 一轮对话的起点：真实用户提问（卡片作答回传不算新一轮）
export function isTurnStart(message) {
  return message.role === 'user' && !message.turnReply;
}

// 按「轮」切分消息下标：一轮 = 一条真实用户提问 + 其后到下一条真实提问之间的所有回复与卡片作答回传。
// 提问卡 / 确认卡的作答会触发新请求，但展示、复制、计费汇总与分享都按同一轮处理。
export function groupTurns(messages) {
  const turns = [];

  messages.forEach((message, index) => {
    if (isTurnStart(message) || !turns.length) turns.push([]);
    turns[turns.length - 1].push(index);
  });
  return turns;
}

export function assistantMessage() {
  // time：本轮助手消息生成时间，与信用点同一行展示（见 MessageMeta）
  return { id: uid('assistant'), role: 'assistant', name: ASSISTANT_NAME, parts: [], time: Date.now() };
}

// 用户提问正文（供复制）：取文本 part 拼接（embed / 附件 part 不计入）。
export function getUserPlainText(message) {
  return (message.parts || [])
    .filter(part => part.kind === 'text')
    .map(part => part.text || '')
    .join('\n')
    .trim();
}

// 会话默认标题：取首条用户消息文本（与后端 firstMessage / 历史列表标题同源），供分享弹窗标题默认值。
export function getSessionTitleFromMessages(list) {
  const firstUser = (list || []).find(m => m.role === 'user');

  if (!firstUser) return '';
  const text = getUserPlainText(firstUser);

  return getCreationSessionTitle(firstUser.rawText || text) || text;
}
