import { createContext } from 'react';
import { CARD_CONFIRM_REPLY_TYPE, extractEmbedSegments } from './protocol';

export const ConfirmPlanContext = createContext(null);

// DONE 也可能表示用户调整后卡片失效，只有真实 agree 回传才显示「已确认」。
export function getConfirmedPlanIds(messages) {
  const ids = new Set();

  messages.forEach(message => {
    if (message.role !== 'user' || !message.turnReply) return;
    extractEmbedSegments(message.rawText).forEach(segment => {
      if (segment.suffix === CARD_CONFIRM_REPLY_TYPE && segment.data.action === 'agree' && segment.data.id) {
        ids.add(segment.data.id);
      }
    });
  });
  return ids;
}
