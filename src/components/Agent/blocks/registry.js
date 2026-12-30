// 交互卡片登记表：在协议类型表（ui/embed/protocol.js）之上挂渲染组件与骨架，并负责从消息里抽取卡片（block）。
// 类型的协议元信息只在类型表里定义一处；这里不重复定义，避免两处不一致。
import {
  ASK_SUFFIX,
  BLOCK_STATUS,
  CARD_ASK_TYPE,
  CARD_CONFIRM_TYPE,
  defineBlockType,
  extractDockedFence,
  getBlockType,
  parseEmbed,
  typeOfLanguage,
} from '../ui/embed/protocol';

const components = new Map();

// 内置卡片登记渲染组件：类型元信息已在 ui/embed/builtinTypes.js 登记，这里只挂组件与骨架
export function registerBuiltinComponent({ type, component, skeleton }) {
  if (!getBlockType(type)) throw new Error(`内置卡片 ${type} 未在 builtinTypes 登记类型`);
  components.set(type, { component, skeleton });
}

// 新类型一次登记类型与组件（宿主经 host 的 registerMingoBlock 调用）：
// { type, component, skeleton?, source?, placement?, side?, silent?, interactive?, stoppable?, respond?, validate? }。
// 内置类型不可覆盖；返回移除函数（卸载宿主时调用）
export function registerBlock({ type, component, skeleton, ...meta }) {
  if (!type) throw new Error('registerBlock 需要 type');
  if (!component) throw new Error(`卡片 ${type} 需要 component`);
  const removeType = defineBlockType({ type, ...meta });

  components.set(type, { component, skeleton });
  return () => {
    components.delete(type);
    removeType();
  };
}

export function getBlockDefinition(type) {
  const meta = getBlockType(type);

  if (!meta) return null;
  return { ...meta, ...(components.get(type) || {}) };
}

// 稳定的内容指纹：未显式给 id 的代码块以「消息 id + 类型 + 内容」标识（流式与历史恢复得到同一 id）
function fingerprint(text) {
  let hash = 0;

  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return (hash >>> 0).toString(36);
}

// 代码块卡片 id：数据里带 id 时取之，否则「消息 id + 类型 + 内容指纹」。
// 卡片汇总（extractCodeBlocks）与正文渲染（CodeBlock）都经此计算，两边得到同一 id，回传才能找到卡片。
export function codeBlockId(messageKey, type, data, code) {
  if (data && typeof data.id === 'string' && data.id) return data.id;
  return `${messageKey || 'local'}:${type}:${fingerprint((code || '').trim())}`;
}

// 解析一个代码块：类型已登记、JSON 完整且通过结构校验（parseEmbed 统一判定）→ block；否则 null（回退普通代码块）
export function parseCodeBlock(language, code, { messageId } = {}) {
  const embed = parseEmbed(typeof language === 'string' ? language.trim() : language, (code || '').trim());

  if (!embed) return null;
  return {
    id: codeBlockId(messageId, embed.suffix, embed.data, code),
    type: embed.suffix,
    data: embed.data,
    status: BLOCK_STATUS.READY,
    source: 'code-block',
    anchor: { messageId },
  };
}

const FENCE_RE = /```([^\n`]+)\n([\s\S]*?)```/g;
const TRAILING_FENCE_RE = /```([^\n`]+)\n([\s\S]*)$/;

// 从一条助手消息的正文里抽取代码块卡片（用户侧回传类型不算）。
// 末尾未闭合的 docked 卡片（模型漏写结尾 ```）与渲染侧 extractDockedFence 的容错一致：JSON 完整即视为完成，
// 否则卡片能显示、作答 / 停止却找不到对应卡片。
export function extractCodeBlocks(messageId, text) {
  if (typeof text !== 'string' || !text) return [];
  const blocks = [];

  const push = block => {
    if (block && block.type !== ASK_SUFFIX && block.type !== CARD_ASK_TYPE && getBlockType(block.type).side !== 'user')
      blocks.push(block);
  };

  let match;
  let consumed = 0;

  FENCE_RE.lastIndex = 0;
  while ((match = FENCE_RE.exec(text))) {
    // 单独的三个反引号后只有空白，且匹配到的结束位置实际是确认卡起始标记时，从确认卡重新扫描。
    if (!match[1].trim() && text[match.index - 1] !== '`') {
      const nextFence = FENCE_RE.lastIndex - 3;
      const [language] = text.slice(nextFence + 3).split('\n', 1);

      if (typeOfLanguage(language) === CARD_CONFIRM_TYPE) {
        FENCE_RE.lastIndex = nextFence;
        continue;
      }
    }

    push(parseCodeBlock(match[1], match[2], { messageId }));
    consumed = FENCE_RE.lastIndex;
  }

  const trailing = TRAILING_FENCE_RE.exec(text.slice(consumed));
  const trailingMeta = trailing && getBlockType(typeOfLanguage(trailing[1]));

  // 流式中的半包不解析（以 } 结尾才尝试），避免逐帧解析失败刷日志
  if (
    trailingMeta &&
    trailingMeta.source === 'code-block' &&
    trailingMeta.placement === 'docked' &&
    trailing[2].trim().endsWith('}')
  ) {
    push(parseCodeBlock(trailing[1], trailing[2], { messageId }));
  }

  // 提问卡与固定卡片展示共用解析，避免文字内的反引号、混用新旧卡片使展示与回传定位不同。
  const question = extractDockedFence(text);

  if (question?.data && (question.type === ASK_SUFFIX || question.type === CARD_ASK_TYPE)) {
    blocks.push(parseCodeBlock(getBlockType(question.type).language, question.json, { messageId }));
  }

  return blocks;
}

// 事件卡片 id：消息 id + 类型 + 同类序号。不用片段下标：附件解析行等过程片段会被整行移除，
// 下标随之前移，宿主保存的 id 会对不上卡片；同类序号只随同类片段变化，同一消息多张同类卡片也不冲突。
export function eventBlockId(message, part) {
  const ordinal = (message.parts || []).filter(item => item.kind === part.kind).indexOf(part);

  return `${message.id}:${part.kind}-${Math.max(ordinal, 0)}`;
}

// ② 消息内的交互事件卡片（确认卡、错误卡等）：由 message part 派生
export function extractPartBlocks(message) {
  return (message.parts || []).reduce((blocks, part) => {
    const meta = getBlockType(part.kind);

    if (!meta || meta.source !== 'event' || !meta.interactive) return blocks;
    return blocks.concat({
      id: eventBlockId(message, part),
      type: part.kind,
      data: part,
      status: part.status === 'resolved' ? BLOCK_STATUS.DONE : BLOCK_STATUS.READY,
      source: 'event',
      anchor: { messageId: message.id },
    });
  }, []);
}

// 最后一条回复里待交互的 docked 卡片（如提问卡）：
// 流完（!submitting）且 JSON 完整 → 可交互；流式中且围栏已出现 → 骨架占位；已被「停止」的卡片不再展示
export function getDockedBlock(lastMessage, { submitting, stoppedKey } = {}) {
  if (!lastMessage || lastMessage.role !== 'assistant') return null;
  const text = (lastMessage.parts || [])
    .filter(part => part.kind === 'text')
    .map(part => part.text || '')
    .join('\n\n');
  const docked = extractDockedFence(text);

  if (!docked) return null;
  if (submitting) return { type: docked.type, data: null, streaming: true };
  if (!docked.data) return null;
  if (stoppedKey && (lastMessage.messageId === stoppedKey || lastMessage.id === stoppedKey)) return null;
  return { type: docked.type, data: docked.data, streaming: false };
}
