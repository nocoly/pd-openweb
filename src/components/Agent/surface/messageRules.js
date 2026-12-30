// 消息操作的 agent 规则：哪些回复不支持分享 / 重新生成（由 ChatPanel 迁出）。
import { COMPUTE_AGENT_NAME } from '../computeAgentDebug';

// 「搭建应用 / 方案生成」类消息的 agentName：build（搭建应用）+ plan（方案生成，登录态 / 产品版 / 匿名版）。
// 这些消息暂不支持重新生成 / 分享，其对应用户提问的复制同样禁用（图标置灰）。
export const BUILD_PLAN_AGENT_NAMES = [
  'build-app-agent',
  'create-app-plan-streaming',
  'app-plan-builder',
  'app-plan-builder-public',
];

export function isBuildOrPlanAgent(agentName) {
  return !!agentName && BUILD_PLAN_AGENT_NAMES.includes(agentName);
}

// 重新生成会重新执行工具调用。应用写操作与 Compute 各阶段的回复不提供重跑入口。
const REGENERATE_BLOCKED_AGENTS = [
  'app-revision-agent',
  'app-build-summary',
  'app-data-agent',
  COMPUTE_AGENT_NAME,
  'website-requirements-agent',
  'website-development-agent',
];

// 缺 agentName 的老消息不预判，交给服务端 403 兜底。
export function isRegenerateSupportedAgent(agentName) {
  if (!agentName) return true;
  if (isBuildOrPlanAgent(agentName)) return false;
  if (REGENERATE_BLOCKED_AGENTS.includes(agentName)) return false;
  return !agentName.endsWith('-sub-agent');
}
