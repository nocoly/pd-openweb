// 会话实例登记：按挂载位（scopeKey）持有会话控制器。
// - 界面渲染期取用（不计数），挂载后 retain、卸载时 release；引用归零后销毁推迟一拍，这一拍内同一挂载位重新挂载
//   （固定 / 取消固定导致的整体重挂、开发态 StrictMode 二次挂载）沿用同一实例，运行不中断。
// - 支持后台运行的会话（抽屉、帮助中心）面板关闭或卸载都不销毁，转入后台继续运行；重新挂载接上同一实例。
//   只要页面不重新加载，任务就不因界面变化而终止，只有用户停止 / 确认终止才停。
// - 同一时间只有一个运行中会话。面板不可见期间的运行状态与运行结束提示供入口动效与气泡订阅。
// - 后台保留的已结束会话按最近使用淘汰（上限 3）；运行中的不淘汰。账号变化时全部终止并清空。
import { getCurrentAccountId } from './account';
import { createSessionController } from './controller';
import { describeTaskActivity, getTaskStepDescription, updateTaskStepDisplay } from './taskActivity';

const MAX_RETAINED_IDLE = 3;
const entries = new Map();
const activityListeners = new Set();
let ownerAccountId = '';
let useSeq = 0;
// 面板是否可见（由入口告知）；不可见期间结束的运行记为待查看结果，面板重新可见或用户关闭提示后清除
let panelVisible = true;
let activityResult = '';
let activitySnapshot = { running: false, result: '' };
let taskSnapshot = null;

function isBackgroundCapable(entry) {
  return !entry.controller.disposed && entry.controller.canRunInBackground();
}

function resetTaskSteps(entry) {
  clearTimeout(entry.taskStepTimer);
  entry.taskStepTimer = null;
  entry.taskSteps = null;
}

function describeActivity(entry, state) {
  const detail = describeTaskActivity(state);
  clearTimeout(entry.taskStepTimer);
  entry.taskStepTimer = null;
  if (detail.status !== 'working') {
    entry.taskSteps = null;
    return detail;
  }

  const now = Date.now();
  entry.taskSteps = updateTaskStepDisplay(entry.taskSteps, getTaskStepDescription(state), now);
  if (entry.taskSteps.until > now) entry.taskStepTimer = setTimeout(notifyActivity, entry.taskSteps.until - now);
  return { ...detail, description: entry.taskSteps.shown || detail.description };
}

// 后台活动快照：内容不变时保持同一引用（供 useSyncExternalStore 比较）
function notifyActivity() {
  const running = [...entries.values()].some(entry => isBackgroundCapable(entry) && entry.controller.isRunning());

  if (running !== activitySnapshot.running || activityResult !== activitySnapshot.result) {
    activitySnapshot = { running, result: activityResult };
  }

  const candidates = [...entries.entries()]
    .filter(
      ([, entry]) =>
        isBackgroundCapable(entry) &&
        entry.startedAt &&
        !entry.taskDismissed &&
        entry.taskSessionId === entry.controller.getState().sessionId,
    )
    .sort(
      ([, a], [, b]) => Number(b.controller.isRunning()) - Number(a.controller.isRunning()) || b.lastUsed - a.lastUsed,
    );
  let task = null;

  for (const [scopeKey, entry] of candidates) {
    const state = entry.controller.getState();
    const detail = describeActivity(entry, state);
    if (!['working', 'confirm', 'answer'].includes(detail.status) && !entry.endedWhileHidden) continue;
    task = {
      ...detail,
      scopeKey,
      agentName: state.messages[state.messages.length - 1]?.agentName || '',
      sessionId: state.sessionId,
      runId: entry.taskRunId,
      startedAt: entry.startedAt,
      finishedAt: entry.finishedAt,
    };
    break;
  }

  if (JSON.stringify(task) !== JSON.stringify(taskSnapshot)) taskSnapshot = task;
  activityListeners.forEach(listener => listener());
}

