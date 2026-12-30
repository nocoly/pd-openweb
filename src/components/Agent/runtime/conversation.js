// 对话动作：发送、重试、提问卡作答 / 停止（由 ChatPanel 迁出）。
import { emitter } from 'src/utils/platform/browser/dom';
import { AGENT_HEADER_EVENT, mapAttachmentForRequest } from '../agentService';
import { getCreationSessionTitle } from '../creationRecommendation';
import { WEBSITE_REQUIREMENTS_AGENT_NAME } from '../promptAgents';
import { ASK_REPLY_SUFFIX, buildEmbedFence, CARD_CONFIRM_REPLY_TYPE } from '../ui/embed/protocol';
import { streamAgentResponse } from './flows/send';
import { assistantMessage, getSessionTitleFromMessages, getUserPlainText, userMessageFrom } from './messages';

export async function submitPrompt(ctx, text, presetAttachments, mentions, options = {}) {
  const { sessionId, draftAttachments, submitting } = ctx.getState();
  const { run, set } = ctx;

  const promptText = (text || '').trim();
  const attachments =
    presetAttachments || draftAttachments.filter(f => f.status === 'uploaded').map(mapAttachmentForRequest);

  // 必须有正文才能提交：仅有附件（无文本内容）不支持发送，与 PromptInput 发送按钮禁用态一致，
  // 同时拦住首页预设附件等绕过 UI 的提交路径。
  if (!promptText || submitting) return;

  const user = userMessageFrom(promptText, attachments);
  const assistant = assistantMessage();

  run.startedPaths = new Set();
  set.interceptError(null); // 新一轮开始：清掉上一轮的拦截卡

  // 全部跳过的 ask_reply 等静默消息 parts 为空：照常发后端但不在列表插入空气泡（对齐设计稿「界面中不显示」）
  set.messages(current => [...current, ...(user.parts.length ? [user] : []), assistant]);
  set.draft('');
  set.draftAttachments([]);
  set.pendingEdits([]);
  // 发起首条消息即标记会话激活：/agent 落地页据此回写 URL、刷新左侧历史
  // title：优先后端标题；否则续接会话取已有首条消息、新会话取本次提交（messagesRef 尚未含新消息）
  const creationTitle = getCreationSessionTitle(promptText);
  const existingTitle = ctx.getState().backendSessionTitle || getSessionTitleFromMessages(ctx.getState().messages);
  // 静默推荐不会进入消息列表，保留可读默认标题供流结束事件及分享入口复用。
  if (!existingTitle && creationTitle) set.backendSessionTitle(creationTitle);
  emitter.emit(AGENT_HEADER_EVENT.SESSION_ACTIVE, {
    sessionId,
    title: existingTitle || creationTitle || getUserPlainText(user),
    drawerSessionScope: ctx.config.drawerSessionScope,
  });
  if (options.onSubmitStart) options.onSubmitStart();
  await streamAgentResponse(ctx, assistant.id, promptText, attachments, mentions, options);
}

export function retryAssistant(ctx, assistantId, promptText) {
  const { submitting } = ctx.getState();
  const { run, set } = ctx;

  if (submitting || !promptText || ctx.getState().messages.find(m => m.id === assistantId)?.handoff) return;
  run.startedPaths = new Set();
  // 清空该回复并一并清掉旧 messageId：重发会在后端生成新消息，旧 id 已失效，
  // 清掉后由本轮 completed 事件回填新 id，避免分享指向被替换的旧内容。
  set.messages(current =>
    current.map(m =>
      m.id === assistantId
        ? { ...m, parts: [], executionTiming: undefined, messageId: undefined, streamMessageId: undefined }
        : m,
    ),
  );
  set.historyScrollSignal(s => s + 1);
  streamAgentResponse(ctx, assistantId, promptText);
}

