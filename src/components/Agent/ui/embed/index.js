import React from 'react';
import { CodeBlockCard, hasCodeBlockComponent } from '../../blocks/BlockView';
import { ensureBuiltinBlocks } from '../../blocks/builtins';
import { getBlockDefinition } from '../../blocks/registry';
import { AskSkeleton } from './Ask';
import { parseEmbed } from './protocol';

// 协议纯逻辑见 ./protocol（服务层与组件层共用）；内置卡片类型见 ./builtinTypes，渲染组件登记在 blocks/builtins。
// 宿主新增一种卡片：经 components/Agent/host 的 registerMingoBlock 一次登记类型与组件。
export {
  ASK_REPLY_SUFFIX,
  ASK_SUFFIX,
  CARD_ASK_REPLY_TYPE,
  CARD_ASK_TYPE,
  CARD_CONFIRM_REPLY_TYPE,
  CARD_CONFIRM_TYPE,
  EMBED_CARD_PREFIX,
  EMBED_LANGUAGE_PREFIX,
  EMBED_SUFFIXES,
  MODIFY_PLAN_SUFFIX,
  TRIGGER_BUILD_SUMMARY_SUFFIX,
  buildEmbedFence,
  extractEmbedSegments,
  isSilentEmbedSegment,
  parseEmbed,
  stripDeliveryBlocks,
  stripDockedBlocks,
  typeOfLanguage,
} from './protocol';

// 流式骨架（非注册型，按需直接渲染）：ask 围栏流式期占位用。
export { AskSkeleton };

// 按后缀取登记的渲染组件，未登记返回 null。
export function getEmbedComponent(suffix) {
  ensureBuiltinBlocks();
  const def = getBlockDefinition(suffix);

  return (def && def.source === 'code-block' && def.component) || null;
}

// 只读卡片（分享页、用户消息回顾等）：带错误边界，不提供回传
export function EmbedCard({ suffix, data }) {
  return hasCodeBlockComponent(suffix) ? React.createElement(CodeBlockCard, { type: suffix, data }) : null;
}

// 解析 fence：语言名命中已登记类型、有登记组件、JSON 合法且通过结构校验 → { suffix, data }；否则 null。
// 供 CodeBlock（assistant markdown 内的代码块）分发使用；streaming 半包 / 未登记类型自然回退普通代码块。
export function resolveEmbed(language, code) {
  if (typeof language !== 'string') return null;

  const embed = parseEmbed(language, code);

  return embed && hasCodeBlockComponent(embed.suffix) ? embed : null;
}
