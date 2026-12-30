// <workEnd /> 工作阶段切分：后端在「工作阶段」末尾输出 <workEnd />。按需求「把开始到标签的内容
// 识别成工作阶段」，标签之前的全部正文（可能被 reasoning / tool 等事件拆成多个 text part）统一
// 折叠成一个 work part，标签之后为正文（text part）。流式层与历史加载层共用，放在独立模块避免
// 加深 streamEvents ↔ agentService 的循环依赖。

// 完成标记可独占一行或紧跟行尾正文；兼容 end / done、大小写、分隔符、空格及属性。
// 保留行尾约束，避免把「说明里的 <workEnd /> 示例」当作完成协议。
export const WORK_END_REGEX = /[ \t]*<work[-_]?(?:end|done)(?=[\s/>])[^>]*>[ \t]*\r?$/im;
const WORK_END_NAMES = ['workend', 'workdone', 'work_end', 'work_done', 'work-end', 'work-done'];

// 只关心 Markdown 代码边界，不做 HTML/Markdown 渲染。未闭合围栏和跨行代码也保护到文本末尾，
// 防止流式中代码示例尚未闭合时被提前识别为协议标记。
function codeRanges(text) {
  const ranges = [];
  let fence;
  let inline;
  let offset = 0;

  for (const line of text.split('\n')) {
    const block = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);

    if (fence) {
      if (block && block[1][0] === fence.char && block[1].length >= fence.length && !block[2].trim()) {
        ranges.push([fence.start, offset + line.length]);
        fence = undefined;
      }
    } else if (!inline && block && (block[1][0] !== '`' || !block[2].includes('`'))) {
      fence = { char: block[1][0], length: block[1].length, start: offset };
    } else if (!inline && /^(?: {4}|\t)/.test(line)) {
      ranges.push([offset, offset + line.length]);
    } else {
      const ticks = /`+/g;
      let tick;

      while ((tick = ticks.exec(line))) {
        if (!inline && /(?:^|[^\\])(?:\\\\)*\\$/.test(line.slice(0, tick.index))) continue;
        if (!inline) inline = { length: tick[0].length, start: offset + tick.index };
        else if (inline.length === tick[0].length) {
          ranges.push([inline.start, offset + tick.index + tick[0].length]);
          inline = undefined;
        }
      }
    }

    offset += line.length + 1;
  }

  if (fence) ranges.push([fence.start, text.length]);
  if (inline) ranges.push([inline.start, text.length]);
  return ranges;
}

function workEndMatches(text) {
  const protectedRanges = codeRanges(text);

  return Array.from(text.matchAll(new RegExp(WORK_END_REGEX.source, 'gim'))).filter(
    match => !protectedRanges.some(([start, end]) => match.index < end && match.index + match[0].length > start),
  );
}

export function stripWorkEndMarks(text, prefix = '') {
  if (typeof text !== 'string') return text;
  let result = '';
  let offset = 0;

  for (const match of workEndMatches(prefix + text)) {
    if (match.index < prefix.length) continue;
    const index = match.index - prefix.length;

    result += text.slice(offset, index);
    offset = index + match[0].length;
  }

  return result + text.slice(offset);
}

// SSE 可在标签名或属性的任意位置断开；只隐藏末尾尚未闭合的完成标记，不吞掉其他标签。
export function stripIncompleteWorkEndMark(text) {
  if (typeof text !== 'string') return text;
  const match = /<([^<>]*)$/.exec(text);

  if (!match) return text;
  const tail = match[1].toLowerCase();
  const isMarker =
    WORK_END_NAMES.some(name => name.startsWith(tail)) || /^work[-_]?(?:end|done)(?=[\s/])[^>]*$/i.test(tail);

  const lineStart = text.lastIndexOf('\n', match.index) + 1;
  const standalone = /^[ \t]*$/.test(text.slice(lineStart, match.index));
  const inCode = codeRanges(text).some(([start, end]) => match.index >= start && match.index < end);

  return isMarker && standalone && !inCode ? text.slice(0, match.index) : text;
}

// 把「开始 → <workEnd /> 标签」之间的所有部件折叠成一个 work part：reasoning / text 作为有序子部件
// 收进 work.children，由 WorkPhase 嵌套渲染（思考块、正文都缩进收纳在「已工作」里，而非与其同级平铺）。
// 同一回复仅第一个标记触发折叠，后续重复标记只清理，不再把最终答案折进工作过程。
// finishedAt 由调用方在「标签到达时」传入：流式层为 Date.now()，历史无时间则为 undefined。
export function carveWorkParts(parts, finishedAt) {
  const lastIdx = parts.length - 1;
  const last = parts[lastIdx];

  if (!last || last.kind !== 'text') return parts;
  // reasoning/tool 可能分隔 text part，扫描时拼回正文才能保留跨部件的 Markdown 代码边界。
  const prefix = parts
    .slice(0, lastIdx)
    .filter(part => part.kind === 'text')
    .map(part => part.text || '')
    .join('');
  const matches = workEndMatches(prefix + last.text).filter(match => match.index >= prefix.length);
  const matched = matches[0];

  if (!matched) return parts;

  const index = matched.index - prefix.length;
  const before = last.text.slice(0, index).replace(/\r?\n$/, '');
  const after = last.text.slice(index + matched[0].length).replace(/^\r?\n/, '');

  if (parts.some(part => part.kind === 'work' || part.workEndSeen)) {
    let offset = 0;
    let text = '';

    for (const match of matches) {
      const start = match.index - prefix.length;

      text += last.text.slice(offset, start);
      offset = start + match[0].length;
    }

    return [...parts.slice(0, lastIdx), { ...last, text: text + last.text.slice(offset) }];
  }

  const leadingWork = [];
  const children = [];

  for (let i = 0; i <= lastIdx; i++) {
    const p = parts[i];

    // 附件解析状态行：描述的是本轮输入的处理结果，折进「已工作」里反而被藏起来，保持同级
    if (p.kind === 'extract') {
      leadingWork.push(p);
      continue;
    }

    if (p.kind === 'text') {
      const text = i === lastIdx ? before : p.text;

      if (text && text.trim()) children.push({ kind: 'text', text, ts: p.ts });
      continue;
    }

    // reasoning：结束时刻取下一部件的开始时刻（无则用工作阶段结束时刻），折叠后仍显示真实思考时长
    if (p.kind === 'reasoning') {
      const next = parts[i + 1];

      children.push({ ...p, finishedAt: next ? next.ts : finishedAt });
      continue;
    }

    children.push(p);
  }

  const result = [...leadingWork];

  if (children.length) {
    result.push({ kind: 'work', children, ts: children[0].ts, finishedAt });
  }

  // 即使标记前没有内容，也记住已结束，避免后续重复标记折叠最终答案。
  if (after || !children.length) {
    result.push({ kind: 'text', text: stripWorkEndMarks(after), ts: Date.now(), workEndSeen: true });
  }

  return result;
}

// 历史加载用：把一段原始 assistant 文本按 <workEnd /> 切成 work / text parts。
// 历史无逐段时间戳，work part 不带 finishedAt（折叠头只显示「已工作」不带时长）。
export function splitWorkPartsFromText(text, ts) {
  return carveWorkParts([{ kind: 'text', text, ts }], undefined);
}
