// 一条 SSE 请求内的消息段归属。服务端编号只用于关联，预分配编号不代表消息已保存。
import { finishExecutionProgress } from '../progress/model';
import { markBuildProgressAborted } from '../streamEvents';
import { readField, stringValue } from '../valueUtils';
import { applyAgentEvent } from './events/applyAgentEvent';
import { assistantMessage } from './messages';

export function createStreamSegments(ctx, initialId) {
  const sessionId = ctx.getState().sessionId;
  const turnToken = ctx.run.turnToken;
  const byMessageId = new Map();
  const ids = new Set([initialId]);
  let activeId = initialId;
  let pendingRoute = null;
  let handedOff = false;
  let completed = false;

  const update = (id, change) => ctx.set.messages(list => list.map(m => (m.id === id ? change(m) : m)));

  const markHandoff = () => {
    handedOff = true;
    ctx.set.messages(list => list.map(m => (ids.has(m.id) ? { ...m, handoff: true } : m)));
  };

  function apply(event) {
    if (ctx.getState().sessionId !== sessionId || ctx.run.turnToken !== turnToken) return;
    const payload = event.payload || {};
    const messageId = stringValue(payload.messageId);
    const data = payload.data || {};

    // 路由只是接手意向；直到带编号的段事件到达才创建消息，不能覆盖来源段。
    if (event.eventName === 'route-selected' && readField(data, 'handoff') === true) {
      pendingRoute = event;
      return;
    }

    let targetId = activeId;

    if (messageId) {
      targetId = byMessageId.get(messageId);
      if (!targetId) {
        if (!byMessageId.size) targetId = initialId;
        else {
          const next = assistantMessage();
          targetId = next.id;
          update(activeId, m => finishExecutionProgress(m, 'unknown'));
          ctx.set.messages(list => [...list, next]);
          ids.add(targetId);
        }

        byMessageId.set(messageId, targetId);
        activeId = targetId;
        update(targetId, m => ({
          ...m,
          streamMessageId: messageId,
          traceId: payload.traceId || m.traceId,
          agentName: payload.agentName || m.agentName,
        }));
        if (pendingRoute || byMessageId.size > 1) markHandoff();
        if (pendingRoute) {
          applyAgentEvent(ctx, targetId, pendingRoute);
          pendingRoute = null;
        }
      }

      // 迟到的已知段事件仍写回原段，不把后续无编号事件切回旧段。
      if (event.eventName === 'completed') activeId = targetId;
    }

    const roundAgent = ctx.run.roundAgent;
    applyAgentEvent(ctx, targetId, event);
    // 旧段的迟到事件可更新该段，但不能把整轮接手者切回去。
    if (targetId !== activeId) ctx.run.roundAgent = roundAgent;
    if (event.eventName === 'completed') completed = true;
  }

  function finish(status = 'unknown') {
    if (ctx.getState().sessionId !== sessionId || (ctx.run.turnToken && ctx.run.turnToken !== turnToken)) return;
    if (handedOff && !completed && status !== 'cancelled' && !ctx.getState().interceptError) {
      ctx.set.interceptError({ message: _l('连接已中断，请刷新会话核实已有结果'), errorCode: '', retryable: false });
    }

    if (handedOff && ctx.getState().interceptError) {
      ctx.set.interceptError({ ...ctx.getState().interceptError, retryable: false });
    }

    ctx.set.messages(list =>
      list.flatMap(m => {
        if (!ids.has(m.id)) return [m];
        const next = finishExecutionProgress(m, status);
        const closed = completed ? next : markBuildProgressAborted(next);
        // 控制事件/预分配编号可能没有落库；不留下空气泡。
        return handedOff && !closed.parts?.length ? [] : [closed];
      }),
    );
  }

  return {
    apply,
    finish,
    get activeId() {
      return activeId;
    },
    get handedOff() {
      return handedOff;
    },
    get completed() {
      return completed;
    },
  };
}
