// 路由与本轮标识事件。
import { readField, stringValue } from '../../valueUtils';
import { revealAppBuilder } from '../panel';

// 路由与本轮标识：应答 agent、build 轮开场、traceId
export function applyRouteEvent(ctx, assistantId, event, data) {
  const { disableAppBuilder } = ctx.config;
  const { sessionId } = ctx.getState();
  const { run, set, bus } = ctx;

  // 记录本轮应答 agent，供 mingo_ask 作答时续上同一 agent、不重路由。
  // 只接受路由/段开始声明的根 Agent，工具记录中的子 Agent 不改变消息归属。
  const ownsSegment = ['route-selected', 'execution-started'].includes(event.eventName);
  const respAgent = ownsSegment
    ? stringValue(event.payload?.agentName) || event.agentName || stringValue(readField(data, 'agentName'))
    : '';

  if (respAgent) {
    run.roundAgent = respAgent;
    set.messages(cur =>
      cur.map(m => (m.id === assistantId && m.agentName !== respAgent ? { ...m, agentName: respAgent } : m)),
    );
  }

  // build 轮开场即显面板：续建（resume）两条既有触发路径都不成立——没有 plan 文件流（不经
  // artifact-file-writing），应用也早在首轮建好、checkpoint 续跑不重放 create-app 事件，
  // 即便重放 appId 也与上轮相同（isNewApp 恒 false）。故改用「本轮路由到 build-app-agent」作判据，
  // 它在 route-selected 即落值、早于任何 step，首建与续建同样覆盖得到。
  if (respAgent === 'build-app-agent' && !run.buildRoundOpened) {
    run.buildRoundOpened = true;
    if (!disableAppBuilder) revealAppBuilder(ctx);
    // 续建轮广播已知 appId，驱动 AppBuilder 打开 iframe 预览跟随进度：同页中断时它一直在 appMetaRef 里，
    // 刷新后则由 loadSession 从 build 快照补回。首建此刻还没 appId（本轮才会建），不广播空值，
    // 仍由下面 extractAppCreatedIds 那条路在 create-app 事件到达时广播，时序不变。
    if (run.appMeta.appId) {
      bus.emit('app:meta', { appId: run.appMeta.appId, sessionId });
    }

    // AppBuilder 里 buildPhase 只在 hasAppId 时才生效（mainStatus），首建这会儿还没 appId，置了也不影响
    bus.emit('build:phase', 'building');
  }

  // 记下本轮 traceId：stream 收尾后据此轮询本轮用量（信用点）。流式事件每条都带，取第一次出现即可。
  const traceId = stringValue(event.payload && event.payload.traceId);

  if (traceId && run.roundTraceId !== traceId) {
    run.roundTraceId = traceId;
    set.messages(cur => cur.map(m => (m.id === assistantId && m.traceId !== traceId ? { ...m, traceId } : m)));
  }
}