// 跟踪会话的运行起止：面板不可见时运行结束，记为待查看（不区分成功失败，统一提示完成，结果在面板里看）
function watchRuns(entry) {
  let wasRunning = entry.controller.isRunning();
  const unwatchRunning = entry.controller.subscribeRunning(() => {
    const running = entry.controller.isRunning();

    if (running && !wasRunning) {
      resetTaskSteps(entry);
      entry.startedAt = Date.now();
      entry.taskSessionId = entry.controller.getState().sessionId;
      entry.taskRunId = (entry.taskRunId || 0) + 1;
      entry.finishedAt = null;
      entry.taskDismissed = false;
      entry.lastUsed = ++useSeq;
    }

    if (!running && wasRunning) {
      resetTaskSteps(entry);
      entry.finishedAt = Date.now();
      if (!panelVisible && isBackgroundCapable(entry) && !entry.taskDismissed) {
        activityResult = 'done';
        entry.endedWhileHidden = true;
      }
    }

    wasRunning = running;
    notifyActivity();
  });
  const unwatchState = entry.controller.subscribe(notifyActivity);

  entry.unwatch = () => {
    unwatchRunning();
    unwatchState();
  };
}

function removeEntry(scopeKey, entry) {
  clearTimeout(entry.disposeTimer);
  resetTaskSteps(entry);
  if (entry.unwatch) entry.unwatch();
  entry.controller.dispose();
  if (entries.get(scopeKey) === entry) entries.delete(scopeKey);
}

// 按最近使用淘汰：只淘汰已转入后台、不在运行中的会话
function evictIdleRetained() {
  const idle = [...entries.entries()]
    .filter(([, e]) => e.refs === 0 && e.controller.keepAlive && !e.controller.isRunning())
    .sort(([, a], [, b]) => a.lastUsed - b.lastUsed);

  idle.slice(0, Math.max(0, idle.length - MAX_RETAINED_IDLE)).forEach(([key, entry]) => removeEntry(key, entry));
}

function scheduleDispose(scopeKey, entry) {
  clearTimeout(entry.disposeTimer);
  entry.disposeTimer = setTimeout(() => {
    if (entry.refs > 0) return;
    // 关闭过面板的会话，或支持后台运行且正在运行的会话（如收起固定面板直接卸载）转入后台：不销毁，继续运行
    if (entry.controller.keepAlive || (entry.controller.canRunInBackground() && entry.controller.isRunning())) {
      entry.controller.keepAlive = true;
      evictIdleRetained();
      notifyActivity();
      return;
    }

    removeEntry(scopeKey, entry);
    notifyActivity();
  }, 0);
}

// 账号变化（切换账号 / 重新登录）：上一账号的会话全部终止并清空
function ensureAccount() {
  const accountId = getCurrentAccountId();

  if (accountId === ownerAccountId) return;
  ownerAccountId = accountId;
  disposeAllControllers();
}

// 取用挂载位上的会话：已有（含后台运行中）直接接上，否则新建。reattached 表示接上的是已有内容的会话
export function getController(scopeKey, runtime, options) {
  ensureAccount();
  const existing = entries.get(scopeKey);

  if (existing && !existing.controller.disposed) {
    const { messages, historyLoading } = existing.controller.getState();

    existing.controller.setConfig(runtime, options);
    return {
      controller: existing.controller,
      reattached: existing.controller.isRunning() || historyLoading || messages.length > 0,
    };
  }

  const entry = {
    controller: createSessionController(runtime, options),
    refs: 0,
    disposeTimer: null,
    lastUsed: (useSeq += 1),
  };

  entries.set(scopeKey, entry);
  watchRuns(entry);
  scheduleDispose(scopeKey, entry);
  return { controller: entry.controller, reattached: false };
}

