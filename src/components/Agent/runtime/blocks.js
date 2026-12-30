// 会话里的交互卡片（block）：汇总、回传、停止。卡片来自消息正文的代码块、消息内的事件片段与会话级拦截卡；
// 回传优先走类型自带的通道（提问卡 ask_reply、确认卡 confirmation、错误卡按原提问重发），否则以 block_reply 作为用户消息回传。
import { extractCodeBlocks, extractPartBlocks, getBlockDefinition } from '../blocks/registry';
import { BLOCK_REPLY_SUFFIX, BLOCK_STATUS, buildEmbedFence, CARD_CONFIRM_TYPE } from '../ui/embed/protocol';
import { submitPrompt } from './conversation';
import { stop } from './runTurn';
import { saveStoppedAsk } from './stoppedBlocks';

function textOf(message) {
  return (message.parts || [])
    .filter(part => part.kind === 'text')
    .map(part => part.text || '')
    .join('\n\n');
}

// 已回传过的卡片 id（历史里的 block_reply）
function repliedIds(messages) {
  const ids = new Set();

  messages.forEach(message =>
    (message.parts || []).forEach(part => {
      if (part.kind === 'embed' && part.suffix === BLOCK_REPLY_SUFFIX && part.data && part.data.id)
        ids.add(part.data.id);
    }),
  );
  return ids;
}

const memo = new WeakMap();

// 全部卡片：引用不变时返回同一数组（供订阅方比较）
export function getBlocks(ctx) {
  const { messages, interceptError } = ctx.getState();
  const cached = memo.get(ctx);

  if (cached && cached.messages === messages && cached.interceptError === interceptError) return cached.value;
  const replied = repliedIds(messages);
  const blocks = [];
  const lastMessage = messages[messages.length - 1];

  messages.forEach(message => {
    if (message.role !== 'assistant') return;
    blocks.push(...extractCodeBlocks(message.messageId || message.id, textOf(message)), ...extractPartBlocks(message));
  });

  // 会话级拦截卡：锚定到最后一条回复
  if (interceptError) {
    const lastAssistant = [...messages].reverse().find(m => m.role === 'assistant');

    blocks.push({
      id: 'intercept-error',
      type: 'intercept-error',
      data: interceptError,
      status: BLOCK_STATUS.READY,
      source: 'event',
      anchor: { messageId: lastAssistant ? lastAssistant.id : '' },
    });
  }

  // 确认卡只在所在回复仍是最后一条消息时可操作：「同意执行」或用户自行输入调整意见后即有新消息，卡片转为已完成
  const isStaleConfirm = block =>
    block.type === CARD_CONFIRM_TYPE &&
    !(lastMessage && (lastMessage.id === block.anchor.messageId || lastMessage.messageId === block.anchor.messageId));
  const value = blocks.map(block =>
    replied.has(block.id) || isStaleConfirm(block) ? { ...block, status: BLOCK_STATUS.DONE } : block,
  );

  memo.set(ctx, { messages, interceptError, value });
  return value;
}

// 回传卡片结果
export function respond(ctx, blockId, result) {
  const block = getBlocks(ctx).find(item => item.id === blockId);

  if (!block) return false;
  // ③ tool call：后端暂不转发，只预留
  if (block.source === 'tool') {
    console.warn('[agent] tool call 回传尚未支持', blockId);
    return false;
  }

  const def = getBlockDefinition(block.type);

  if (def && def.respond) {
    def.respond(ctx.actions, block, result);
    return true;
  }

  const anchor = ctx
    .getState()
    .messages.find(m => m.id === block.anchor.messageId || m.messageId === block.anchor.messageId);

  submitPrompt(
    ctx,
    buildEmbedFence(BLOCK_REPLY_SUFFIX, { id: block.id, type: block.type, result }),
    undefined,
    undefined,
    {
      agentName: (anchor && anchor.agentName) || undefined,
    },
  );
  return true;
}

// 「停止」可停止的卡片（如提问卡）：不作答也不跳过，直接结束本轮——终止服务端 run、收起卡片，
// 并按会话记下这张卡片，避免刷新后又弹回来。
// 「取消」可取消的卡片（新协议提问卡）：卡片出现时本轮已结束，只收起并记下卡片，不终止、不发请求
export function stopBlock(ctx, blockId) {
  const block = getBlocks(ctx).find(item => item.id === blockId);
  const def = block && getBlockDefinition(block.type);

  if (!def || !(def.stoppable || def.cancelable)) return false;
  const message = ctx
    .getState()
    .messages.find(m => m.id === block.anchor.messageId || m.messageId === block.anchor.messageId);
  const { sessionId } = ctx.getState();

  if (def.stoppable) stop(ctx);
  if (!message) return true;
  ctx.set.stoppedAskKey(message.messageId || message.id);
  saveStoppedAsk(sessionId, message.messageId);
  return true;
}

// 拦截卡操作：retry 重试（官网未登录 plan 入口交给入口页处理）/ close 关闭
export function handleInterceptAction(ctx, action) {
  const error = ctx.getState().interceptError;
  if (action === 'retry' && (error?.retryable === false || error?.errorCode === 'agent_handoff_recovery_required'))
    return;
  ctx.set.interceptError(null);
  if (action !== 'retry') return;
  if (ctx.config.onRetryIntercept) ctx.config.onRetryIntercept();
  else ctx.actions.retryLastMessage();
}
