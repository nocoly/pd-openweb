import { readField } from '../valueUtils';
import { carveWorkParts } from '../workParts';
import { applyRecord, normalizeRecord, restoreRecordParts } from './records';

const TERMINAL = new Set(['completed', 'error', 'cancelled', 'unknown']);

function normalizeStep(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const step = {};

  ['id', 'groupId', 'action', 'category', 'objectName', 'status', 'startedAt', 'finishedAt', 'label'].forEach(key => {
    step[key] = readField(raw, key);
  });
  if (![step.id, step.groupId, step.action, step.category].every(v => typeof v === 'string' && v)) return null;
  if (!Number.isFinite(step.startedAt)) return null;
  step.label = typeof step.label === 'string' ? step.label : '';
  step.objectName = typeof step.objectName === 'string' ? step.objectName : '';
  step.status = step.status === 'running' || TERMINAL.has(step.status) ? step.status : 'unknown';
  return step;
}

// 更新已归组步骤时递归查找总折叠内部，迟到结果不能追加到新组或改变原顺序。
function mapGroups(parts, transform) {
  return parts.map(part => {
    if (part.kind === 'step-group') return transform(part);
    if (part.kind === 'work') return { ...part, children: mapGroups(part.children || [], transform) };
    return part;
  });
}

export function isExecutionEvent(name) {
  return ['execution-started', 'execution-step', 'execution-phase', 'revision-step', 'revision-phase'].includes(name);
}

// 新服务在首帧声明模式；兼容旧服务晚到的第一条过程事件，清理原始过程碎片。
// 业务正文、交付卡和已生成的步骤组始终保留。
function enterExecutionMode(message) {
  if (message.executionProgressEnabled) return message;
  const clean = parts =>
    parts
      .filter(part => part.kind !== 'reasoning' && part.kind !== 'tool')
      .map(part => (part.kind === 'work' ? { ...part, children: clean(part.children || []) } : part));
  return { ...message, executionProgressEnabled: true, parts: clean(message.parts || []) };
}

export function applyExecutionEvent(message, event) {
  if (!isExecutionEvent(event.eventName)) return message;
  const raw = event.payload?.data;

  const version = readField(raw, 'version');

  if (event.eventName === 'execution-started') {
    if (version === 1) return enterExecutionMode(message);
    if (version !== 2) return message;
    return { ...enterExecutionMode(message), executionProgressVersion: 2, executionAgent: readField(raw, 'agentName') };
  }

  if (event.eventName === 'execution-step' && version === 2) {
    const record = normalizeRecord(readField(raw, 'record'));
    const rootAgent = readField(raw, 'agentName');
    if (!record || typeof rootAgent !== 'string') return message;
    const entered = enterExecutionMode(message);
    const timing = entered.executionTiming || {};
    const previous = timing[record.id];
    const finishedAt = record.status === 'running' ? null : record.finishedAt;
    return {
      ...entered,
      executionProgressVersion: 2,
      executionAgent: rootAgent,
      executionTiming:
        previous?.finishedAt != null && record.status === 'running'
          ? timing
          : { ...timing, [record.id]: { startedAt: record.startedAt, finishedAt } },
      parts: applyRecord(entered.parts || [], record, rootAgent),
    };
  }

  const legacy = event.eventName.startsWith('revision-');
  const isStep = event.eventName.endsWith('-step');
  const step = isStep ? normalizeStep(legacy ? raw : readField(raw, 'step')) : null;
  const groupId = step?.groupId || readField(raw, 'groupId');
  const profile = legacy ? 'app-revision' : readField(raw, 'profile');
  const title = readField(raw, isStep ? 'groupTitle' : 'title');
  const closed = !isStep && (legacy || readField(raw, 'closed') !== false);

  if (typeof groupId !== 'string' || !groupId || (isStep && !step)) return message;
  message = enterExecutionMode(message);
  let found = false;
  const parts = mapGroups(message.parts || [], group => {
    if (group.id !== groupId) return group;
    found = true;
    if (!step) return { ...group, closed: group.closed || closed };
    const existing = group.steps.find(item => item.id === step.id);

    // 终态不可被重放的 start 倒退；相同 id 更新不改变步骤开始时间。
    if (existing && existing.status !== 'running' && step.status === 'running') return group;
    return {
      ...group,
      ts: group.ts ?? step.startedAt,
      steps: existing ? group.steps.map(item => (item.id === step.id ? step : item)) : [...group.steps, step],
    };
  });

  if (!found && (step || !legacy))
    parts.push({
      kind: 'step-group',
      id: groupId,
      profile,
      title: typeof title === 'string' ? title : '',
      ts: step?.startedAt,
      closed,
      steps: step ? [step] : [],
    });
  return { ...message, executionProgressEnabled: true, parts };
}

export function finishExecutionProgress(message, status = 'unknown', now = Date.now()) {
  if (!message.executionProgressEnabled) return message;
  return {
    ...message,
    parts: mapGroups(message.parts || [], group => ({
      ...group,
      closed: true,
      steps: group.steps.map(step => (step.status === 'running' ? { ...step, status, finishedAt: now } : step)),
    })),
  };
}

// 仅在同组中按最终显示文案相邻合并；保留成员身份，以全部成员结束作为流光结束条件。
export function mergeAdjacentSteps(steps, textOf) {
  return steps.reduce((rows, step) => {
    const text = textOf(step);
    const previous = rows[rows.length - 1];

    // 思考行各自计时，不能按动态秒数偶然相等合并。
    if (previous && previous.text === text && step.action !== 'thinking') {
      previous.steps.push(step);
    } else {
      rows.push({ id: step.id, text, category: step.category, steps: [step] });
    }

    return rows;
  }, []);
}

// 版本化历史使用正文偏移恢复位置，复用实时相同的 workEnd 切分逻辑。
export function restoreExecutionParts(text, snapshot, legacy = false) {
  if (readField(snapshot, 'version') === 2) return restoreRecordParts(text, snapshot);
  if (readField(snapshot, 'version') !== 1) return null;
  const groups = readField(snapshot, 'groups');
  const profile = legacy ? 'app-revision' : readField(snapshot, 'profile');

  if (!Array.isArray(groups) || !groups.length) return null;
  let offset = 0;
  let parts = [];

  for (const raw of groups) {
    const next = readField(raw, 'textOffset');
    const rawSteps = readField(raw, 'steps');

    if (!Number.isInteger(next) || next < offset || next > text.length || !Array.isArray(rawSteps)) return null;
    const steps = rawSteps
      .map(normalizeStep)
      .filter(Boolean)
      .map(step => (step.status === 'running' ? { ...step, status: 'unknown' } : step));

    if (next > offset) parts = carveWorkParts([...parts, { kind: 'text', text: text.slice(offset, next) }]);
    if (steps.length)
      parts.push({
        kind: 'step-group',
        id: readField(raw, 'id'),
        profile,
        title: typeof readField(raw, 'title') === 'string' ? readField(raw, 'title') : '',
        ts: steps[0].startedAt,
        closed: true,
        steps,
      });
    offset = next;
  }

  const finishedAt = Math.max(
    0,
    ...groups.flatMap(g => (readField(g, 'steps') || []).map(s => readField(s, 'finishedAt') || 0)),
  );

  return carveWorkParts([...parts, { kind: 'text', text: text.slice(offset) }], finishedAt || undefined);
}
