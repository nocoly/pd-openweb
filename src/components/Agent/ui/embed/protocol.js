// 交互协议的纯逻辑层（不依赖任何 React 组件），供服务层（agentService / runtime）与组件层共用。
// ① 代码块 JSON：把结构化产物以 ```mingo_embed_data_<type>\n<json>\n``` 的代码块落进消息文本；
// ② 与后端约定的自定义事件：由流式事件产出的消息片段（part.kind）；
// ③ 原生 tool call：只预留（source: 'tool'、awaiting 状态），后端暂不转发。
// 所有交互卡片类型登记在同一张类型表（defineBlockType）：服务层的解析 / 静默 / 用户侧判定与渲染层查同一张表。
// 内置类型清单见 ./builtinTypes.js；本文件只放协议逻辑。
import { getBuiltinBlockTypes } from './builtinTypes';

export const EMBED_LANGUAGE_PREFIX = 'mingo_embed_data_';
// 新协议卡片的通用前缀（```mingo_embed_card_<name>）：与旧前缀并存，旧类型（mingo_embed_data_*）保持不变
export const EMBED_CARD_PREFIX = 'mingo_embed_card_';
// 「修改搭建计划」：用户在 AppBuilder 卡片上聚合的多条修改，提交后作为一条用户消息嵌入渲染
export const MODIFY_PLAN_SUFFIX = 'modify_plan';
// 兼容历史记录里的搭建总结触发语（系统指令，非用户输入）。
export const TRIGGER_BUILD_SUMMARY_SUFFIX = 'trigger_build_summary';
// 创建入口直接发起推荐：发送给 Mingo，实时消息及历史记录均隐藏系统触发语。
export const CREATION_RECOMMENDATION_SUFFIX = 'creation_recommendation';
// 「向用户提问」：mingo_ask 提问卡（assistant 侧）与其作答回传（user 侧）成对
export const ASK_SUFFIX = 'ask';
export const ASK_REPLY_SUFFIX = 'ask_reply';
// 通用回传：宿主新登记、且未自带 respond 的交互类型，以此作为用户消息回传结果（现有卡片不使用）
export const BLOCK_REPLY_SUFFIX = 'block_reply';
// 新协议卡片：类型 id 加 card_ 前缀，避免与同名旧类型（ask / ask_reply）冲突；围栏语言名见 builtinTypes 的 language
// 提问卡（新）：支持选项说明、多选 checkbox、纯输入题，头部展示 header
export const CARD_ASK_TYPE = 'card_ask';
export const CARD_ASK_REPLY_TYPE = 'card_ask_reply';
// 确认卡：输出方案后让用户确认执行，放在对话流里（不固定在输入区）
export const CARD_CONFIRM_TYPE = 'card_confirm';
export const CARD_CONFIRM_REPLY_TYPE = 'card_confirm_reply';
// 交付卡片（```mingo_embed_data_delivery）：服务端按执行事实追加在回复末尾，列出本轮新建 / 修改的应用对象与生成的文件
export const DELIVERY_SUFFIX = 'delivery';

// 卡片状态（tool call 预留 awaiting）
export const BLOCK_STATUS = {
  STREAMING: 'streaming',
  READY: 'ready',
  AWAITING: 'awaiting',
  DONE: 'done',
  ERROR: 'error',
};

// —— 类型表 ——
// type：代码块后缀或事件 part.kind；source：code-block | event | tool；placement：inline | docked（固定在输入区）；
// side：assistant | user（用户侧回传）；silent：true 或 (data) => bool，整段不渲染；interactive：可回传；
// stoppable：可「停止」（终止本轮）；cancelable：可「取消」（只收起卡片，不发请求）；
// turnReply：卡片作答回传（用户侧），所在用户消息不单独成轮，与前后回复合并展示为同一条消息；
// respond(controller, block, result)：自带回传通道；validate(data)：结构校验；
// language：围栏语言名，缺省为 EMBED_LANGUAGE_PREFIX + type（新协议卡片显式给 EMBED_CARD_PREFIX + name）。
const BLOCK_TYPES = new Map();
const BUILTIN_TYPES = new Set();

