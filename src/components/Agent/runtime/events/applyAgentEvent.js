// SSE 事件消化：把一条流式事件落到会话消息、搭建面板事件与运行期变量（由 ChatPanel 迁出）。
// 按事件类别拆成若干处理段，applyAgentEvent 按原顺序依次调用（顺序即原实现的语句顺序）。
import { logSseEvent } from '../../debug';
import { appendEventToParts } from '../../streamEvents';
import { applyExecutionDelivery, applyExecutionFollow, applyRevisionWorkEnd } from '../executionFollow';
import { applyBuildProgressEvent } from './buildProgress';
import { applyExtractEvent } from './extract';
import { applyArtifactFileEvent } from './files';
import { applyRouteEvent } from './route';
import { applyCompletedEvent, applyErrorEvent } from './terminal';

export function applyAgentEvent(ctx, assistantId, event) {
  const { set } = ctx;
  const data = (event.payload && event.payload.data) || {};

  logSseEvent(event);
  applyRouteEvent(ctx, assistantId, event, data);
  applyExtractEvent(ctx, assistantId, event, data);
  applyArtifactFileEvent(ctx, assistantId, event, data);
  applyBuildProgressEvent(ctx, assistantId, event);
  applyExecutionFollow(ctx, event);
  applyErrorEvent(ctx, assistantId, event);
  set.messages(current => current.map(m => (m.id === assistantId ? appendEventToParts(m, event) : m)));
  if (event.eventName === 'text-delta') applyRevisionWorkEnd(ctx, assistantId);
  applyCompletedEvent(ctx, assistantId, event);
  applyExecutionDelivery(ctx, assistantId, event);
}
