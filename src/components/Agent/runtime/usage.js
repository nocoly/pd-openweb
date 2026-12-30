// 信用点用量：计费展示门控（由 ChatPanel 原样迁出）。
// 不展示信用点用量的 agent：help-agent（帮助/答疑）不计费，气泡上不显示费用、也不轮询用量。
import { fetchTraceUsage } from '../agentService';
import { getContextProjectId } from './context';

const HIDDEN_USAGE_AGENTS = ['help-agent'];

// 计费展示统一门控：非平台版（platformENV.isPlatform 为 false，如普通私有部署）无信用点计费体系，
// 计费相关交互整体隐藏——气泡下不显示费用（含历史消息自带的 usage.credits）、也不轮询用量。
export function shouldHideUsage(agentName) {
  return !window.platformENV.isPlatform || HIDDEN_USAGE_AGENTS.includes(agentName);
}

// 清掉所有在途的用量查询延迟定时器（切会话 / 新建会话 / 卸载时调）：避免回调写进已销毁会话的消息。
export function clearUsagePolls(ctx) {
  const { run } = ctx;

  run.usagePollTimers.forEach(clearTimeout);
  run.usagePollTimers.clear();
}

// 拉取本轮用量并写到对应 assistant 气泡：
//  - settled（已扣完）→ 写入 credits 终值并清掉计算中态；终值为 0（本轮未产生扣费）时置 null 不展示信用点行，
//    与历史消息里 usage.credits 为 0 的处理口径保持一致；取不到数值时保留气泡上已有的值。
//  - pending_aggregate（a2a 后台 async 还在扣）→ 置 creditsPending，气泡显示「费用计算中…」+ 刷新按钮，
//    并把 traceId / projectId 记在消息上供手动刷新重查。
export function applyTraceUsage(ctx, messageId, traceId, projectId) {
  const { set } = ctx;

  return fetchTraceUsage(traceId, projectId).then(({ settled, credits }) => {
    set.messages(current =>
      current.map(m => {
        if (m.id !== messageId) return m;
        if (settled)
          return {
            ...m,
            credits: credits != null ? (credits > 0 ? credits : null) : m.credits,
            creditsPending: false,
          };

        return { ...m, creditsPending: true, creditsTraceId: traceId, creditsProjectId: projectId };
      }),
    );
  });
}

// 新消息收尾后延迟 1s 查一次本轮用量（给后端落账留出时间）。pending 时由气泡上的刷新按钮手动重查，不再自动轮询。
export function startUsagePoll(ctx, messageId, traceId, projectId) {
  const { run } = ctx;

  if (!traceId || !projectId) return;
  const timer = setTimeout(() => {
    run.usagePollTimers.delete(timer);
    applyTraceUsage(ctx, messageId, traceId, projectId);
  }, 1000);

  run.usagePollTimers.add(timer);
}

// 「费用计算中…」刷新按钮：手动重查该条消息本轮用量（projectId 兜底取当前上下文组织）
export function handleRefreshUsage(ctx, message) {
  if (!message || !message.creditsTraceId) return;
  applyTraceUsage(ctx, message.id, message.creditsTraceId, message.creditsProjectId || getContextProjectId(ctx));
}
