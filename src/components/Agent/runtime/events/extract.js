// 附件解析事件（doc / image extract）的字段读取（由 ChatPanel 原样迁出）。
import { removeExtractParts, upsertExtractPart } from '../../streamEvents';
import { readField, stringValue } from '../../valueUtils';

// 附件解析事件 → 状态行归属（doc / image 各一行，见 ExtractStatus）
export const EXTRACT_EVENT_TARGET = {
  'doc-extract-start': 'doc',
  'doc-extract-completed': 'doc',
  'image-extract-start': 'image',
  'image-extract-completed': 'image',
};

// 解析事件里的文件名：Data.files[].name（doc 的 start / completed 都带，image 仅 start 带）
export function readExtractNames(data) {
  const files = readField(data, 'files');

  if (!Array.isArray(files)) return [];
  return files.map(file => stringValue(readField(file, 'name'))).filter(Boolean);
}

// *-extract-completed 的 files[].status：成功值按白名单认（后端只见过 success），
// 未知取值一律不判失败，避免把正常结果误报成「解析失败」。
const EXTRACT_OK_STATUS = ['success', 'succeed', 'succeeded', 'ok', 'completed'];

export function readExtractFailedCount(data) {
  const files = readField(data, 'files');

  if (!Array.isArray(files)) return 0;
  return files.filter(file => {
    const status = stringValue(readField(file, 'status')).toLowerCase();

    return !!status && !EXTRACT_OK_STATUS.includes(status);
  }).length;
}

// 附件解析状态行
export function applyExtractEvent(ctx, assistantId, event, data) {
  const { run, set } = ctx;

  // 附件解析：带 doc/image 附件的请求在 route-selected 之后、text-delta 之前先发
  // *-extract-start（进入解析窗口），成功发 *-extract-completed 再进入 text-delta；失败只有 terminal error。
  // doc 与 image 各占一条 extract part（一条消息可能既带文档又带图），分开记，避免一方完成把另一方误清。
  // start 报文件名（后端 files[].name 带回）、completed 落完成态并留在消息里，用户能看到解析结果而非只闪过「正在解析中」。
  const extractTarget = EXTRACT_EVENT_TARGET[event.eventName];

  if (extractTarget) {
    const running = /-start$/.test(event.eventName);
    const names = readExtractNames(data);
    const patch = running
      ? { status: 'running', names, count: Number(readField(data, 'count')) || names.length || 1 }
      : { status: 'done', failed: readExtractFailedCount(data), finishedAt: Date.now() };

    // completed 的 files 只有文档带得全（图片仅回 count），名单为空时沿用 start 记下的
    if (!running && names.length) patch.names = names;
    if (!running) {
      const doneCount = Number(readField(data, 'count'));

      if (doneCount) patch.count = doneCount;
    }

    run.extractShown = true;
    set.messages(cur => cur.map(m => (m.id === assistantId ? upsertExtractPart(m, extractTarget, patch) : m)));
  } else if (
    run.extractShown &&
    (event.eventName === 'text-delta' ||
      event.eventName === 'reasoning-delta' ||
      event.eventName === 'error' ||
      event.eventName === 'completed')
  ) {
    // 正文/思考开始，或任何 terminal 事件（含失败 error，无 *-completed）：解析只是过程提示，整行撤走不留痕，
    // 也顺带兜住没等到 *-extract-completed 的行（不能一直转圈）。
    // ref 守卫：text-delta 是高频事件，没有解析行时不能每帧都重建 messages 数组触发整列重渲染。
    run.extractShown = false;
    set.messages(cur => cur.map(m => (m.id === assistantId ? removeExtractParts(m) : m)));
  }
}
