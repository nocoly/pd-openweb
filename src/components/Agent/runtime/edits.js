// 卡片「修改」聚合：待提交修改的增删与打包提交（由 ChatPanel 迁出）。
import { PROD_AGENT } from '../anonymous';
import { buildEmbedFence, MODIFY_PLAN_SUFFIX } from '../ui/embed/protocol';
import { submitPrompt } from './conversation';
import { uid } from './messages';

// 卡片「修改」入口：累加到 pendingEdits（不直接发送）。
// 同一卡片二次修改时替换原条目（而非追加），保证一卡一条、icon 回显最新输入。
export function addPendingEdit(ctx, { module, card, text } = {}) {
  const { set } = ctx;

  if (!text) return;
  set.pendingEdits(prev => {
    const idx = prev.findIndex(e => e.module === module && e.card === card);
    if (idx === -1) return [...prev, { id: uid('edit'), module, card, text }];
    const next = [...prev];
    next[idx] = { ...next[idx], text };
    return next;
  });
}

export function handleDeleteEdit(ctx, id) {
  const { set } = ctx;

  set.pendingEdits(prev => prev.filter(item => item.id !== id));
}

// 「提交修改」：把多条修改（+ 当前输入框补充文字）打包成 ```mingo_embed_data_modify_plan``` 作为一条用户消息发送。
// extraText 来自主发送按钮（编辑器实时文本，最可靠）；从 chip 弹窗「提交修改」进入时无参，回退取 draft。
export function handleSubmitEdits(ctx, extraText) {
  const { pinnedAgent } = ctx.config;
  const { draft, pendingEdits } = ctx.getState();

  if (!pendingEdits.length) return;
  const items = pendingEdits.map(({ module, card, text }) => ({ module, card, text }));
  const extra = (typeof extraText === 'string' ? extraText : draft || '').trim();
  if (extra) items.push({ text: extra });
  // 改的是「已有计划」，必须点名 plan agent、不重路由，仅本次生效：否则登录态默认 forceReroute，
  // 会把这条 modify_plan 重新路由走。匿名态沿用已钉的 app-plan-builder-public，登录态用产品版。
  submitPrompt(ctx, buildEmbedFence(MODIFY_PLAN_SUFFIX, { items }), undefined, undefined, {
    agentName: pinnedAgent || PROD_AGENT,
  });
}
