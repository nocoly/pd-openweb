// plan 漂移确认的续传流程（由 ChatPanel 迁出）。
import { requestAgentStream } from '../../agentService';
import { markBuildProgressAborted, resolvePlanDrift } from '../../streamEvents';
import { composeCurrentContext, getContextProjectId } from '../context';
import { getStreamFailureError } from '../errors';
import { assistantMessage } from '../messages';
import { beginTurn, endTurn, isTurnAborted } from '../runTurn';
import { createStreamSegments } from '../streamSegments';

// plan 漂移确认：用户在 drift 卡片上二选一后，钉住 build-app-agent 回传 confirmation 续传。
// 必须带当前 plan context：rebuild 要按新方案从头建（plan 数据全在 context 里），
// resume_with_old_plan 也无害（已完成步骤走 checkpoint 投回、不消费 context）。
// 带一句 message 仅为通过后端 legality 校验（决策由 confirmation 驱动，与 message 内容无关）。
export async function sendPlanDriftConfirmation(ctx, driftMessageId, action) {
  const { anonymous } = ctx.config;
  const { sessionId, submitting } = ctx.getState();
  const { run, set } = ctx;

  if (submitting) return;

  // 先把卡片标记为已决策，禁用按钮、展示选择
  set.messages(current => current.map(m => (m.id === driftMessageId ? resolvePlanDrift(m, action) : m)));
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
        message: _l('继续'),
        projectId: getContextProjectId(ctx),
        context: composeCurrentContext(ctx),
        confirmation: { stepId: '__plan_drift__', action },
      },
      { onEvent: event => segments.apply(event) },
      controller.signal,
    );
  } catch (error) {
    // 用户主动点"停止"/关闭会话会 abort fetch（浏览器抛英文 BodyStreamBuffer was aborted），属正常终止非错误：
    // 不弹拦截卡，静默收尾即可；仅真实请求失败才走贴底拦截卡（无 errorCode → 可重试态）。
    const aborted = isTurnAborted(controller, error);

    if (!aborted) {
      set.interceptError(getStreamFailureError(error, anonymous));
    }

    // 异常或中止：流非正常收尾，停掉进度卡里所有 loading
    set.messages(current => current.map(m => (m.id === assistant.id ? markBuildProgressAborted(m) : m)));
  } finally {
    segments.finish(controller.signal.aborted ? 'cancelled' : 'unknown');
    endTurn(ctx, token);
  }
}
