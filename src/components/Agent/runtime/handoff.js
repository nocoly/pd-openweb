// 入口交接：从 Mingo 新首页带来的首条 prompt / 待恢复会话（window.mingoInitial*），或恢复上次会话（由 ChatPanel 迁出）。
import { clearAnonHandoff } from '../anonymous';
import { takeInitialPromptAgent } from '../promptAgents';
import { submitPrompt } from './conversation';
import { getDrawerSession } from './drawerSession';
import { handleNewConversation, loadSession } from './sessionLoader';

// 从 Mingo 新首页带过来的首条 prompt / 待恢复会话：mount 后自动发起一轮 / 加载历史会话。
// 注意：MingoWelcome 提交时若 Mingo 还未 pin，会触发 SET_MINGO_FIXED → 父级重挂 Mingo → Agent 也会被 unmount 一次。
// 用 setTimeout 0 + cleanup 清 timer：只有真正活下来的那次 mount 的 timer 才会执行 delete + 发起。
// 返回取消函数：本次挂载被立即卸载时取消（只有真正活下来的那次挂载才会执行）。
export function consumeInitialHandoff(ctx) {
  const { run, config } = ctx;

  const initial = window.mingoInitialMessage;
  const attachments = window.mingoInitialAttachments;
  const mentions = window.mingoInitialMentions;
  const initialContext = window.mingoInitialContext;
  const newConversation = window.mingoInitialNewConversation;
  const groupId = window.mingoInitialGroupId;
  const handoffKey = window.mingoInitialHandoffKey;
  const hasAttachments = Array.isArray(attachments) && attachments.length > 0;
  const explicitInitialSessionId = window.mingoInitialSessionId;
  // 匿名单页 plan / 帮助模式（本地已对话过标记直进对话详情）按 runtime.initialSessionId 自动恢复；
  // 其它登录态仍只认显式交接的会话（window.mingoInitialSessionId）
  const runtimeInitialSessionId =
    ((config.anonymous && config.isSingleMingoPlan) || config.helpMode) &&
    config.autoLoadInitialSession !== false &&
    !initial &&
    !hasAttachments &&
    config.initialSessionId
      ? config.initialSessionId
      : '';
  const targetInitialSessionId = explicitInitialSessionId || runtimeInitialSessionId;

  if (!initial && !hasAttachments && !targetInitialSessionId) {
    // 无显式恢复目标：尝试恢复上次会话（关闭抽屉重开时回到上次对话），匿名模式除外。
    // 全页落地页（disableSessionRestore）自行用 URL 管理会话，/mingo 必须是新会话，不自动恢复上次对话。
    if (config.anonymous || config.disableSessionRestore) return undefined;
    const accountId =
      (window.md && window.md.global && window.md.global.Account && window.md.global.Account.accountId) || '';
    const stored = config.drawerSessionScope
      ? getDrawerSession(config.drawerSessionScope)
      : accountId
        ? (window.localStorage.getItem(`md_agent_last_session_${accountId}`) || '').trim()
        : '';

    if (!stored) return undefined;
    const restoreTimer = setTimeout(() => {
      loadSession(ctx, stored);
    }, 0);

    return () => clearTimeout(restoreTimer);
  }

  const timer = setTimeout(() => {
    delete window.mingoInitialMessage;
    delete window.mingoInitialAttachments;
    delete window.mingoInitialMentions;
    delete window.mingoInitialGroupId;
    delete window.mingoInitialSessionId;
    delete window.mingoInitialHandoffKey;
    delete window.mingoInitialContext;
    delete window.mingoInitialNewConversation;
    // 分组内 AI 创建：记下分组 id，供 composeChatContext 拼进 context.groupId
    if (groupId) run.groupId = groupId;
    const submitInitial = () => {
      if (!initial && !hasAttachments) return;
      if (newConversation) handleNewConversation(ctx);
      if (initialContext) {
        ctx.set.hostContext(initialContext);
        run.hasHandoffContext = true;
      }

      const agentName = takeInitialPromptAgent();
      ctx.set.selectedPromptAgent(agentName || '');
      submitPrompt(ctx, initial || '', hasAttachments ? attachments : undefined, mentions, {
        agentName,
        onSubmitStart: () => handoffKey && clearAnonHandoff(handoffKey),
      });
    };

    if (targetInitialSessionId) {
      // 恢复目标与首条消息可能同时存在（帮助单会话续接）：先加载历史再发送首条消息；
      // optional：固定会话尚不存在时静默跳过恢复，直接按新会话发起
      loadSession(ctx, targetInitialSessionId, {
        autoOpenBuilder: run.autoOpenInitialBuilder,
        initialPlanArtifact: ctx.config.initialPlanArtifact,
        initialHistoryMessages: ctx.config.initialHistoryMessages,
        optional: !!(initial || hasAttachments),
      }).then(submitInitial);
      run.autoOpenInitialBuilder = false;
    } else {
      submitInitial();
    }
  }, 0);

  return () => clearTimeout(timer);
}