export function retainController(scopeKey, controller) {
  const entry = entries.get(scopeKey);

  if (!entry || entry.controller !== controller) return;
  entry.refs += 1;
  entry.lastUsed = useSeq += 1;
  clearTimeout(entry.disposeTimer);
  entry.disposeTimer = null;
  // 重新挂载：不再是后台会话，下次离开时按场景是否支持后台运行决定
  controller.keepAlive = false;
}

export function releaseController(scopeKey, controller) {
  const entry = entries.get(scopeKey);

  if (!entry || entry.controller !== controller) return;
  entry.refs = Math.max(0, entry.refs - 1);
  entry.lastUsed = useSeq += 1;
  if (entry.refs === 0) scheduleDispose(scopeKey, entry);
}

// 当前运行中的会话（同一时间只有一个）；except 排除指定会话
export function getRunningController(except) {
  for (const entry of entries.values()) {
    if (entry.controller !== except && !entry.controller.disposed && entry.controller.isRunning()) {
      return entry.controller;
    }
  }

  return null;
}

// 终止运行中的会话（except 除外）：已转入后台的直接终止并清空，挂着界面的只停止运行
export function stopRunningController(except) {
  for (const [key, entry] of entries.entries()) {
    if (entry.controller === except || entry.controller.disposed || !entry.controller.isRunning()) continue;
    if (entry.refs === 0) removeEntry(key, entry);
    else entry.controller.stop();
  }

  notifyActivity();
}

// 卡片详细快照与原入口 running/result 共用同一会话来源，旧调用方保持兼容。
export function getTaskActivity() {
  return taskSnapshot;
}

// 只操作卡片绑定的会话，防止旧卡片回调停止刚启动的另一个任务。
export function dismissTaskActivity(sessionId, { stop = false, runId } = {}) {
  const entry = [...entries.values()].find(item => item.controller.getState().sessionId === sessionId);
  if (!entry || !isBackgroundCapable(entry) || (runId !== undefined && entry.taskRunId !== runId)) return;
  resetTaskSteps(entry);
  entry.taskDismissed = true;
  entry.endedWhileHidden = false;
  activityResult = '';
  if (stop) {
    const controller = entry.controller;

    if (controller.isRunning()) controller.stop();
    else {
      const state = controller.getState();
      const last = state.messages[state.messages.length - 1];
      const block = controller
        .getBlocks()
        .find(item => item.anchor.messageId === (last?.messageId || last?.id) && controller.stopBlock(item.id));
      if (!block && last) controller.set.stoppedAskKey(last.messageId || last.id);
    }
  }

  notifyActivity();
}

// 后台活动（供入口动效与气泡）：{ running: 有支持后台运行的会话在运行, result: '' | 'done' }
export function getActivity() {
  return activitySnapshot;
}

export function subscribeActivity(listener) {
  activityListeners.add(listener);
  return () => activityListeners.delete(listener);
}

// 入口告知面板是否可见：重新可见即视为已查看，清除待查看结果；
// 正在运行或收起期间结束过的会话滚到底部，展开即看到最新进展 / 结果卡片
export function setPanelVisible(visible) {
  const reopened = !panelVisible && !!visible;

  panelVisible = !!visible;
  if (panelVisible) activityResult = '';
  if (reopened) {
    entries.forEach(entry => {
      if (!isBackgroundCapable(entry) || !(entry.endedWhileHidden || entry.controller.isRunning())) return;
      entry.endedWhileHidden = false;
      entry.controller.set.historyScrollSignal(signal => signal + 1);
    });
  }

  notifyActivity();
}

// 用户关闭结果提示
export function dismissActivityResult() {
  activityResult = '';
  notifyActivity();
}

// 测试与账号切换用：立即终止并释放全部会话
export function disposeAllControllers() {
  [...entries.entries()].forEach(([key, entry]) => removeEntry(key, entry));
  entries.clear();
  activityResult = '';
  notifyActivity();
}
