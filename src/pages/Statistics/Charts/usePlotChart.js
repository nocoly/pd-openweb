import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import _ from 'lodash';
import bindLegendPageIcons from './legendPageIcons';
import loadG2Plot from './loadG2Plot';

const plotPropKeys = [
  'reportData',
  'customPageConfig',
  'themeColor',
  'projectId',
  'linkageMatch',
  'isThumbnail',
  'layoutType',
  'isMobile',
  'direction',
  'mobileCount',
  'data',
  'yAxis',
  'controlMinAndMax',
  'color',
  'isDark',
];

const getElementSize = element => ({ width: element.clientWidth, height: element.clientHeight });

// definition 在组件外定义；配置计算只接收 props、尺寸和已加载的图表库。
export default function usePlotChart(props, definition, onElementClick, revision = 0) {
  const chartEl = useRef(null);
  const runtimeRef = useRef(null);
  const committedRef = useRef(null);

  useLayoutEffect(() => {
    committedRef.current = { props, onElementClick, revision };
  }, [props, onElementClick, revision]);

  const syncChart = useCallback(() => {
    const runtime = runtimeRef.current;
    const element = chartEl.current;
    if (!runtime || !element) return;

    const { props: currentProps, revision: currentRevision } = committedRef.current;
    const size = (definition.getSize || getElementSize)(element);
    if (definition.sizeSensitive && (!size.width || !size.height)) return;

    const changed = plotPropKeys
      .concat(definition.optionPropKeys || [])
      .some(key => !_.isEqual(runtime.props?.[key], currentProps[key]));
    const sizeChanged = definition.sizeSensitive && !_.isEqual(runtime.size, size);
    if (runtime.chart && !changed && !sizeChanged && runtime.revision === currentRevision) return;

    const type = definition.getType(currentProps);
    const mode = definition.getMode?.(currentProps);
    const options = definition.getOptions(currentProps, { ...size, library: runtime.library });

    if (!runtime.chart || runtime.type !== type || !_.isEqual(runtime.mode, mode)) {
      runtime.chart?.destroy();
      runtime.chart = null;
      definition.prepare?.(runtime.library);
      const Chart = runtime.library[type];
      // 移动端全屏容器会旋转 90°，图例等点击事件需使用变换前的画布坐标。
      const chart = new Chart(element, { ...options, supportCSSTransform: true });
      runtime.chart = chart;
      bindLegendPageIcons(chart, element);
      chart.on('element:click', event => committedRef.current.onElementClick?.(event, chart.options));
      if (definition.beforeRender) chart.on('beforerender', () => definition.beforeRender(chart));
      chart.render();
    } else {
      const resize =
        options.autoFit === false &&
        (runtime.chart.options.width !== options.width || runtime.chart.options.height !== options.height);
      runtime.chart.update(options);
      // 固定尺寸的环形进度图、水波图不走 G2Plot 的自动尺寸监听。
      if (resize) runtime.chart.changeSize(options.width, options.height);
    }

    runtime.props = currentProps;
    runtime.size = size;
    runtime.revision = currentRevision;
    runtime.type = type;
    runtime.mode = mode;
  }, [definition]);

  useEffect(() => {
    let active = true;
    loadG2Plot().then(library => {
      if (!active) return;
      runtimeRef.current = { library, chart: null };
      syncChart();
    });

    const element = chartEl.current;
    const sizeTarget = definition.getSizeTarget?.(element) || element;
    const observer = definition.sizeSensitive ? new ResizeObserver(syncChart) : null;
    if (element) observer?.observe(element);
    if (sizeTarget && sizeTarget !== element) observer?.observe(sizeTarget);

    return () => {
      active = false;
      observer?.disconnect();
      runtimeRef.current?.chart?.destroy();
      runtimeRef.current = null;
    };
  }, [definition, syncChart]);

  // 父组件重新组装等价 props 时保留实例；数据、样式和联动提交才更新配置。
  useEffect(() => {
    syncChart();
  });

  return chartEl;
}
