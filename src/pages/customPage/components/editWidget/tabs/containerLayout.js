import { utils as gridLayoutUtils } from 'react-grid-layout';
import _ from 'lodash';

export function normalizeContainerLayouts(layouts, cols) {
  const boundedLayouts = gridLayoutUtils.correctBounds(
    layouts.map(layout => ({ ...layout })),
    { cols },
  );

  return gridLayoutUtils.compact(boundedLayouts, 'vertical', cols);
}

export function getContainerHeightRows(layouts, rowHeight, marginY, chromeHeight) {
  if (
    !layouts.length ||
    chromeHeight === null ||
    !layouts.every(layout => Number.isFinite(layout.y) && Number.isFinite(layout.h))
  ) {
    return undefined;
  }

  const rows = Math.max(...layouts.map(layout => layout.y + layout.h));

  // 内层网格含上下留白，外层网格项不含；两端都保留小数格，避免取整后留下整行空白。
  return Math.round((rows + (chromeHeight + 2 * marginY) / (rowHeight + marginY)) * 1000) / 1000;
}

export function updateContainerLayouts({ components, widget, tabComponents, layouts, layoutType, heightRows }) {
  const idKey = widget.id ? 'id' : 'uuid';
  const childLayouts = new Map();

  tabComponents.forEach((component, index) => {
    const layout = layouts.find(item => item.i === `${component.id || index}`);

    if (layout) {
      childLayouts.set(component, _.pick(layout, ['x', 'y', 'w', 'h', 'minW', 'minH']));
    }
  });

  let changed = false;
  const nextComponents = components.map(component => {
    let layout = childLayouts.get(component);

    if (
      component[idKey] === widget[idKey] &&
      component[layoutType]?.layout &&
      Number.isFinite(heightRows) &&
      heightRows > 0
    ) {
      layout = { ...component[layoutType].layout, h: heightRows, minH: heightRows, maxH: heightRows };
    }

    if (!layout || _.isEqual(layout, component[layoutType]?.layout)) return component;

    changed = true;
    return { ...component, [layoutType]: { ...component[layoutType], layout } };
  });

  return changed ? nextComponents : components;
}
