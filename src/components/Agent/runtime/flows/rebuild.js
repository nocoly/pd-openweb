// 意图弹层（重建确认）的续传流程（由 ChatPanel 迁出）。
import { requestAgentStream } from '../../agentService';
import { markBuildProgressAborted, resolveRebuildConfirm } from '../../streamEvents';
import { composeCurrentContext, getContextProjectId } from '../context';
import { assistantMessage } from '../messages';
import { beginTurn, endTurn, isTurnAborted } from '../runTurn';
import { createStreamSegments } from '../streamSegments';

// 意图弹层确认（路径 E）：用户在卡片上点选后，钉住 build-app-agent 回写 confirmation。
//  - rebuild：带新 context 按新方案从头建（resume 不消费 context，none_of_these 走重路由）
//  - none_of_these：后端译成 unrelated+high 重路由到其它 agent，必须把用户原始 message 原样带上做路由依据
// 选择 rebuild/resume 后清除「可续建」标记，使后续不再误判为续建态。
export async function sendRebuildConfirmation(ctx, confirmMessageId, action) {
  const { sessionId, submitting } = ctx.getState();
  const { run, set } = ctx;

  if (submitting) return;

  set.messages(current => current.map(m => (m.id === confirmMessageId ? resolveRebuildConfirm(m, action) : m)));
  run.buildResumable = false;
  run.buildRoundOpened = false;

  const assistant = assistantMessage();

  run.startedPaths = new Set();
  set.messages(current => [...current, assistant]);
  const { controller, token } = beginTurn(ctx);
  const segments = createStreamSegments(ctx, assistant.id);

  try {
    await requestAgentStream(
      {
        sessionId,
        agentName: 'build-app-agent',
        // 原始 message 原样回传：none_of_these 后端靠它做重路由，漏带则路由无依据
        message: run.lastUserMessage || _l('继续'),
        projectId: getContextProjectId(ctx),
        // 仅 rebuild 需要新方案数据；resume 走 checkpoint、none_of_these 走重路由，均不带 context
        context: action === 'rebuild' ? composeCurrentContext(ctx) : undefined,
        confirmation: { stepId: '__rebuild__', action },
      },
      { onEvent: event => segments.apply(event) },
      controller.signal,
    );
  } catch (error) {
    const aborted = isTurnAborted(controller, error);

    if (!aborted) {
      set.interceptError({ errorCode: '', message: (error && error.message) || _l('Agent 请求失败') });
    }

    set.messages(current => current.map(m => (m.id === assistant.id ? markBuildProgressAborted(m) : m)));
  } finally {
    segments.finish(controller.signal.aborted ? 'cancelled' : 'unknown');
    endTurn(ctx, token);
  }
}
