import { readField } from '../valueUtils';
import { splitWorkPartsFromText } from '../workParts';
import { restoreExecutionParts } from './model';

// 摘要只决定入口和耗时；记录数量不是成功数，也不是前端可见行数。
export function normalizeProgressSummary(raw) {
  const count = readField(raw, 'recordCount');
  if (!Number.isInteger(count) || count < 0) return null;
  const duration = readField(raw, 'durationSeconds');
  return {
    recordCount: count,
    startedAt: readField(raw, 'startedAt'),
    finishedAt: readField(raw, 'finishedAt'),
    durationSeconds: Number.isFinite(duration) && duration >= 0 ? duration : null,
  };
}

export function pendingHistoryParts(text, summary) {
  const parts = splitWorkPartsFromText(text);
  const work = parts.find(part => part.kind === 'work');
  if (work) return parts.map(part => (part === work ? { ...part, historyPending: true, summary } : part));
  return [{ kind: 'work', children: [], historyPending: true, summaryOnly: true, summary }, ...parts];
}

// 用原始 UTF-16 正文恢复；只替换过程/正文部件，附件和产物卡保持原对象。
export function hydrateHistoryMessage(message, snapshot) {
  const source = message.historyProgress;
  const restored = snapshot && restoreExecutionParts(source.text, snapshot);
  if (!restored) return null;
  const parts = restored.some(part => part.kind === 'work')
    ? restored.map(part => (part.kind === 'work' ? { ...part, summary: source.summary, defaultOpen: true } : part))
    : [
        {
          kind: 'work',
          children: restored.filter(part => part.kind === 'step-group'),
          summary: source.summary,
          summaryOnly: true,
          defaultOpen: true,
        },
        ...splitWorkPartsFromText(source.text),
      ];
  return {
    ...message,
    parts: [
      ...message.parts.filter(part => part.kind === 'attachment'),
      ...parts,
      ...message.parts.filter(part => !['text', 'work', 'attachment'].includes(part.kind)),
    ],
  };
}

// 缓存与在途请求仅属于当前消息实例；切换/删除/重新生成时 dispose。
export function createProgressReader(load) {
  let request;
  let cached;
  let settled = false;
  let disposed = false;
  const controller = new AbortController();
  return {
    read() {
      if (disposed) return Promise.reject(new DOMException('Aborted', 'AbortError'));
      if (settled) return Promise.resolve(cached);
      if (!request) {
        request = Promise.resolve()
          .then(() => {
            if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
            return load(controller);
          })
          .then(value => {
            if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
            cached = value;
            settled = true;
            return value;
          })
          .finally(() => {
            request = null;
          });
      }

      return request;
    },
    dispose() {
      disposed = true;
      cached = undefined;
      controller.abort();
    },
  };
}