function setBlockType(meta) {
  BLOCK_TYPES.set(meta.type, {
    source: 'code-block',
    placement: 'inline',
    side: 'assistant',
    ...meta,
    language: meta.language || `${EMBED_LANGUAGE_PREFIX}${meta.type}`,
  });
}

// 登记类型（宿主新类型用）：内置类型不可覆盖；返回移除函数
export function defineBlockType(meta) {
  if (!meta || !meta.type) throw new Error('defineBlockType 需要 type');
  if (BUILTIN_TYPES.has(meta.type)) throw new Error(`卡片类型 ${meta.type} 为内置类型，不可覆盖`);
  setBlockType(meta);
  return () => removeBlockType(meta.type);
}

export function getBlockType(type) {
  return BLOCK_TYPES.get(type) || null;
}

export function listBlockTypes() {
  return [...BLOCK_TYPES.values()];
}

// 围栏语言名 → 代码块类型 id（未登记返回 ''）：新旧前缀都按类型表的 language 精确匹配
export function typeOfLanguage(language) {
  const lang = typeof language === 'string' ? language.trim() : '';

  if (!lang) return '';
  const meta = listBlockTypes().find(item => item.source === 'code-block' && item.language === lang);

  return meta ? meta.type : '';
}

// 类型 id → 围栏语言名（未登记的类型按旧前缀拼接，保持原有行为）
function languageOfType(type) {
  const meta = getBlockType(type);

  return meta ? meta.language : `${EMBED_LANGUAGE_PREFIX}${type}`;
}

// 宿主登记的类型可移除；内置类型不可移除
export function removeBlockType(type) {
  if (!BUILTIN_TYPES.has(type)) BLOCK_TYPES.delete(type);
}

// 内置类型：现有全部交互卡片（清单见 ./builtinTypes.js）
getBuiltinBlockTypes().forEach(meta => {
  setBlockType(meta);
  BUILTIN_TYPES.add(meta.type);
});

// ③ tool call 预留：登记为 source: 'tool' 的类型可带 declaration（名称、参数 schema 等），
// 将来随请求声明给后端；当前请求参数不变，此处只提供汇总入口
export function getActionDeclarations() {
  return listBlockTypes()
    .filter(meta => meta.source === 'tool')
    .map(meta => ({ type: meta.type, ...(meta.declaration || {}) }));
}

// 已登记的代码块后缀（兼容既有导出；随类型表变化）
export function getEmbedSuffixes() {
  return listBlockTypes()
    .filter(meta => meta.source === 'code-block')
    .map(meta => meta.type);
}

// 内置代码块后缀（兼容旧常量名）
export const EMBED_SUFFIXES = getEmbedSuffixes();

// 该 embed 段是否为卡片作答回传（提问卡作答、确认卡同意执行）：所在用户消息并入上一轮
export function isTurnReplySegment(suffix) {
  const meta = getBlockType(suffix);

  return !!(meta && meta.turnReply);
}

// 该 embed 段是否应整段静默（不进消息 parts）：系统触发类，或全部跳过的 ask_reply 等
export function isSilentEmbedSegment(suffix, data) {
  const meta = getBlockType(suffix);

  if (!meta || !meta.silent) return false;
  return typeof meta.silent === 'function' ? !!meta.silent(data) : true;
}

const isQuestionType = type => type === ASK_SUFFIX || type === CARD_ASK_TYPE;
const canRepairCardJson = type => isQuestionType(type) || type === CARD_CONFIRM_TYPE;

function parseFenceJson(json, type) {
  try {
    return JSON.parse(json);
  } catch {
    if (!canRepairCardJson(type) || typeof json !== 'string') return null;
  }

  // 完整的 JSON 字符串作为整体跳过，保留字符串里的逗号、括号及转义字符。
  const repaired = json.replace(/"(?:[^"\\]|\\[\s\S])*"|,(?=[ \t\r\n]*[}\]])/g, (token, index) => {
    if (token !== ',') return token;
    let prev = index - 1;

    while (prev >= 0 && /[ \t\r\n]/.test(json[prev])) prev -= 1;
    return prev >= 0 && !'[{:,'.includes(json[prev]) ? '' : token;
  });

  if (repaired === json) return null;
  try {
    return JSON.parse(repaired);
  } catch {
    return null;
  }
}

