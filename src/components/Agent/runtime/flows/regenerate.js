// 重新生成的流式流程（由 ChatPanel 迁出）。
import { emitter } from 'src/utils/platform/browser/dom';
import { AGENT_HEADER_EVENT, requestAgentStream, saveHelpAgentSessionId } from '../../agentService';
import { markBuildProgressAborted } from '../../streamEvents';
import { isRegenerateSupportedAgent } from '../../surface/messageRules';
import { readField, stringValue } from '../../valueUtils';
import { getContextProjectId } from '../context';
import { beginTurn, endTurn, isTurnAborted, resetRound } from '../runTurn';
import { syncMessageIds } from '../sessionLoader';
import { createStreamSegments } from '../streamSegments';
import { shouldHideUsage, startUsagePoll } from '../usage';

// 重新生成的流式请求：SSE 事件流与正常对话一致，复用 applyAgentEvent；请求体只带
// sessionId + regenerateFromMessageId + projectId（与 message/attachments 互斥），
// 不传 forceReroute——已有会话默认复用最近使用的 agent 应答，不重新路由。
// snapshotTail 为点击前的旧消息段（被点那条及其之后）：失败/取消时服务端不会删旧消息，
// 本地整段放回即回到点击前的样子。
export async function streamRegenerate(ctx, assistantId, regenerateFromMessageId, snapshotTail) {
  const { anonymous, helpMode, rememberHelpSession } = ctx.config;
  const { sessionId } = ctx.getState();
  const { run, set } = ctx;

  const { controller, token } = beginTurn(ctx);
  resetRound(ctx);
  const segments = createStreamSegments(ctx, assistantId);

  const projectId = getContextProjectId(ctx);

  // 还原：用被清空的那条（id 不变）定位，替换回点击前的整段旧消息（含其后被移除的消息）
  const restoreSnapshot = () => {
    if (segments.handedOff) return;
    set.messages(current => {
      const i = current.findIndex(m => m.id === assistantId);

      if (i < 0) return current;
      return [...current.slice(0, i), ...snapshotTail];
    });
  };

  // message_not_found 时按文档「提示并刷新列表」：置位后在 finally 复位 abortRef 之后再重拉，
  // 避免 loadSession 把仍在收尾中的本轮流当作在途流去 abort + 调取消接口
  let reloadAfterError = false;

  try {
    await requestAgentStream(
      { sessionId, regenerateFromMessageId, projectId },
      { onEvent: event => segments.apply(event) },
      controller.signal,
    );

    // 重新生成是一次真实的模型调用，照常在收尾后查询本轮用量写到气泡上（help-agent 等不计费场景跳过）
    if (!controller.signal.aborted && !shouldHideUsage(run.roundAgent)) {
      startUsagePoll(ctx, segments.activeId, run.roundTraceId, projectId);
    }

    // 正常收尾：服务端已把旧消息物理删除、新答案落库。新 messageId 已由 completed 顶层
    // MessageId 直接回填为锚点（V6.4），再次重新生成 / 分享立即可用；重新生成不产生新的
    // user 消息，仅在极端场景（completed 未带 MessageId）才补捞一次消息列表兜底
    if (!controller.signal.aborted && !run.roundMessageId) {
      syncMessageIds(ctx, sessionId);
    }
  } catch (error) {
    const aborted = isTurnAborted(controller, error);

    if (aborted) {
      // 生成中取消（点停止/关会话）：服务端旧消息一条不删、新答案也不落库，
      // 本地放回点击前的旧答案即与服务端一致，可直接再点一次（极少数已落库的情况重进会话自然对齐）
      restoreSnapshot();
    } else {
      const body = (error && error.data) || {};
      const errorCode = stringValue(readField(body, 'errorCode')) || '';

      if (errorCode === 'session_not_found') {
        // 会话已在其它端被删除（V6.3.1 起 404）：与 loadSession 的 404 处理同一套语义
        if (helpMode) {
          if (rememberHelpSession && !anonymous) saveHelpAgentSessionId('');
          alert(_l('会话已删除'), 2);
          emitter.emit(AGENT_HEADER_EVENT.BACK_TO_WELCOME);
        } else {
          const accountId =
            (window.md && window.md.global && window.md.global.Account && window.md.global.Account.accountId) || '';

          if (accountId) safeLocalStorageSetItem(`md_agent_last_session_${accountId}`, '');
          ctx.actions.handleNewConversation();
          set.sessionDeleted(true);
        }
      } else if (errorCode === 'message_not_found') {
        // messageId 不存在 / 不属于该会话 / 已被删（服务端刻意不区分原因）：提示后重拉会话消息对齐服务端
        alert(_l('消息不存在'), 2);
        reloadAfterError = true;
      } else if (errorCode === 'regenerate_not_supported') {
        // 正常不可达（按钮已按 agent 名单隐藏），服务端名单可能扩充：提示并还原旧答案兜底
        alert(_l('该类对话暂不支持重新生成'), 3);
        restoreSnapshot();
      } else {
        // 其余（余额不足 / 限流等）沿用既有贴底拦截卡；旧答案未被删除，先还原再提示
        restoreSnapshot();
        set.interceptError({
          errorCode,
          message: stringValue(readField(body, 'errorMessage')) || (error && error.message) || _l('Agent 请求失败'),
        });
      }
    }

    // 异常或中止：流非正常收尾，停掉进度卡里所有 loading
    set.messages(current => current.map(m => (m.id === assistantId ? markBuildProgressAborted(m) : m)));
  } finally {
    if (segments.handedOff || segments.completed) segments.finish(controller.signal.aborted ? 'cancelled' : 'unknown');
    endTurn(ctx, token);
  }

  if (reloadAfterError) {
    ctx.actions.loadSession(sessionId);
  }
}

