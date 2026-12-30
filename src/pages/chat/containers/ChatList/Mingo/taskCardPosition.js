export const TASK_CARD_WIDTH = 280;
export const TASK_CARD_HEIGHT = 56;

export function clampTaskCardPosition(position, { width, height }) {
  const fallback = { left: width - TASK_CARD_WIDTH - 64, top: height - TASK_CARD_HEIGHT - 12 };
  const valid = position && Number.isFinite(position.left) && Number.isFinite(position.top);
  const value = valid ? position : fallback;
  return {
    left: Math.max(8, Math.min(value.left, width - TASK_CARD_WIDTH - 8)),
    top: Math.max(8, Math.min(value.top, height - TASK_CARD_HEIGHT - 8)),
  };
}

export function formatTaskDuration(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return seconds >= 60 ? `${Math.floor(seconds / 60)}m${seconds % 60}s` : `${seconds}s`;
}