// 解析 fence：语言名命中已登记类型、JSON 可解析为非空对象 → { suffix, data }（suffix 即类型 id）；否则 null。
export function parseEmbed(language, code) {
  const suffix = typeOfLanguage(language);

  if (!suffix) return null;

  const meta = getBlockType(suffix);

  if (!meta || meta.source !== 'code-block') return null;

  const data = canRepairCardJson(suffix) ? parseFenceJson(code, suffix) : safeParse(code, 'object');

  if (!isValidBlockData(meta, data)) return null;

  return { suffix, data };
}

// 数据有效：非空对象且通过类型自带的结构校验（校验抛错视为不合法）。
// 正文渲染、卡片汇总、用户消息分段、固定卡片抽取都经此判定，口径一致。
function isValidBlockData(meta, data) {
  if (!data || typeof data !== 'object' || !Object.keys(data).length) return false;
  if (!meta.validate) return true;

  try {
    return !!meta.validate(data);
  } catch {
    return false;
  }
}

// 把消息文本里的 ```mingo_embed_data_<suffix>``` / ```mingo_embed_card_<name>``` 抽成独立段，供「用户消息（不走 markdown）」按段渲染：
// 返回 [{ type:'text', text } | { type:'embed', suffix, data }]。未登记 / 解析失败的 fence 保留为普通文本。
export function extractEmbedSegments(text) {
  if (typeof text !== 'string' || !text) return [{ type: 'text', text: text || '' }];

  const fenceRe = /```([^\n`]+)\n([\s\S]*?)```/g;
  const segments = [];
  let lastIndex = 0;
  let match;

  while ((match = fenceRe.exec(text))) {
    const [full, language, code] = match;
    const embed = parseEmbed(language.trim(), code.trim());

    if (!embed) continue; // 非已登记 embed：留作普通文本，不切分

    const pre = text.slice(lastIndex, match.index);

    if (pre.trim()) segments.push({ type: 'text', text: pre });
    segments.push({ type: 'embed', suffix: embed.suffix, data: embed.data });
    lastIndex = match.index + full.length;
  }

  const rest = text.slice(lastIndex);

  if (rest.trim() || !segments.length) segments.push({ type: 'text', text: rest });

  return segments;
}

// 构造嵌入 fence 文本（发送给后端的消息体即此字符串，保持 ```包裹数据 不变）。
export function buildEmbedFence(suffix, data) {
  return `\`\`\`${languageOfType(suffix)}\n${JSON.stringify(data)}\n\`\`\``;
}

// 提问卡 JSON 对象结束后，兼容闭合行上的尾随文本，但保留后续卡片的起始标记。
function findQuestionFenceEnd(text, start) {
  const closing = /^([ \t]*```)(?!`)([^\r\n]*)\r?$/gm;
  closing.lastIndex = start;
  let match;

  while ((match = closing.exec(text))) {
    const [, marker, tail] = match;

    if (!tail.trim()) return { index: match.index, end: closing.lastIndex };
    // 带语言名且后面还有内容的行，可能是另一个代码块的起始行。
    const canBeOpening = /^[A-Za-z0-9_]+$/.test(tail.trim()) && !!text.slice(closing.lastIndex).trim();

    if (!canBeOpening && !typeOfLanguage(tail) && text.slice(start, match.index).trimEnd().endsWith('}')) {
      return { index: match.index, end: match.index + marker.length, hasTail: true };
    }
  }

  return null;
}

