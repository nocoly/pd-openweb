// 与 common/mdcss/iconfont/iconfont.css 中的项目图标保持一致。
const pageIcons = [
  { arrow: 'navigation-arrow-left', name: 'icon-arrow-left-tip', text: '\ue828', offsetX: -2 },
  { arrow: 'navigation-arrow-right', name: 'icon-arrow-right-tip', text: '\ue82b', offsetX: 2 },
];

export default function bindLegendPageIcons(plot, element) {
  const icons = new WeakMap();
  let fontRequested = false;

  const update = () => {
    const styles = getComputedStyle(element);
    const color = styles.getPropertyValue('--color-text-secondary').trim() || styles.color;

    const updateView = view => {
      view.getComponents().forEach(({ component }) => {
        if (component.get('type') !== 'category' || component.get('name') !== 'legend') return;

        pageIcons.forEach(({ arrow: arrowName, name, text, offsetX }) => {
          const arrow = component.getElementByLocalId(arrowName);
          if (!arrow) return;

          let icon = icons.get(arrow);

          const sync = () => {
            const { minX, minY, width, height } = arrow.getBBox();
            icon.attr({
              x: minX + width / 2 + offsetX,
              y: minY + height / 2,
              fill: color,
              opacity: arrow.attr('opacity'),
              cursor: arrow.attr('cursor'),
            });
            // 保留原图形的尺寸及分页事件，只隐藏三角形填充。
            arrow.attr('fillOpacity', 0);
          };

          if (!icon) {
            icon = arrow.getParent().addShape('text', {
              name,
              attrs: { text, fontFamily: 'MD_Icon', fontSize: 16, textAlign: 'center', textBaseline: 'middle' },
            });
            icons.set(arrow, icon);
            icon.on('click', event => arrow.emit('click', event));
            // 原生分页先更新页码和禁用态，再同步两个图标。
            arrow.on('click', update);
          }

          sync();

          if (!fontRequested && document.fonts) {
            fontRequested = true;
            document.fonts.load('16px MD_Icon', pageIcons.map(item => item.text).join('')).then(
              () => {
                if (!plot.chart.destroyed) {
                  update();
                  plot.chart.getCanvas().draw();
                }
              },
              () => {},
            );
          }
        });
      });
      view.views.forEach(updateView);
    };

    updateView(plot.chart);
  };

  // resize、update 和图例筛选都会重新渲染，由图表销毁时统一释放监听和图形。
  plot.on('afterrender', update);
}
