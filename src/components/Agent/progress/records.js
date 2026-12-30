import { readField } from '../valueUtils';
import { carveWorkParts, stripWorkEndMarks } from '../workParts';
import { describeRecord, profileForAgent } from './toolMapping';

const TERMINAL = new Set(['completed', 'error', 'cancelled', 'unknown']);
const text = value => (typeof value === 'string' ? value : '');
const uncollapsedAgents = new Set(['app-plan-builder', 'app-plan-builder-public', 'website-requirements-agent']);

// V2 实时与历史使用同一套服务端执行时间，避免混入浏览器时钟或消息保存时间。
export function executionTimeRange(parts) {
  const steps = parts.flatMap(part =>
    part.kind === 'step-group' && part.standardExecution
      ? part.steps
      : part.kind === 'work'
        ? (part.children || []).flatMap(child =>
            child.kind === 'step-group' && child.standardExecution ? child.steps : [],
          )
        : [],
  );
  if (!steps.length) return null;
  return {
    startedAt: Math.min(...steps.map(step => step.startedAt)),
    finishedAt: steps.every(step => Number.isFinite(step.finishedAt))
      ? Math.max(...steps.map(step => step.finishedAt))
      : undefined,
  };
}

function syncWorkTimes(parts) {
  return parts.map(part => {
    if (part.kind !== 'work') return part;
    const range = executionTimeRange(part.children || []);
    return range ? { ...part, ts: range.startedAt, finishedAt: range.finishedAt } : part;
  });
}

// 场景只决定外层折叠策略，工具词典及原始文本偏移不变。
export function carveExecutionParts(parts, rootAgent, finishedAt) {
  if (!uncollapsedAgents.has(rootAgent)) return syncWorkTimes(carveWorkParts(parts, finishedAt));
  let prefix = '';

  return parts.map(part => {
    if (part.kind !== 'text') return part;
    const text = stripWorkEndMarks(part.text, prefix);

    prefix += part.text || '';
    return { ...part, text };
  });
}

function objectReference(raw) {
  return {
    id: text(readField(raw, 'id')),
    name: text(readField(raw, 'name')),
    type: text(String(readField(raw, 'type') ?? '')),
  };
}

// 新记录保留结构化回答，显示文案在前端生成；旧历史仍读取 Answer。
function normalizeAnswer(answer) {
  const selected = readField(answer, 'selected');
  const custom = text(readField(answer, 'custom'));
  const answerText = Array.isArray(selected)
    ? [...selected.filter(value => typeof value === 'string'), ...(custom.trim() ? [custom] : [])].join('、')
    : text(readField(answer, 'answer'));
  return {
    id: text(readField(answer, 'id')),
    question: text(readField(answer, 'question')),
    answer: answerText,
    skipped: readField(answer, 'skipped') === true,
  };
}

// SSE 与历史共用边界归一化，不依赖后端 JSON 字段大小写或展示 profile。
export function normalizeRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const record = {};
  [
    'id',
    'kind',
    'agentName',
    'toolName',
    'callId',
    'parentId',
    'textOffset',
    'status',
    'startedAt',
    'finishedAt',
  ].forEach(key => {
    record[key] = readField(raw, key);
  });
  if (
    !record.id ||
    typeof record.id !== 'string' ||
    !Number.isInteger(record.textOffset) ||
    record.textOffset < 0 ||
    !Number.isFinite(record.startedAt) ||
    !['tool', 'reasoning', 'user-answer'].includes(record.kind)
  )
    return null;
  if (record.kind === 'tool' && (typeof record.toolName !== 'string' || !record.toolName)) return null;
  record.content = text(readField(raw, 'content'));
  const answers = readField(raw, 'answers');
  record.answers = Array.isArray(answers) ? answers.map(normalizeAnswer) : [];
  record.agentName = text(record.agentName);
  record.status = record.status === 'running' || TERMINAL.has(record.status) ? record.status : 'unknown';
  const metadata = readField(raw, 'metadata');
  const refs = readField(metadata, 'references');
  const items = readField(metadata, 'items');
  record.metadata = {
    name: text(readField(metadata, 'name')),
    skillName: text(readField(metadata, 'skillName')),
    fileName: text(readField(metadata, 'fileName')),
    fileKind: text(readField(metadata, 'fileKind')),
    stage: text(readField(metadata, 'stage')),
    references:
      refs && typeof refs === 'object' && !Array.isArray(refs)
        ? Object.fromEntries(Object.entries(refs).map(([key, value]) => [key, objectReference(value)]))
        : {},
    items: Array.isArray(items) ? items.map(objectReference) : [],
    enabled: readField(metadata, 'enabled'),
  };
  return record;
}