// 错误拦截卡「重试」：优先重发当前轮原始请求；历史会话回退到最后一条用户消息。
// 不清空该 assistant 消息（保留已有进度/内容），直接基于其继续重发。
export function retryLastMessage(ctx) {
  const { submitting, messages, sessionId, interceptError } = ctx.getState();
  const { run } = ctx;

  if (
    submitting ||
    interceptError?.retryable === false ||
    interceptError?.errorCode === 'agent_handoff_recovery_required'
  )
    return;
  const reversed = [...messages].reverse();
  const lastUser = reversed.find(m => m.role === 'user');
  const lastAssistant = reversed.find(m => m.role === 'assistant');

  if (!lastAssistant || lastAssistant.handoff) return;
  const request = run.lastRequest;

  // 回执可能只含 embed，全部跳过时甚至不插入用户气泡，不能从展示文字反推原始请求。
  if (request?.sessionId === sessionId && request.assistantId === lastAssistant.id) {
    run.startedPaths = new Set();
    streamAgentResponse(ctx, lastAssistant.id, request.promptText, request.attachments, request.mentions, {
      agentName: request.agentName,
      preserveAgentName: request.preserveAgentName,
    });
    return;
  }

  if (!lastUser) return;
  const promptText =
    lastUser.rawText ||
    (lastUser.parts || [])
      .filter(p => p.kind === 'text')
      .map(p => p.text)
      .join('\n')
      .trim();

  if (!promptText) return;
  run.startedPaths = new Set();
  streamAgentResponse(ctx, lastAssistant.id, promptText);
}

// mingo_ask 提问卡作答提交：打包成 ask_reply embed 作为一条用户消息发回（新协议提问卡传 replyType 走 card_ask_reply）。
// 续上「提问的那个 agent」（卡片来源消息的 agentName）、不重路由，仅本次生效；
// 未捕获到 agentName（老后端/缺 route 事件）则回退到正常路由，无回归。
export function submitAskReply(ctx, { answers, replyType = ASK_REPLY_SUFFIX, sourceMessageId } = {}) {
  const { messages } = ctx.getState();

  if (!Array.isArray(answers) || !answers.length) return;
  const askMsg = sourceMessageId
    ? messages.find(m => m.id === sourceMessageId || m.messageId === sourceMessageId)
    : messages[messages.length - 1];
  if (sourceMessageId && !askMsg) return;
  if (askMsg?.streamMessageId && !askMsg.messageId) {
    if (!ctx.getState().submitting) alert(_l('请刷新会话核实卡片状态后再操作'), 3);
    return;
  }

  const continueAgent = askMsg && askMsg.role === 'assistant' ? askMsg.agentName : undefined;

  const questionMessageId = continueAgent === WEBSITE_REQUIREMENTS_AGENT_NAME ? askMsg.messageId : undefined;
  submitPrompt(
    ctx,
    buildEmbedFence(replyType, { answers, ...(questionMessageId && { questionMessageId }) }),
    undefined,
    undefined,
    {
      agentName: continueAgent,
      preserveAgentName: true,
    },
  );
}

// 确认卡以结构化回执续接原 Agent，确认文案只在界面显示。
export function submitConfirmReply(ctx, block, result) {
  const { messages } = ctx.getState();
  const anchorId = block && block.anchor && block.anchor.messageId;
  const anchor = messages.find(m => m.id === anchorId || m.messageId === anchorId);

  if (anchor?.streamMessageId && !anchor.messageId) {
    if (!ctx.getState().submitting) alert(_l('请刷新会话核实卡片状态后再操作'), 3);
    return;
  }

  const data = (block && block.data) || {};
  const reply = buildEmbedFence(CARD_CONFIRM_REPLY_TYPE, {
    id: block && block.id,
    header: data.header || '',
    summary: data.summary || '',
    action: 'agree',
    ...(data.backupOption && typeof data.backupOption === 'object' && !Array.isArray(data.backupOption)
      ? { backup: typeof result?.backup === 'boolean' ? result.backup : data.backupOption.defaultChecked === true }
      : {}),
  });

  submitPrompt(ctx, reply, undefined, undefined, {
    agentName: (anchor && anchor.agentName) || undefined,
    preserveAgentName: true,
  });
}