// 「重新生成」（V6.3 服务端重跑）：只传被点那条 assistant 回复的后端 messageId，提问原文与附件由
// 服务端从库里自取，前端不重传。服务端先生成新答案、确认落库后才物理删除「该条及其之后」的消息
// （不管相不相关，均不可恢复）；本地同步移除其后消息、该条清空后原位流入新答案，
// 旧 messageId 已失效一并清掉，由本轮 completed 事件回传的 MessageId 回填新 id（V6.4）。
// 对中间某条重生成会连带删掉后续对话，故先弹确认（对齐删除会话的危险操作形态）；最后一条无后续，直接执行。
// 重新生成执行体（确认后 / 最后一条无需确认）：确认弹层期间状态可能变化，执行前再校验一次
export function regenerate(ctx, assistantId) {
  const { run, set } = ctx;

  // 确认弹层期间状态可能变化，执行前按最新消息重新校验。
  if (run.abort) return;
  const cur = ctx.getState().messages;
  const i = cur.findIndex(m => m.id === assistantId);
  const target = cur[i];

  if (!target?.messageId || target.handoff || !isRegenerateSupportedAgent(target.agentName)) return;

  // 点击前的旧消息段（该条及其之后）：失败/取消时服务端不会删旧消息，本地原样放回
  const snapshotTail = cur.slice(i);

  run.startedPaths = new Set();
  set.interceptError(null); // 新一轮开始：清掉上一轮的拦截卡
  // 被点那条及其之后的消息都会被服务端替换/删除：本地同步移除其后消息，
  // 该条原位清空接收新答案，同时清掉旧 messageId 与上一轮信用点
  set.messages(current => {
    const j = current.findIndex(m => m.id === assistantId);

    if (j < 0) return current;
    return [
      ...current.slice(0, j),
      {
        ...current[j],
        parts: [],
        messageId: undefined,
        streamMessageId: undefined,
        credits: null,
        creditsPending: false,
        time: Date.now(),
      },
    ];
  });
  // 原位替换回复时重置旧内容的折叠占位，定位到新的回答起点。
  set.historyScrollSignal(s => s + 1);
  streamRegenerate(ctx, assistantId, target.messageId, snapshotTail);
}
