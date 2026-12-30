import { useEffect } from 'react';

export default function useScrollToNewWidget(containerRef, widgetId, updatePageInfo) {
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !widgetId) return;

    let frame;
    const observer = new MutationObserver(scrollToWidget);

    function scrollToWidget() {
      const widget = container.querySelector(`[data-widget-id="${CSS.escape(widgetId)}"]`);
      if (!widget) return;

      observer.disconnect();
      frame = requestAnimationFrame(() => {
        widget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        updatePageInfo({ newWidgetId: null });
      });
    }

    // 网格和容器可能尚在懒加载，等实际网格项挂载后再定位。
    observer.observe(container, { childList: true, subtree: true });
    scrollToWidget();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [containerRef, widgetId, updatePageInfo]);
}
