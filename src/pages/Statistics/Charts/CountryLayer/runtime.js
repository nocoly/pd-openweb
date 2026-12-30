import _ from 'lodash';
import reportRequestAjax from '../../api/report';
import { version } from '../../common/reportConfigUtils';
import { fillValueMap } from '../../common/reportDataUtils';
import { getColorLevels, getCountryOptions, getDotLayerOptions } from './options';
import { formatCountryData, getCountryInteractions, getDrillDownPlan, isCountryUnsupported } from './transform';

export const loadCountryLayer = () => import('@antv/l7plot');
const getInputs = props => ({
  ..._.pick(props, ['themeColor', 'projectId', 'customPageConfig', 'isThumbnail', 'filtersGroup']),
  reportData: {
    ...props.reportData,
    country: _.omit(props.reportData.country, ['drillFilterCode', 'drillParticleSizeType']),
  },
});

export function createCountryLayer(element, initialProps, library, emit) {
  const Choropleth = library.Choropleth?.default || library.default?.Choropleth || library.Choropleth;
  const DotLayer = library.DotLayer?.default || library.default?.DotLayer || library.DotLayer;
  let props = initialProps;
  let chart;
  let dotLayer;
  let frames = [];
  let colors = [];
  let palette;
  let request;
  let revision = 0;
  let destroyed = false;
  let ready = false;
  let loading = false;
  let error = false;
  let disposeChart = _.noop;
  const currentFrame = () => frames[frames.length - 1];
  const navigation = () => ({
    path: currentFrame()?.path || [],
    drillDownCode: currentFrame()?.code || null,
    loading,
    error,
  });
  const notify = () => emit({ type: 'navigation', navigation: navigation() });

  const cancelRequest = () => {
    revision++;
    request?.abort?.();
    request = null;
    loading = false;
  };

  const syncReport = frame => {
    if (props.isThumbnail && !frame.code) {
      props.closeCurrentReport();
    } else {
      props.changeCurrentReport({
        country: {
          ...props.reportData.country,
          drillFilterCode: frame.code || '',
          drillParticleSizeType: frame.particleSizeType,
        },
      });
    }

    if (props.base?.sheetVisible) {
      props.changeBase({ reportSingleCacheId: null, apkId: null, match: null });
      props.getTableData();
    }
  };

  const updateDots = frame => {
    dotLayer?.changeData(getDotLayerOptions(frame, colors[0]).source);
  };

  const render = () => {
    cancelRequest();
    disposeChart();
    frames = [];
    error = false;
    if (isCountryUnsupported(props.reportData)) {
      notify();
      return;
    }

    const options = getCountryOptions(props, () => palette);
    colors = options.colors;
    palette = options.palette;
    frames = [
      {
        data: options.data,
        locationMap: props.reportData.locationMap || {},
        view: options.config.viewLevel,
        palette,
        path: [],
        code: null,
        particleSizeType: props.reportData.country.particleSizeType,
      },
    ];
    const current = new Choropleth(element, options.config);
    let clickBound = false;
    chart = current;
    const handleClick = event => {
      if (!destroyed && chart === current && ready && !loading) emit({ type: 'select', event });
    };

    const handleLoaded = () => {
      if (destroyed || chart !== current) return;
      ready = true;
      current.on('fillAreaLayer:click', handleClick);
      clickBound = true;
      if (options.config.dotLayerConfig) {
        dotLayer = new DotLayer(options.config.dotLayerConfig);
        current.addLayer(dotLayer);
      }
    };

    current.on('loaded', handleLoaded);
    const observer = new ResizeObserver(() => {
      if (ready && chart === current) current.getScene().map.resize();
    });
    observer.observe(element);
    disposeChart = () => {
      ready = false;
      observer.disconnect();
      current.off('loaded', handleLoaded);
      // 地理数据异步加载前图层不存在，只解绑实际注册过的图层事件。
      if (clickBound) {
        current.off('fillAreaLayer:click', handleClick);
        clickBound = false;
      }

      if (chart === current) chart = null;
      dotLayer = null;
      current.destroy();
      disposeChart = _.noop;
    };

    notify();
  };

  const changeFrame = async (frame, nextFrames, currentRevision) => {
    const current = chart;
    palette = frame.palette;
    // changeView 是 L7Plot 的公开 Promise API；层级历史由 frames 保存。
    const changed = await current.changeView(frame.view, { source: { data: frame.data } });
    if (destroyed || revision !== currentRevision || current !== chart) return;
    if (!changed) throw new Error('No geographic data');
    frames = nextFrames;
    updateDots(frame);
    syncReport(frame);
  };

  const finish = currentRevision => {
    if (destroyed || revision !== currentRevision) return;
    request = null;
    loading = false;
    palette = currentFrame()?.palette;
    notify();
  };

  const drillDown = async code => {
    if (!ready || loading || !getCountryInteractions(props, navigation()).dataDrill) return;
    const plan = getDrillDownPlan(props.reportData, currentFrame(), code);
    if (!plan) return;
    const currentRevision = ++revision;
    loading = true;
    error = false;
    notify();
    try {
      request = reportRequestAjax.getData({
        reportId: props.reportData.reportId || props.base?.report?.id,
        version,
        filterCode: code,
        particleSizeType: plan.particleSizeType,
        filters: props.filtersGroup ? [props.filtersGroup] : undefined,
      });
      const result = await request;
      if (destroyed || revision !== currentRevision) return;
      if (!(result.status > 0)) throw new Error('Failed to load drill data');
      const data = formatCountryData(fillValueMap(result).map);
      const frame = {
        ...plan,
        data,
        code,
        locationMap: result.locationMap || {},
        palette: getColorLevels(props.reportData, data, colors[0]),
      };
      await changeFrame(frame, [...frames, frame], currentRevision);
    } catch {
      if (!destroyed && revision === currentRevision) error = true;
    } finally {
      finish(currentRevision);
    }
  };

  const drillUp = async index => {
    if (!ready || loading || frames.length < 2) return;
    const targetIndex = index === 0 ? 0 : frames.findIndex(frame => frame.path.length === index + 1);
    if (targetIndex < 0 || targetIndex >= frames.length - 1) return;
    const currentRevision = ++revision;
    loading = true;
    error = false;
    notify();
    try {
      await changeFrame(frames[targetIndex], frames.slice(0, targetIndex + 1), currentRevision);
    } catch {
      if (!destroyed && revision === currentRevision) error = true;
    } finally {
      finish(currentRevision);
    }
  };

  render();
  return {
    update(nextProps) {
      const changed = !_.isEqual(getInputs(props), getInputs(nextProps));
      const hadDrill = frames.length > 1 || loading;
      props = nextProps;
      if (!destroyed && changed) {
        render();
        if (hadDrill && currentFrame()) syncReport(currentFrame());
      }
    },
    drillDown,
    drillUp,
    zoomIn: () => ready && chart?.zoomIn(),
    zoomOut: () => ready && chart?.zoomOut(),
    reset() {
      if (destroyed) return;
      const hadDrill = frames.length > 1 || loading;
      render();
      if (hadDrill && currentFrame()) syncReport(currentFrame());
    },
    destroy() {
      destroyed = true;
      cancelRequest();
      disposeChart();
    },
  };
}
