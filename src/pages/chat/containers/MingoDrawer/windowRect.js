// Mingo 窗口模式的位置与尺寸计算（纯函数）：默认位置、视口约束、拖拽移动、按边 / 角调整大小。
// rect：{ left, top, width, height }，单位 px，相对视口。

export const MIN_WINDOW_WIDTH = 360;
export const MIN_WINDOW_HEIGHT = 480;
const DEFAULT_WINDOW_WIDTH = 420;
const DEFAULT_WINDOW_HEIGHT = 720;
// 默认停在右侧工具栏左边，与视口上下留白
const RIGHT_TOOLBAR_WIDTH = 52;
const DEFAULT_GAP = 16;
const DEFAULT_TOP = 64;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

// 约束到视口内：尺寸不小于最小值（视口更小时以视口为准），整个窗口不出视口
export function clampRect(rect, viewport) {
  const width = clamp(rect.width, MIN_WINDOW_WIDTH, viewport.width);
  const height = clamp(rect.height, MIN_WINDOW_HEIGHT, viewport.height);

  return {
    width,
    height,
    left: clamp(rect.left, 0, viewport.width - width),
    top: clamp(rect.top, 0, viewport.height - height),
  };
}

export function getDefaultRect(viewport) {
  const width = DEFAULT_WINDOW_WIDTH;
  const height = Math.min(DEFAULT_WINDOW_HEIGHT, viewport.height - DEFAULT_TOP - DEFAULT_GAP);

  return clampRect(
    { width, height, left: viewport.width - width - RIGHT_TOOLBAR_WIDTH - DEFAULT_GAP, top: DEFAULT_TOP },
    viewport,
  );
}

// 读取持久化的位置尺寸：字段缺失或非数字时用默认值；按当前视口重新约束
export function parseSavedRect(saved, viewport) {
  const valid =
    saved &&
    typeof saved === 'object' &&
    ['left', 'top', 'width', 'height'].every(key => typeof saved[key] === 'number' && Number.isFinite(saved[key]));

  return valid ? clampRect(saved, viewport) : getDefaultRect(viewport);
}

export function moveRect(start, dx, dy, viewport) {
  return clampRect({ ...start, left: start.left + dx, top: start.top + dy }, viewport);
}

// 按边 / 角调整大小：edge 为 n / s / e / w 或其组合（如 ne）；拖动的边跟随指针，对边保持不动
export function resizeRect(start, edge, dx, dy, viewport) {
  let { left, top, width, height } = start;
  const right = start.left + start.width;
  const bottom = start.top + start.height;

  if (edge.includes('e')) width = clamp(start.width + dx, MIN_WINDOW_WIDTH, viewport.width - start.left);
  if (edge.includes('w')) {
    width = clamp(start.width - dx, MIN_WINDOW_WIDTH, right);
    left = right - width;
  }

  if (edge.includes('s')) height = clamp(start.height + dy, MIN_WINDOW_HEIGHT, viewport.height - start.top);
  if (edge.includes('n')) {
    height = clamp(start.height - dy, MIN_WINDOW_HEIGHT, bottom);
    top = bottom - height;
  }

  return { left, top, width, height };
}
