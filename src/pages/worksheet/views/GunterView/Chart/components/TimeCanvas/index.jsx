import React, { Component, createRef } from 'react';
import { connect } from 'react-redux';
import _ from 'lodash';
import { GUNTER_ROW_HEIGHT, GUNTER_SCROLL_BOTTOM_MARGIN } from 'worksheet/views/GunterView/virtual';
import {
  CANVAS_TILE_HEIGHT,
  drawTimeGridCanvases,
  getCanvasChunks,
  getPeriodListWidth,
  getTodayLeft,
} from './canvasGrid';

let TimeCanvas = class TimeCanvas extends Component {
  constructor(props) {
    super(props);
    this.$ref = createRef(null);
    this.canvasRefs = {};
    this.canvasRefHandlers = {};
    this.debounceUpdateCanvas = _.debounce(this.updateCanvas, 500);
    this.debounceDrawCanvas = _.debounce(() => this.drawCanvas(), 100);
  }

  componentDidUpdate(prevProps) {
    if (prevProps !== this.props) {
      const shouldUpdateHeight =
        !_.isEqual(this.props.grouping, prevProps.grouping) ||
        this.props.withoutArrangementVisible !== prevProps.withoutArrangementVisible;
      const shouldDrawCanvas =
        shouldUpdateHeight ||
        this.props.periodList !== prevProps.periodList ||
        this.props.periodType !== prevProps.periodType ||
        this.props.viewConfig !== prevProps.viewConfig;

      if (shouldUpdateHeight) {
        this.updateCanvas(null, this.props);
        setTimeout(() => {
          const { chartScroll, groupingScroll } = this.props;
          chartScroll && chartScroll.refresh && chartScroll.refresh();
          groupingScroll && groupingScroll.refresh && groupingScroll.refresh();

          chartScroll && chartScroll._execEvent && chartScroll._execEvent('scroll');
        }, 0);
      } else if (shouldDrawCanvas) {
        this.drawCanvas(this.props);
      }
    }
  }

  componentDidMount() {
    this.updateCanvas();
    window.addEventListener('resize', this.debounceUpdateCanvas);

    if (window.MutationObserver) {
      this.themeObserver = new window.MutationObserver(this.debounceDrawCanvas);
      this.themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'style', 'data-theme'],
      });
      this.themeObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['class', 'style', 'data-theme'],
      });
    }
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.debounceUpdateCanvas);
    this.debounceUpdateCanvas.cancel && this.debounceUpdateCanvas.cancel();
    this.debounceDrawCanvas.cancel && this.debounceDrawCanvas.cancel();
    this.themeObserver && this.themeObserver.disconnect();
  }

  getCanvasRefHandler = key => {
    if (!this.canvasRefHandlers[key]) {
      this.canvasRefHandlers[key] = el => {
        if (el) {
          this.canvasRefs[key] = el;
        } else {
          delete this.canvasRefs[key];
        }
      };
    }

    return this.canvasRefHandlers[key];
  };

  updateHeight = (event, props) => {
    const { grouping = [], chartScroll, groupingScroll, base } = props || this.props;
    const gunterChartWrapperEl = document.querySelector(`.gunterView-${base.viewId} .gunterChartWrapper`);
    const gunterGroupingScrollerEl = document.querySelector(`.gunterView-${base.viewId} .gunterGroupingScroller`);
    const height = Math.max(
      0,
      document.body.clientHeight - (gunterChartWrapperEl ? gunterChartWrapperEl.getBoundingClientRect().top : 0),
    );
    const maxHeight = grouping.length ? grouping[grouping.length - 1].openCount * GUNTER_ROW_HEIGHT : 0;
    const isScroll = maxHeight >= height;
    if (!this.$ref.current) return;
    this.$ref.current.style.height = `${isScroll ? maxHeight + GUNTER_SCROLL_BOTTOM_MARGIN : height}px`;

    if (gunterGroupingScrollerEl) {
      if (isScroll) {
        gunterGroupingScrollerEl.classList.add('gunterGroupingLastMarginBottom');
      } else {
        gunterGroupingScrollerEl.classList.remove('gunterGroupingLastMarginBottom');
      }
    }

    if (event) {
      chartScroll && chartScroll.refresh && chartScroll.refresh();
      groupingScroll && groupingScroll.refresh && groupingScroll.refresh();
    }
  };

  updateCanvas = (event, props) => {
    this.updateHeight(event, props);
    this.drawCanvas(props);
  };

  drawCanvas = props => {
    const wrapper = this.$ref.current;
    const { periodType, periodList = [], viewConfig } = props || this.props;

    if (!wrapper) return;

    drawTimeGridCanvases({
      wrapper,
      canvasRefs: this.canvasRefs,
      periodType,
      periodList,
      viewConfig,
    });
  };

  render() {
    const { periodList } = this.props;
    const width = getPeriodListWidth(periodList);
    const chunks = getCanvasChunks(width);
    const todayLeft = getTodayLeft(periodList);

    return (
      <div className="timeCanvasWrapper" ref={this.$ref} style={{ width }}>
        <div className="timeCanvasLayer">
          {chunks.map(item => (
            <canvas
              key={item.key}
              ref={this.getCanvasRefHandler(item.key)}
              className="timeCanvasChunk"
              width={Math.ceil(item.width * item.pixelRatio)}
              height={Math.ceil(CANVAS_TILE_HEIGHT * item.pixelRatio)}
              style={{
                left: item.left,
                width: item.width,
              }}
            />
          ))}
        </div>
        {Number.isFinite(todayLeft) && (
          <div
            className="today"
            style={{
              left: todayLeft,
            }}
          />
        )}
      </div>
    );
  }
};
TimeCanvas = connect(state => ({
  ..._.pick(state.sheet.gunterView, [
    'grouping',
    'periodList',
    'periodType',
    'viewConfig',
    'withoutArrangementVisible',
    'chartScroll',
    'groupingScroll',
  ]),
  ..._.pick(state.sheet, ['base']),
}))(TimeCanvas);
export default TimeCanvas;
