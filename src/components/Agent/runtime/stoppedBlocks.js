// 被「停止」的提问卡记录（按会话持久化，刷新 / 重进后不再弹出；由 ChatPanel 原样迁出）。
// 被「停止」掉的提问卡：ask 围栏留在历史消息正文里，只靠内存态收卡的话，刷新 / 重进会话又会把卡弹回来
// （用户反馈「刷新也是停在这里必须下一步」）。按会话记下那条 assistant 的 messageId，加载后据此不再展示。
const STOPPED_ASK_KEY_PREFIX = 'md_agent_stopped_ask_';

export function readStoppedAsk(sessionId) {
  if (!sessionId) return '';
  try {
    return localStorage.getItem(`${STOPPED_ASK_KEY_PREFIX}${sessionId}`) || '';
  } catch {
    return '';
  }
}

export function saveStoppedAsk(sessionId, messageId) {
  if (!sessionId || !messageId) return;
  safeLocalStorageSetItem(`${STOPPED_ASK_KEY_PREFIX}${sessionId}`, messageId);
}
