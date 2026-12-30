const ATOMIC_BLOCKS = 'img, table, pre, .postMarkdownCodeBlock, svg, video, audio, iframe, hr';

/** 按实际文字行回退折叠边界；图片、表格和代码块只能完整显示或整体留到展开。 */
export default function getPostPreviewHeight(content, limit) {
  const origin = content.getBoundingClientRect().top;
  const fragments = [];
  const range = document.createRange();

  const addRect = rect => {
    const top = rect.top - origin;
    const bottom = rect.bottom - origin;

    if (rect.height > 0 && top < limit && bottom > 0) {
      fragments.push({ top, bottom });
    }
  };

  const visit = node => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent.trim()) {
        range.selectNodeContents(node);
        Array.from(range.getClientRects()).forEach(addRect);
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.getBoundingClientRect().top - origin >= limit) return;

      if (node.matches(ATOMIC_BLOCKS)) {
        addRect(node.getBoundingClientRect());
      } else {
        Array.from(node.childNodes).forEach(visit);
      }
    }
  };

  visit(content);
  // 同行不同字号、粗体和图片的矩形可能交叠，倒序回退以免裁掉同一行的其它片段。
  fragments.sort((a, b) => b.top - a.top);

  return fragments.reduce((height, rect) => {
    return rect.top < height && rect.bottom > height ? Math.max(0, rect.top) : height;
  }, limit);
}
