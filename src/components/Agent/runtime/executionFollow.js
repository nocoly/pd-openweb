// 只消费实时执行事实；历史回放不会导航、刷新或点亮执行动效。
import { normalizeRecord } from '../progress/records';
import { isAppWriteTool } from '../progress/toolMapping';
import { DELIVERY_SUFFIX, extractEmbedSegments } from '../ui/embed/protocol';
import { readField } from '../valueUtils';

const runs = new Map();
const revisionGlow = new WeakMap();
const glowingRuns = new Map();
const listeners = new Set();
const objectListeners = new Set();
const ROOTS = new Set(['app-revision-agent', 'build-app-agent']);

let glow = { active: false, activeScopes: [], completion: 0, completing: false, completionScope: undefined };

export const getExecutionGlow = () => glow;
export const getExecutionActive = () => glow.active;
export function subscribeExecution(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function subscribeExecutionObjects(listener) {
  objectListeners.add(listener);
  return () => objectListeners.delete(listener);
}

function publishGlow(completed = false, scope) {
  const active = glowingRuns.size > 0;
  const completing = completed && !active;

  glow = {
    active,
    activeScopes: [...glowingRuns.values()],
    completing,
    completion: glow.completion + Number(completing),
    completionScope: completing ? scope : undefined,
  };
  listeners.forEach(listener => listener());
}

const emit = (phase, target) => objectListeners.forEach(listener => listener({ phase, target }));

function startRevisionGlow(run, scope) {
  if (revisionGlow.has(run)) return;
  revisionGlow.set(run, 'active');
  glowingRuns.set(run, scope);
  publishGlow();
}

function endRevisionGlow(run, completed) {
  revisionGlow.set(run, 'ended');
  const scope = glowingRuns.get(run);
  if (glowingRuns.delete(run)) publishGlow(completed, scope);
}

export function applyRevisionWorkEnd(ctx, assistantId) {
  const { run, config } = ctx;
  if (!config.backgroundRunOnClose || !run.abort) return;
  if (run.roundAgent !== 'app-revision-agent' && !revisionGlow.has(run)) return;
  if (revisionGlow.get(run) === 'ended') return;
  const message = ctx.getState().messages.find(item => item.id === assistantId);

  if (message?.parts?.some(part => part.kind === 'work' || part.workEndSeen)) endRevisionGlow(run, true);
}

// 工作表、视图及页面均可在应用左侧直接选中。缺少明确身份时只显示动效，不猜测目标。
function targetOf(record) {
  const refs = record.metadata.references;
  const page = refs.page || refs.targetPage;
  if (page?.id) return { type: 'custom_page', id: page.id, appId: refs.app?.id || '' };
  if (refs.worksheet?.id) {
    return refs.view?.id
      ? { type: 'view', id: refs.view.id, worksheetId: refs.worksheet.id, appId: refs.app?.id || '' }
      : { type: 'worksheet', id: refs.worksheet.id, appId: refs.app?.id || '' };
  }

  return null;
}

function addTarget(call, target, select = true) {
  if (!target) return;
  const key = `${target.type}:${target.id}`;
  if (call.targets.has(key)) return;
  call.targets.set(key, target);
  if (select) emit('start', target);
}

function complete(call) {
  if (!call.running) return;
  call.running = false;
  const refreshed = new Map();
  call.targets.forEach(target => {
    const key = target.worksheetId || target.id;
    // 同一表优先保留具体视图，不能让先出现的工作表目标吞掉新视图。
    if (!refreshed.has(key) || target.type === 'view') refreshed.set(key, target);
  });
  refreshed.forEach(target => emit('finish', target));
}

export function finishExecutionFollow(run) {
  revisionGlow.delete(run);
  if (glowingRuns.delete(run)) publishGlow();
  const calls = runs.get(run);
  if (!calls) return;
  calls.forEach(complete);
  runs.delete(run);
}

export function applyExecutionFollow(ctx, event) {
  // 仅应用内的宿主会话；落地页已有 AppBuilder iframe 的独立跟随链路。
  if (!ctx.config.backgroundRunOnClose || !ctx.run.abort) return;
  const data = event.payload?.data;
  const root = readField(data, 'agentName') || ctx.run.roundAgent;
  const revising = (ctx.run.roundAgent || root) === 'app-revision-agent';

  if (revising) {
    if (event.eventName === 'completed' || event.eventName === 'error') {
      const status = readField(data, 'status');
      const paused = typeof status === 'string' && /^(awaiting_|interrupted$|cancelled$|failed$|error$)/.test(status);
      endRevisionGlow(ctx.run, event.eventName === 'completed' && !paused && readField(data, 'resumable') !== true);
    }

    const tool = readField(data, 'name') || readField(data, 'toolName') || readField(data, 'toolCallName');

    if (
      event.eventName === 'subagent-tool-call' ||
      (event.eventName === 'tool-call' &&
        typeof tool === 'string' &&
        (tool.startsWith('revise_') || isAppWriteTool(tool)))
    ) {
      startRevisionGlow(ctx.run, ctx.config.drawerSessionScope);
    }
  }

  if (!ROOTS.has(root)) return;
  let calls = runs.get(ctx.run);

  if (!calls) {
    calls = new Map();
    runs.set(ctx.run, calls);
  }

  if (event.eventName === 'execution-step' && readField(data, 'version') === 2) {
    const record = normalizeRecord(readField(data, 'record'));
    if (!record || record.kind !== 'tool') return;
    const parent = calls.get(record.parentId);
    const dispatch = record.toolName.startsWith('revise_');
    const child = record.agentName && record.agentName !== root;

    if (revising && record.status === 'running' && (dispatch || child || isAppWriteTool(record.toolName))) {
      startRevisionGlow(ctx.run, ctx.config.drawerSessionScope);
    }

    if (!dispatch && !parent && !child) return;
    let call = calls.get(record.id);

    if (!call) {
      call = { running: record.status === 'running', targets: new Map(), parent: record.parentId };
      calls.set(record.id, call);
    }

    // 父子调用共享目标，子工具完成不能提前结束父 Agent 的动效。
    let owner = parent || call;
    const visited = new Set();

    while (owner.parent && calls.has(owner.parent) && !visited.has(owner.parent)) {
      visited.add(owner.parent);
      owner = calls.get(owner.parent);
    }

    if (parent && !owner.running) {
      call.running = false;
      call.settled = true;
    }

    if (owner.running) addTarget(owner, targetOf(record));
    if (record.status !== 'running') {
      // 首帧就是终态时仍刷新明确目标；迟到 / 重放的 start 不会重新启动已结束的调用。
      if (!parent && !call.running && !call.settled) {
        call.running = true;
        addTarget(call, targetOf(record), false);
      }

      complete(call);
      call.settled = true;
      calls.forEach(childCall => {
        let ancestor = childCall.parent;
        const seen = new Set();

        while (ancestor && calls.has(ancestor) && !seen.has(ancestor)) {
          if (ancestor === record.id) {
            complete(childCall);
            childCall.settled = true;
            break;
          }

          seen.add(ancestor);
          ancestor = calls.get(ancestor).parent;
        }
      });
    }

    return;
  }

  // 搭建工作流的子 Agent 由步骤生命周期覆盖（包括并行分支与循环迭代）。
  if (root === 'build-app-agent' && /^workflow-(step|loop-iteration)-(start|completed)$/.test(event.eventName)) {
    const stepId = readField(data, 'stepId');
    if (typeof stepId !== 'string' || !stepId) return;
    const key = `${stepId}:${readField(data, 'index') ?? ''}`;
    let call = calls.get(key);

    if (!call) {
      call = { running: true, targets: new Map() };
      calls.set(key, call);
    }

    const id = readField(data, 'worksheetId');
    if (typeof id === 'string' && id) addTarget(call, { type: 'worksheet', id, appId: ctx.run.appMeta.appId });
    if (event.eventName.endsWith('-completed')) complete(call);
  }
}

// 新建对象的 ID 不一定在工具入参中；最终交付清单是本轮实际写入结果。
export function applyExecutionDelivery(ctx, assistantId, event) {
  if (event.eventName !== 'completed' || !ctx.config.backgroundRunOnClose || !ctx.run.abort) return;
  const message = ctx.getState().messages.find(item => item.id === assistantId);
  if (!message || !ROOTS.has(message.agentName || ctx.run.roundAgent)) return;
  const text = (message.parts || [])
    .filter(part => part.kind === 'text')
    .map(part => part.text || '')
    .join('\n');
  const items = extractEmbedSegments(text)
    .filter(part => part.type === 'embed' && part.suffix === DELIVERY_SUFFIX)
    .flatMap(part => part.data.items)
    .filter(
      item =>
        item &&
        typeof item.id === 'string' &&
        item.id &&
        (item.action === 'delete'
          ? item.status === 'succeeded' && ['worksheet', 'custom_page', 'chatbot', 'app_section'].includes(item.type)
          : item.canOpen === true &&
            ['succeeded', 'partial'].includes(item.status) &&
            ['worksheet', 'view', 'custom_page', 'chatbot', 'role'].includes(item.type)) &&
        (item.type !== 'view' || (typeof item.worksheetId === 'string' && item.worksheetId)),
    );
  if (!items.length) return;
  let calls = runs.get(ctx.run);

  if (!calls) {
    calls = new Map();
    runs.set(ctx.run, calls);
  }

  const key = `delivery:${assistantId}`;
  if (calls.has(key)) return;
  const delivery = { running: true, targets: new Map() };
  calls.set(key, delivery);
  // 顺序保持服务端交付顺序；导航侧只跟随本批最后一个明确目标。
  items.forEach(item => addTarget(delivery, item, false));
  complete(delivery);
}