function visitGroups(parts, visit) {
  return parts.map(part => {
    if (part.kind === 'step-group') return visit(part);
    if (part.kind === 'work') return { ...part, children: visitGroups(part.children || [], visit) };
    return part;
  });
}

function stepsFor(record, rootAgent, groupId) {
  return describeRecord(record, rootAgent).map((description, index) => ({
    ...description,
    standardExecution: true,
    content: record.content,
    answers: record.answers,
    id: `${record.id}:${index}`,
    recordId: record.id,
    groupId,
    status: record.status,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt,
  }));
}

// 结果按 recordId 更新原组，包括 workEnd 总折叠中的步骤；不会随新正文移动。
export function applyRecord(parts, record, rootAgent) {
  let updated = false;
  let groupId;
  let settledRecord = false;
  visitGroups(parts, group => {
    if (group.steps.some(step => step.recordId === record.id)) {
      groupId = group.id;
      settledRecord = group.steps.some(step => step.recordId === record.id && step.status !== 'running');
    }

    return group;
  });
  if (settledRecord && record.status === 'running') return parts;
  const next = visitGroups(parts, group => {
    const existing = group.id === groupId;
    const samePosition =
      !groupId && group.standardExecution && group.rootAgent === rootAgent && group.textOffset === record.textOffset;
    if (!existing && !samePosition) return group;
    updated = true;
    const previousContent = existing ? group.steps.find(step => step.recordId === record.id)?.content : '';
    const steps = stepsFor({ ...record, content: record.content || previousContent || '' }, rootAgent, group.id);
    if (!steps.length) return group;
    if (!existing) return { ...group, steps: [...group.steps, ...steps] };
    const first = group.steps.findIndex(step => step.recordId === record.id);
    return {
      ...group,
      steps: [
        ...group.steps.slice(0, first),
        ...steps,
        ...group.steps.slice(first).filter(step => step.recordId !== record.id),
      ],
    };
  });
  if (updated) return syncWorkTimes(next);
  const id = `execution:${record.id}`;
  const steps = stepsFor(record, rootAgent, id);
  return steps.length
    ? [
        ...next,
        {
          kind: 'step-group',
          id,
          profile: profileForAgent(rootAgent),
          rootAgent,
          standardExecution: true,
          textOffset: record.textOffset,
          ts: record.startedAt,
          closed: false,
          steps,
        },
      ]
    : next;
}

// 正文只关闭展示分组，工具生命周期独立，迟到结果仍允许更新。
export function closeRecordGroups(message) {
  if (message.executionProgressVersion !== 2) return message;
  return {
    ...message,
    parts: visitGroups(message.parts || [], group => (group.standardExecution ? { ...group, closed: true } : group)),
  };
}

export function restoreRecordParts(body, snapshot) {
  const raw = readField(snapshot, 'records');
  const rootAgent = text(readField(snapshot, 'agentName'));
  if (!Array.isArray(raw) || !raw.length) return null;
  const records = raw.map(normalizeRecord);
  if (records.some(record => !record || record.textOffset > body.length)) return null;
  let offset = 0;
  let parts = [];
  let finishedAt = 0;

  for (const record of records) {
    if (record.textOffset < offset) return null;
    if (record.textOffset > offset) {
      parts = visitGroups(parts, group => ({ ...group, closed: true }));
      parts = carveExecutionParts([...parts, { kind: 'text', text: body.slice(offset, record.textOffset) }], rootAgent);
    }

    parts = applyRecord(
      parts,
      { ...record, status: record.status === 'running' ? 'unknown' : record.status },
      rootAgent,
    );
    offset = record.textOffset;
    if (Number.isFinite(record.finishedAt)) finishedAt = Math.max(finishedAt, record.finishedAt);
  }

  parts = visitGroups(parts, group => ({ ...group, closed: true }));
  return carveExecutionParts(
    [...parts, { kind: 'text', text: body.slice(offset) }],
    rootAgent,
    finishedAt || undefined,
  );
}

// 原始 reasoning-delta 保持协议不变，实时追加到已建立的思考记录；完成帧和历史提供完整正文。
export function appendReasoningContent(message, event) {
  if (message.executionProgressVersion !== 2 || typeof event.payload?.delta !== 'string') return message;
  const agent = event.payload.agentName || event.payload.AgentName;
  return {
    ...message,
    parts: visitGroups(message.parts || [], group => {
      if (!group.standardExecution || (agent && agent !== group.rootAgent)) return group;
      return {
        ...group,
        steps: group.steps.map(step =>
          step.action === 'thinking' && step.status === 'running'
            ? { ...step, content: (step.content || '') + event.payload.delta }
            : step,
        ),
      };
    }),
  };
}
