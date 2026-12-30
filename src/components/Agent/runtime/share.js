// 选择性分享：从某条回复进入多选态（由 ChatPanel 迁出）。
import { groupTurns } from './messages';
import { syncMessageIds } from './sessionLoader';

// 「分享」：进入选择性分享的多选态，默认选中当前这条回复所在的「对话组」——
// 即这条回复所在的整轮（真实用户提问 + 其后的回复与卡片作答回传），带后端 messageId 的一并选中。
// 用户提问那条的 id 服务端不随流下发（V6.4 只回传 assistant 的），本轮实时消息本地可能尚无：
// 此时才补捞一次消息列表——把这次请求从「每轮收尾」挪到「真正点分享」，多数会话不再产生该请求。
export async function shareFromMessage(ctx, messageId) {
  const { set } = ctx;

  if (!messageId) return;
  let list = ctx.getState().messages;

  const turnOf = source => {
    const from = source.findIndex(m => m.messageId === messageId);

    return (from >= 0 && groupTurns(source).find(indexes => indexes.includes(from))) || [];
  };

  // 本轮有可见消息（如用户提问）尚无后端 id：补捞一次消息列表（无 parts 的静默回传不展示、也不参与分享）
  if (turnOf(list).some(index => !list[index].messageId && (list[index].parts || []).length)) {
    const patched = await syncMessageIds(ctx, ctx.getState().sessionId);

    if (patched) list = patched;
  }

  const ids = turnOf(list)
    .map(index => list[index].messageId)
    .filter(Boolean);

  set.selectedMessageIds(ids.length ? ids : [messageId]);
}
