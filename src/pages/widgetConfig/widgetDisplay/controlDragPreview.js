// Safari 的 DOM 拖拽快照可能混入背景内容，使用独立预览层跟随鼠标。
export function createControlDragPreview(source, { clientX, clientY }) {
  const rect = source.getBoundingClientRect();
  const document = source.ownerDocument;
  const view = document.defaultView;
  const node = source.cloneNode(true);
  const originals = [source, ...source.querySelectorAll('*')];
  const copies = [node, ...node.querySelectorAll('*')];
  const scrollPositions = [];

  // 脱离表单祖先后，仍保持控件的布局、继承样式和局部主题。
  originals.forEach((element, index) => {
    const copy = copies[index];
    const style = getComputedStyle(element);
    copy.style.cssText = Array.from(style, property => `${property}:${style.getPropertyValue(property)};`).join('');
    copy.removeAttribute('id');
    copy.removeAttribute('draggable');
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) copy.value = element.value;
    if (element instanceof HTMLInputElement) copy.checked = element.checked;
    if (element.classList.contains('tableWrap')) copy.style.overflow = 'hidden';
    const { scrollLeft, scrollTop } = element;
    if (scrollLeft || scrollTop) scrollPositions.push({ copy, scrollLeft, scrollTop });
  });

  Object.assign(node.style, {
    position: 'fixed',
    boxSizing: 'border-box',
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: '0',
    left: '0',
    top: '0',
    transform: `translate(${rect.left}px, ${rect.top}px)`,
    transition: 'none',
    overflow: 'hidden',
    contain: 'paint',
    opacity: '0.8',
    pointerEvents: 'none',
    zIndex: '2147483647',
  });
  node.setAttribute('aria-hidden', 'true');
  node.inert = true;
  document.body.appendChild(node);
  scrollPositions.forEach(({ copy, scrollLeft, scrollTop }) => {
    copy.scrollLeft = scrollLeft;
    copy.scrollTop = scrollTop;
  });

  const offsetX = clientX - rect.left;
  const offsetY = clientY - rect.top;
  let frame;
  let position;

  const move = event => {
    position = { x: event.clientX - offsetX, y: event.clientY - offsetY };
    if (frame !== undefined) return;
    frame = view.requestAnimationFrame(() => {
      node.style.transform = `translate(${position.x}px, ${position.y}px)`;
      frame = undefined;
    });
  };

  const cleanup = () => {
    if (frame !== undefined) view.cancelAnimationFrame(frame);
    document.removeEventListener('dragover', move, true);
    document.removeEventListener('dragend', cleanup, true);
    node.remove();
  };

  document.addEventListener('dragover', move, true);
  document.addEventListener('dragend', cleanup, true);

  return { cleanup };
}
