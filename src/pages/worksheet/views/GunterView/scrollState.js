const state = {
  chartScrollLocked: false,
  groupingScrollLocked: false,
  recordDragging: false,
};

export const setChartScrollLock = locked => {
  state.chartScrollLocked = locked;
};

export const setGroupingScrollLock = locked => {
  state.groupingScrollLocked = locked;
};

export const isChartScrollLocked = () => state.chartScrollLocked;

export const isGroupingScrollLocked = () => state.groupingScrollLocked;

export const setRecordDragging = dragging => {
  state.recordDragging = dragging;
};

export const isRecordDragging = () => state.recordDragging;

export const getPeriodScrollOffset = (previous, next) => {
  const nextOffsets = new Map();
  let nextOffset = 0;
  next.forEach(period => {
    nextOffsets.set(period.time, nextOffset);
    nextOffset += period.width;
  });
  let previousOffset = 0;

  for (const period of previous) {
    if (nextOffsets.has(period.time)) return previousOffset - nextOffsets.get(period.time);
    previousOffset += period.width;
  }

  return 0;
};
