// 一轮流式运行的公共骨架：进入生成态、登记中断控制器与本轮令牌、中止判定、收尾复位、停止。
// 五条流程（flows/）只写各自的请求参数与成功 / 失败分支，骨架统一在这里。
import { abortAgentStreamAfterCancel, cancelAgentRun } from '../agentService';
import { removeExtractParts } from '../streamEvents';
import { finishExecutionFollow } from './executionFollow';

// 进入生成态：一并退出消息多选（分享）态——新一轮回复会不断插入消息，
// 且底部要让位给输入区/停止生成，此时保留勾选与分享操作条已无意义
export function enterSubmitting(ctx) {
  const { set } = ctx;

  set.submitting(true);
  set.selectedMessageIds([]);
}

// 新一轮开始：清掉上一轮残留的 traceId / agent / messageId，避免本轮无值时误用上轮的
export function resetRound(ctx) {
  const { run } = ctx;

  run.roundTraceId = '';
  run.roundAgent = '';
  run.roundMessageId = '';
}

// 开始一轮：进入生成态，登记本轮中断控制器与令牌。
// 令牌用于收尾判定：只有仍持有令牌的一轮才复位运行态（见 endTurn）。
export function beginTurn(ctx) {
  const { run } = ctx;
  const controller = new AbortController();
  const token = {};

  finishExecutionFollow(run);
  enterSubmitting(ctx);
  run.abort = controller;
  run.turnToken = token;
  return { controller, token };
}

// 结束一轮：仍持有令牌才复位生成态与中断控制器。
// 停止 / 新建 / 切换会话时令牌已被清掉；其后立即发起的新一轮换上新令牌，旧流迟到的收尾不会把它冲掉。
export function endTurn(ctx, token) {
  const { run, set } = ctx;

  if (run.turnToken !== token) return;
  finishExecutionFollow(run);
  run.turnToken = null;
  set.submitting(false);
  run.abort = null;
}

// 用户主动点「停止」/ 关闭会话会 abort fetch（浏览器抛英文 BodyStreamBuffer was aborted），属正常终止非错误
export function isTurnAborted(controller, error) {
  return controller.signal.aborted || (error && error.name === 'AbortError');
}

// 中断在途运行：中断本地流并调取消接口终止服务端 run，立即退出运行态（新建 / 切换会话、卸载时用）
export function abortTurn(run, sessionId) {
  finishExecutionFollow(run);
  if (run.abort) {
    run.abort.abort();
    cancelAgentRun(sessionId);
  }

  run.abort = null;
  run.turnToken = null;
}

// 「停止」：先请求服务端取消，立即退出运行态，延迟断开 SSE。
export function stop(ctx) {
  const { sessionId } = ctx.getState();
  const { run, set } = ctx;
  const controller = run.abort;

  finishExecutionFollow(run);
  run.abort = null;
  run.turnToken = null;
  cancelAgentRun(sessionId);
  if (controller) abortAgentStreamAfterCancel(controller);
  // 搭建途中暂停：标记续建态，下次「继续」不重传方案、不误弹 plan 漂移。
  // 判据取「本轮是 build 轮」或「已建出应用」：只看 appId 会漏掉建应用之前就中断的窗口，
  // 而无条件置位又会误伤非 build 轮（如问答被中断后，下一条消息会连带丢掉 plan context）。
  // roundAgent 在 route-selected 事件即落值，早于任何 step，故能覆盖那段早期窗口。
  if (run.roundAgent === 'build-app-agent' || run.appMeta.appId) {
    run.buildResumable = true;
  }

  set.submitting(false);
  // 停止时解析行不能停在「正在解析中…」的转圈态
  run.extractShown = false;
  set.messages(current => current.map(removeExtractParts));
}
