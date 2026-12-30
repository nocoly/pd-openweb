import { isWeekEndDay } from 'worksheet/views/GunterView/util';

export const CANVAS_TILE_HEIGHT = 64;

const CANVAS_CHUNK_WIDTH = 5000;

const getCanvasPixelRatio = () => Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);

const clearGridBackgroundStyle = el => {
  el.style.backgroundImage = '';
  el.style.backgroundRepeat = '';
  el.style.backgroundPosition = '';
  el.style.backgroundSize = '';
};

export const getPeriodListWidth = (periodList = []) => {
  return periodList.reduce((sum, item) => sum + (Number(item.width) || 0), 0);
};

export const getCanvasChunks = width => {
  const chunks = [];
  const pixelRatio = getCanvasPixelRatio();

  for (let left = 0; left < width; left += CANVAS_CHUNK_WIDTH) {
    const chunkWidth = Math.min(CANVAS_CHUNK_WIDTH, width - left);

    chunks.push({
      key: `${left}-${chunkWidth}`,
      left,
      width: chunkWidth,
      pixelRatio,
    });
  }

  return chunks;
};

export const getTodayLeft = (periodList = []) => {
  let left = 0;

  for (const item of periodList) {
    const width = Number(item.width) || 0;

    if (item.isToday) {
      return left + (Number(item.left) || 0);
    }

    left += width;
  }

  return null;
};

const getThemeColor = (el, name) => {
  const style = window.getComputedStyle(el);
  const rootStyle = window.getComputedStyle(document.documentElement);
  return style.getPropertyValue(name).trim() || rootStyle.getPropertyValue(name).trim();
};

const getGridLines = (periodList, periodType, viewConfig, colors) => {
  let left = 0;

  return periodList.map(item => {
    const width = Number(item.width) || 0;
    const x = left + width;
    left = x;

    return {
      x,
      color: isWeekEndDay(item.time, periodType, viewConfig) ? colors.weekEndBorder : colors.border,
    };
  });
};

const drawVerticalLine = (ctx, x, height, color) => {
  if (!color) return;

  const pixelX = Math.round(x) + 0.5;
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.moveTo(pixelX, 0);
  ctx.lineTo(pixelX, height);
  ctx.stroke();
};

const drawGridCanvas = (canvas, { chunkLeft, chunkWidth, tileHeight, lines, pixelRatio }) => {
  const ctx = canvas.getContext('2d');

  if (!ctx) return;

  const canvasWidth = Math.ceil(chunkWidth * pixelRatio);
  const canvasHeight = Math.ceil(tileHeight * pixelRatio);

  if (canvas.width !== canvasWidth) {
    canvas.width = canvasWidth;
  }

  if (canvas.height !== canvasHeight) {
    canvas.height = canvasHeight;
  }

  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect(0, 0, chunkWidth, tileHeight);

  lines.forEach(line => {
    const x = line.x - chunkLeft;

    if (x >= -1 && x <= chunkWidth) {
      drawVerticalLine(ctx, x, tileHeight, line.color);
    }
  });
};

export const drawTimeGridCanvases = ({ wrapper, canvasRefs, periodType, periodList = [], viewConfig }) => {
  const width = getPeriodListWidth(periodList);

  clearGridBackgroundStyle(wrapper);

  if (!width) {
    return;
  }

  const colors = {
    border: getThemeColor(wrapper, '--color-border-secondary'),
    weekEndBorder: getThemeColor(wrapper, '--color-border-primary'),
  };
  const lines = getGridLines(periodList, periodType, viewConfig, colors);

  getCanvasChunks(width).forEach(chunk => {
    const canvas = canvasRefs[chunk.key];

    if (canvas) {
      drawGridCanvas(canvas, {
        chunkLeft: chunk.left,
        chunkWidth: chunk.width,
        tileHeight: CANVAS_TILE_HEIGHT,
        lines,
        pixelRatio: chunk.pixelRatio,
      });
    }
  });
};
