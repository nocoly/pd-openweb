// 宿主交互：宿主页面经 host/ 给会话提供上下文、引用对象、登记可被卡片调用的动作。
// 上下文与引用只并入现有请求字段 context（引用进 mentions），不新增请求参数；匿名会话不拼 context，二者不发送。

// 设置宿主上下文（整体替换；传 null 清除）
export function setHostContext(ctx, value) {
  ctx.set.hostContext(value && typeof value === 'object' ? value : null);
}

// 引用对象：{ type, id, name, ... }，同一 type + id 只保留一份
export function addQuote(ctx, item) {
  if (!item || !item.type || !item.id) throw new Error('引用对象需要 type 与 id');
  ctx.set.quotes(current => [...current.filter(q => !(q.type === item.type && q.id === item.id)), item]);
}

export function removeQuote(ctx, type, id) {
  ctx.set.quotes(current => current.filter(q => !(q.type === type && q.id === id)));
}

// 取出待发送的引用并清空（发送时调用）
export function takeQuotes(ctx) {
  const { quotes } = ctx.getState();

  if (quotes.length) ctx.set.quotes([]);
  return quotes;
}

// 登记宿主动作：{ name, description, parameters, execute(args) }；返回注销函数（只注销自己登记的那一份）
export function registerAction(ctx, action) {
  if (!action || !action.name || typeof action.execute !== 'function') {
    throw new Error('宿主动作需要 name 与 execute');
  }

  ctx.set.hostActions(current => ({ ...current, [action.name]: action }));
  return () =>
    ctx.set.hostActions(current => {
      if (current[action.name] !== action) return current;
      const rest = { ...current };

      delete rest[action.name];
      return rest;
    });
}

// 按名执行宿主动作；未登记时返回 { ok: false }
export async function executeAction(ctx, name, args) {
  const action = ctx.getState().hostActions[name];

  if (!action) return { ok: false, message: `未登记的宿主动作：${name}` };
  return action.execute(args);
}
