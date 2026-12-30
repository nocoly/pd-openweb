// 避免 WidgetResize.redrawSelectedResizer 在同一调用栈内递归重入。
export function preventWidgetResizeRedrawRecursion(widgetResize) {
  const originalRedrawSelectedResizer = widgetResize.redrawSelectedResizer;
  let isRedrawing = false;

  widgetResize.redrawSelectedResizer = function (...args) {
    if (isRedrawing) return;

    isRedrawing = true;
    try {
      return originalRedrawSelectedResizer.apply(this, args);
    } finally {
      isRedrawing = false;
    }
  };
}

// 比较内容时忽略图片临时地址中会变化的 e 参数。
export const normalizeContent = html => {
  if (!html || typeof html !== 'string') return html ?? '';

  try {
    return html.replace(/<img([^>]*\s)src=(["'])([^"']*)\2/gi, (match, before, quote, src) => {
      if (src == null || typeof src.replace !== 'function') return match;
      const normalizedSrc = src.replace(/\?e=[^"']*/, '');
      return `<img${before ?? ''}src=${quote ?? '"'}${normalizedSrc}${quote ?? '"'}`;
    });
  } catch {
    return html;
  }
};

export const isWordContent = (html = '') => {
  return html.toLowerCase().startsWith('<html xmlns:o="urn:schemas-microsoft-com:office:office"');
};

export const getRichTextImagePreviewSource = target => {
  if (target?.tagName !== 'IMG' || !target.closest?.('.ck-content')) return null;

  return target.currentSrc || target.src || null;
};