// 定位某类型围栏的起始：语言名须精确匹配（ask 不会命中 ask_reply），其后为换行、空白或文本结尾
function findFenceOpen(text, type) {
  if (isQuestionType(type)) {
    // 仅最新一张提问可作答，允许标记紧接正文，跳过其它代码块里的示例。
    const opening = /(?<!`)```([A-Za-z0-9_]+)[ \t]*\r?$/gm;
    const closing = /^[ \t]*```[ \t]*\r?$/gm;
    let latest = null;
    let match;

    while ((match = opening.exec(text))) {
      const cardType = typeOfLanguage(match[1]);

      let end;

      if (isQuestionType(cardType)) {
        latest = { type: cardType, index: match.index };
        end = findQuestionFenceEnd(text, opening.lastIndex)?.end;
      } else {
        closing.lastIndex = opening.lastIndex;
        if (closing.exec(text)) end = closing.lastIndex;
      }

      if (end === undefined) break;
      opening.lastIndex = end;
    }

    return latest?.type === type ? latest.index : -1;
  }

  const marker = '```' + languageOfType(type);
  let from = 0;

  while (from <= text.length) {
    const open = text.indexOf(marker, from);

    if (open === -1) return -1;
    const next = text.charAt(open + marker.length);

    if (!next || /\s/.test(next)) return open;
    from = open + marker.length;
  }

  return -1;
}

// 抽取某类型的固定卡片围栏（容错流式未闭合与模型漏写结尾 ```）。
// 返回 { text: 去掉该围栏后的正文, data: 解析且校验通过的数据 | null, opened: 围栏是否已出现 }；
// 未闭合或 JSON 不完整时隐藏「围栏起始→结尾」的半包，避免裸 JSON 闪现。
function extractFence(text, type) {
  if (typeof text !== 'string' || !text) return { text: text || '', data: null, opened: false };

  const open = findFenceOpen(text, type);

  if (open === -1) return { text, data: null, opened: false };

  // 语言行到首个换行；无换行说明围栏刚起头，隐藏半包
  const after = text.slice(open);
  const nl = after.indexOf('\n');

  if (nl === -1) return { text: text.slice(0, open).trim(), data: null, opened: true };

  // 有闭合 ``` 取其前，无闭合（流式或末尾省略）则取到结尾
  const body = after.slice(nl + 1);
  const questionEnd = isQuestionType(type) ? findQuestionFenceEnd(body, 0) : null;
  const close = isQuestionType(type) ? (questionEnd?.index ?? -1) : body.indexOf('```');
  const json = (close === -1 ? body : body.slice(0, close)).trim();

  // 流式期间会对半包反复尝试解析：必须静默（safeParse 失败会刷日志），且仅在内容看起来闭合（以 } 结尾）时才尝试
  const data = json.endsWith('}') ? parseFenceJson(json, type) : null;

  if (!isValidBlockData(getBlockType(type) || {}, data)) {
    return { text: text.slice(0, open).trim(), data: null, opened: true };
  }

  const prefix = text.slice(0, open);
  const restAfter = close === -1 ? '' : body.slice(questionEnd?.end ?? close + 3);
  const restText = questionEnd?.hasTail ? restAfter.trimStart() : restAfter;
  const separator = questionEnd?.hasTail && !prefix.endsWith('\n') ? '\n' : '';

  return { text: (prefix + separator + restText).trim(), data, opened: true, json };
}

function dockedTypes() {
  return listBlockTypes().filter(meta => meta.source === 'code-block' && meta.placement === 'docked');
}

// 抽取固定在输入区的卡片（placement: docked，如提问卡）：返回首个已出现的 { type, text, data, opened }，没有则 null
export function extractDockedFence(text) {
  for (const meta of dockedTypes()) {
    const result = extractFence(text, meta.type);

    if (result.opened) return { type: meta.type, ...result };
  }

  return null;
}

// 正文是否含交付卡片围栏
export function hasDeliveryBlock(text) {
  return typeof text === 'string' && findFenceOpen(text, DELIVERY_SUFFIX) !== -1;
}

// 正文里交付卡片的数据（{ schemaVersion, resultId, items }）；没有或未闭合时返回 null
export function getDeliveryData(text) {
  return extractFence(typeof text === 'string' ? text : '', DELIVERY_SUFFIX).data;
}

// 正文去掉指定类型的卡片围栏（如交付卡片出现后，同轮旧的 build_app 对象清单不再展示）
export function stripEmbedBlock(text, type) {
  return extractFence(typeof text === 'string' ? text : '', type).text;
}

// 正文去掉交付卡片围栏（服务端追加的对象清单 JSON）：复制、朗读、分享正文不带这段数据
export function stripDeliveryBlocks(text) {
  return extractFence(typeof text === 'string' ? text : '', DELIVERY_SUFFIX).text;
}

// 正文去掉所有固定卡片围栏后的文本（供气泡渲染、复制、朗读、分享页）
export function stripDockedBlocks(text) {
  return dockedTypes().reduce((rest, meta) => extractFence(rest, meta.type).text, typeof text === 'string' ? text : '');
}
