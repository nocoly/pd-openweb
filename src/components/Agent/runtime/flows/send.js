// 普通发送 / 重试的流式流程（由 ChatPanel 迁出）。
import { requestAgentStream } from '../../agentService';
import { isCaptchaCancelled } from '../../anonymous';
import { resolveComputeAgentName } from '../../computeAgentDebug';
import { composeChatContext, getContextProjectId } from '../context';
import { getStreamFailureError } from '../errors';
import { beginTurn, endTurn, isTurnAborted, resetRound } from '../runTurn';
import { createStreamSegments } from '../streamSegments';
import { shouldHideUsage, startUsagePoll } from '../usage';

export async function streamAgentResponse(ctx, assistantId, promptText, attachments, mentions, options = {}) {
  const { anonymous, pinnedAgent, onAnonSessionInvalid, mentionEnabled, isSingleMingoPlan } = ctx.config;
  const { sessionId } = ctx.getState();
  const { run, set } = ctx;
  const { openCaptcha } = ctx.deps;

  const { controller, token } = beginTurn(ctx);
  resetRound(ctx);
  const segments = createStreamSegments(ctx, assistantId);
  run.buildRoundOpened = false;
  run.lastRequest = {
    sessionId,
    assistantId,
    promptText,
    attachments,
    mentions,
    agentName: options.agentName,
    preserveAgentName: options.preserveAgentName,
  };

  // 记录用户原始 message：路径 E 回写 none_of_these 重路由时须原样带上
  if (promptText) run.lastUserMessage = promptText;

  // 匿名态不拼登录态 context（无 projectId / commonApps / @ 应用），只发裸 message + 附件
  const projectId = anonymous ? undefined : getContextProjectId(ctx);
  // 有未完成搭建时（续建态）不重传 plan context：让后端按 __original_inputs__ 续建，避免误判 plan 漂移弹层
  const context = anonymous
    ? undefined
    : await composeChatContext(ctx, mentionEnabled ? mentions : undefined, { omitPlanContext: run.buildResumable });

  try {
    // 若用户点回到非最新版本，本轮基于该旧版本 fork（后端 LOCKED）；在最新版本上则不传，走 AUTO（保留新建无关产出能力）
    const sel = run.selectedVer;
    const baseOnOldVersion =
      !!sel && !!sel.artifactId && !!sel.versionId && !!sel.versionLabel && sel.versionLabel !== run.latestVerLabel;
    const selectedAgent = options.agentName || pinnedAgent || undefined;
    const agentName =
      anonymous || options.preserveAgentName || controller.signal.aborted
        ? selectedAgent
        : resolveComputeAgentName(selectedAgent, context);

    await requestAgentStream(
      {
        sessionId,
        message: promptText,
        // 显式选择/专用入口钉住 Agent；普通输入重新路由，避免会话黏性阻止切换诉求。
        // options.agentName 仅覆盖本请求，卡片答复/搭建不影响下一次自由输入的路由。
        agentName,
        forceReroute: !agentName,
        projectId,
        attachments,
        context,
        artifactId: baseOnOldVersion ? sel.artifactId : undefined,
        basedOnVersionId: baseOnOldVersion ? sel.versionId : undefined,
      },
      {
        onEvent: event => {
          segments.apply(event);
        },
        enableCaptcha: anonymous && isSingleMingoPlan,
        openCaptcha,
      },
      controller.signal,
    );

    // 流正常收尾（未被 abort）：启动本轮用量查询，把信用点写到该 assistant 气泡上。
    // help-agent 不计费、非平台版无计费，均跳过查询（也不会显示费用）。
    if (!anonymous && !controller.signal.aborted && !shouldHideUsage(run.roundAgent)) {
      startUsagePoll(ctx, segments.activeId, run.roundTraceId, projectId);
    }

    // 本轮 assistant 消息的 id 已由 completed 事件顶层 MessageId 直接回填（V6.4），
    // 收尾不再整拉一次消息列表；用户提问那条的 id 服务端本期不回传，改由「分享」按需补捞。
  } catch (error) {
    // 用户主动点"停止"/关闭会话会 abort fetch（浏览器抛英文 BodyStreamBuffer was aborted），属正常终止非错误：
    // 不弹拦截卡，静默收尾即可；仅真实请求失败才走贴底拦截卡（无 errorCode → 可重试态）。
    const aborted = isTurnAborted(controller, error);

    if (!aborted) {
      const failureError = getStreamFailureError(error, anonymous);

      // 匿名会话过期/失效：交给入口页重新签发，拿到新 sessionId 后用户点「重试」即用新会话重发（不自动重发，避免死循环）
      if (failureError.errorCode === 'anon_session_invalid' && onAnonSessionInvalid) {
        const nextSessionId = await onAnonSessionInvalid().catch(() => '');

        if (nextSessionId) set.sessionId(nextSessionId);
      }

      if (!isCaptchaCancelled(error)) {
        set.interceptError(failureError);
      }
    }
  } finally {
    segments.finish(controller.signal.aborted ? 'cancelled' : 'unknown');
    endTurn(ctx, token);
  }
}
