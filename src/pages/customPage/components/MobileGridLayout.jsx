import React, { Component, createRef } from 'react';
import GridLayout from 'react-grid-layout';

const viewportStyle = { width: '100%', height: '100%' };

const getRowCount = (layout = []) =>
  layout.reduce((rows, item) => (Number.isFinite(item.y + item.h) ? Math.max(rows, item.y + item.h) : rows), 0);

export default class MobileGridLayout extends Component {
  viewportRef = createRef();

  state = {
    width: 0,
    height: 0,
    ready: false,
    rows: getRowCount(this.props.layout),
  };

  componentDidMount() {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.measureViewport);
      this.resizeObserver.observe(this.viewportRef.current);
    }

    window.addEventListener('resize', this.measureViewport);
    this.measureViewport();
  }

  componentDidUpdate(prevProps) {
    if (prevProps.adjustScreen !== this.props.adjustScreen) {
      this.measureViewport();
    }
  }

  componentWillUnmount() {
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.measureViewport);
  }

  measureViewport = () => {
    const viewport = this.viewportRef.current;

    if (!viewport) return;

    const width = viewport.clientWidth;
    const height = viewport.clientHeight;

    this.setState(state =>
      state.ready && state.width === width && state.height === height ? null : { width, height, ready: true },
    );
  };

  handleLayoutChange = layout => {
    // 使用网格补齐默认布局、压紧隐藏组件空位后的实际行数。
    const rows = getRowCount(layout);

    this.setState(state => (state.rows === rows ? null : { rows }));
    this.props.onLayoutChange?.(layout);
  };

  render() {
    const { adjustScreen, rowHeight = 40, margin = [10, 10], containerPadding, ...props } = this.props;
    const { width, height, rows, ready } = this.state;
    const fitHeight = adjustScreen && height > 0 && rows > 0;
    const padding = containerPadding || margin;
    // 最小行高加间距仍超出视口时，同步压缩纵向间距和留白，允许小于 1px 的行高。
    const minHeight = rows + (rows - 1) * margin[1] + padding[1] * 2;
    const spacingScale = fitHeight ? Math.min(1, height / minHeight) : 1;
    const fittedMargin = spacingScale < 1 ? [margin[0], margin[1] * spacingScale] : margin;
    const fittedPadding = spacingScale < 1 ? [padding[0], padding[1] * spacingScale] : containerPadding;
    const paddingY = (fittedPadding || fittedMargin)[1];
    const fittedRowHeight = fitHeight ? (height - paddingY * 2 - (rows - 1) * fittedMargin[1]) / rows : rowHeight;

    return (
      <div ref={this.viewportRef} style={viewportStyle}>
        {ready && (
          <GridLayout
            {...props}
            width={width}
            rowHeight={fittedRowHeight}
            margin={fittedMargin}
            containerPadding={fittedPadding}
            onLayoutChange={this.handleLayoutChange}
          />
        )}
      </div>
    );
  }
}
