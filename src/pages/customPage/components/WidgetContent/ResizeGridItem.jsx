import React, { cloneElement } from 'react';
import { flushSync } from 'react-dom';
import GridItem from 'react-grid-layout/build/GridItem';
import { WidgetSizeContext } from './WidgetSizeLabel';

export default class ResizeGridItem extends GridItem {
  componentWillUnmount() {
    cancelAnimationFrame(this.frame);
  }

  // 从按下时的位置计算总位移，连续移动只需处理一帧内的最后一个坐标。
  applyResize(event, { node, x, y }) {
    const { cols, x: column, minW, minH, maxW, maxH } = this.props;
    const min = this.calcPosition(0, 0, minW, minH);
    const max = this.calcPosition(0, 0, Math.min(maxW, cols - column), maxH);
    const start = this.resizeStart;
    const width = Math.min(max.width, Math.max(min.width, start.width + (x - start.x)));
    const height = Math.min(max.height, Math.max(min.height, start.height + (y - start.y)));
    const data = { node, size: { width, height } };

    if (width !== this.state.resizing.width || height !== this.state.resizing.height) {
      flushSync(() => this.onResize(event, data));
    }

    return data;
  }

  mixinResizable(child, position) {
    const handle = this.mixinDraggable(<span className="react-resizable-handle react-resizable-handle-se" />);
    const resizeHandle = cloneElement(handle, {
      key: 'resize',
      // 卡片拖动会排除右下角，这个拖动监听只挂在手柄上。
      cancel: undefined,
      handle: undefined,
      onStart: (event, { node, x, y }) => {
        const { width, height } = position;
        this.resizeStart = { x, y, width, height };
        flushSync(() => this.onResizeStart(event, { node, size: { width, height } }));
      },
      onDrag: (event, point) => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this.applyResize(event, point));
      },
      onStop: (event, point) => {
        cancelAnimationFrame(this.frame);
        this.onResizeStop(event, this.applyResize(event, point));
      },
    });

    const children = Array.isArray(child.props.children) ? child.props.children : [child.props.children];
    return cloneElement(child, { className: `${child.props.className} react-resizable` }, ...children, resizeHandle);
  }

  render() {
    return (
      <WidgetSizeContext.Provider value={this.state.resizing ? this.props : null}>
        {super.render()}
      </WidgetSizeContext.Provider>
    );
  }
}
