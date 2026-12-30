export const COMPUTE_AGENT_NAME = 'website-orchestrator-agent';

export function resolveComputeAgentName(agentName, context) {
  if (agentName && agentName !== COMPUTE_AGENT_NAME) return agentName;
  const { currentPage, mentions } = context || {};
  const hasComputeContext =
    currentPage?.type === 'compute' || (Array.isArray(mentions) && mentions.some(item => item?.type === 'compute'));
  if (agentName !== COMPUTE_AGENT_NAME && !hasComputeContext) return agentName;

  // 控制台可直接赋值。刷新会清掉 window 覆盖，localStorage 只影响当前站点。
  try {
    const temporary = window.mingoComputeAgentName;
    const override =
      (typeof temporary === 'string' && temporary.trim()) ||
      window.localStorage.getItem('mingo.computeAgentName')?.trim();

    return override === 'auto' ? undefined : override || agentName;
  } catch {
    return agentName;
  }
}
