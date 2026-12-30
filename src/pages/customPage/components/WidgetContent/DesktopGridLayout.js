import React from 'react';
import GridLayout, { utils } from 'react-grid-layout';
import ResizeGridItem from './ResizeGridItem';

export default class DesktopGridLayout extends GridLayout {
  processGridItem(child, isDroppingItem) {
    const item = super.processGridItem(child, isDroppingItem);
    if (!item?.props.isResizable) return item;
    return React.createElement(ResizeGridItem, { ...item.props, key: item.key });
  }

  onResizeStart(id, w, h, event) {
    super.onResizeStart(id, w, h, event);
    // 0.17 的 onResize 会原地改动首帧 layout。保留起始尺寸，单次移动松手时也能触发布局回写。
    this.setState({ oldLayout: utils.cloneLayout(this.state.layout) });
  }

  onDrag(id, x, y, event) {
    const { activeDrag, layout } = this.state;

    // 0.17 的 GridItem 已按像素跟随鼠标。占位符与压紧后的位置都已就位时，跳过整张网格的更新。
    if (
      this.props.onDrag === GridLayout.defaultProps.onDrag &&
      activeDrag?.i === id &&
      activeDrag.x === x &&
      activeDrag.y === y
    ) {
      const item = utils.getLayoutItem(layout, id);
      if (item && item.x === x && item.y === y && item.w === activeDrag.w && item.h === activeDrag.h) return;
    }

    return super.onDrag(id, x, y, event);
  }
}
