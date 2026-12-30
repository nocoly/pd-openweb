import React, { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CountryLayer } from './CountryLayer';
import useMapChart from './useMapChart';
import WorldMap from './WorldMap';

window.IS_REACT_ACT_ENVIRONMENT = true;
window.safeParse = value => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const runtimeErrors = [];
window.addEventListener('error', event => runtimeErrors.push(event.message));
window.addEventListener('unhandledrejection', event => runtimeErrors.push(String(event.reason)));
const observers = [];
window.ResizeObserver = class {
  constructor() {
    observers.push(this);
  }
  observe() {}
  disconnect() {
    this.disconnected = true;
  }
};
const instances = [];
class Events {
  handlers = new Map();
  on(name, handler) {
    this.handlers.set(name, handler);
    return this;
  }
  off(name, handler) {
    if (this.handlers.get(name) === handler) this.handlers.delete(name);
  }
  emit(name, data) {
    this.handlers.get(name)?.(data);
  }
}
class Layer extends Events {
  source(data) {
    this.data = data;
    return this;
  }
  changeData(data) {
    this.data = data;
  }
}
for (const method of ['shape', 'size', 'color', 'active', 'style'])
  Layer.prototype[method] = function () {
    return this;
  };

class Scene extends Events {
  layers = [];
  destroys = 0;
  zoom = 1;
  map = { resize() {} };
  constructor(options) {
    super();
    this.options = options;
    instances.push(this);
  }
  addLayer(layer) {
    this.layers.push(layer);
  }
  addPopup(popup) {
    this.popup = popup;
  }
  zoomIn() {
    this.zoom++;
  }
  zoomOut() {
    this.zoom--;
  }
  setZoom(value) {
    this.zoom = value;
  }
  destroy() {
    this.destroys++;
  }
  getScene() {
    return this;
  }
}
class Choropleth extends Scene {
  constructor(element, options) {
    super(options);
    this.element = element;
  }
  async changeView(view, config) {
    this.view = view;
    this.data = config.source.data;
    return { viewLevel: view };
  }
}
window.mapTest = {
  Scene,
  Layer,
  Choropleth,
  Popup: class {
    constructor(options) {
      this.options = options;
    }
  },
};
const metric = { controlId: 'amount', magnitude: 1, ydot: 0, suffix: '', emptyShowType: 1 };
const world = {
  appId: 'sheet',
  reportId: 'report',
  name: '地图',
  reportType: 15,
  xaxes: { controlId: 'area', cid: 'area-2', controlName: '地区', controlType: 19 },
  split: {},
  yaxisList: [metric],
  map: [{ c_id: 'amount', value: [{ x: 'a', v: 100 }] }],
  valueMap: { area: { a: '江苏' } },
  locationMap: { a: '120,31' },
  style: {},
  displaySetup: { showRowList: true, showTotal: true },
  summary: { sum: 100 },
};
const country = {
  ...world,
  reportType: 14,
  country: { particleSizeType: 1 },
  sorts: [],
  xaxes: { ...world.xaxes, cid: 'area-1' },
  map: [{ code: '320000', name: '江苏', value: 100 }],
  locationMap: { 320000: '120,31' },
  style: { isDrillDownLayer: true },
  displaySetup: { showRowList: true, showChartType: 2 },
};

const deferred = () => {
  let resolve;
  const promise = new Promise(done => {
    resolve = done;
  });

  promise.abort = () => {
    promise.aborted = true;
  };

  return { promise, resolve };
};

const countryEvent = { feature: { properties: country.map[0] }, x: 120, y: 40 };

async function run() {
  let checks = 0;

  const check = (condition, message) => {
    checks++;
    if (!condition) throw new Error(message);
  };

  const container = document.getElementById('root');
  const root = createRoot(container);
  const render = component => act(async () => root.render(component));
  const last = () => instances.at(-1);

  const loaded = async () => {
    const chart = last();
    await act(async () => {
      chart.loaded = true;
      chart.emit('loaded');
    });
    return chart;
  };

  const select = key => act(async () => container.querySelector(`[data-action="${key}"]`).click());

  const checkZoomLayout = () => {
    const add = container.querySelector('[data-icon="add"]');
    const reset = container.querySelector('[data-icon="gps_fixed"]');
    const minus = container.querySelector('[data-icon="minus"]');
    const style = getComputedStyle(add.parentElement);
    check(style.display === 'flex' && style.flexDirection === 'column', '全局卡片样式下缩放控件仍纵向排列');
    check(
      add.getBoundingClientRect().top < reset.getBoundingClientRect().top &&
        reset.getBoundingClientRect().top < minus.getBoundingClientRect().top,
      '缩放按钮从上到下显示',
    );
  };

  // 使用真实 React StrictMode 验证公共 Hook 的异步加载、最新 props 和卸载清理。
  const loads = [];
  const created = [];
  const definition = {
    load: () => {
      const task = deferred();
      loads.push(task);
      return task.promise;
    },
    create: (element, props) => {
      const instance = {
        props,
        destroys: 0,
        update(next) {
          this.props = next;
        },
        destroy() {
          this.destroys++;
        },
      };
      created.push(instance);
      return instance;
    },
  };

  const noop = () => {};

  function Probe(props) {
    const { chartEl } = useMapChart(props, definition, noop);
    return <div ref={chartEl} />;
  }

  await render(
    <StrictMode>
      <Probe value={1} />
    </StrictMode>,
  );
  check(loads.length === 2, 'StrictMode 重建 effect');
  await act(async () => loads[0].resolve({}));
  check(created.length === 0, '已清理的加载不创建实例');
  await render(
    <StrictMode>
      <Probe value={2} />
    </StrictMode>,
  );
  await act(async () => loads[1].resolve({}));
  check(created.length === 1 && created[0].props.value === 2, '加载期间 props 更新生效');
  await render(null);
  check(created[0].destroys === 1, '有效实例恰好清理一次');
  await render(<Probe value={3} />);
  await render(null);
  await act(async () => loads[2].resolve({}));
  check(created.length === 1, '卸载后加载完成不创建实例');

  for (const isMobile of [false, true]) {
    let opened, requested, linked;
    let props = {
      reportData: world,
      isMobile,
      isThumbnail: true,
      isViewOriginalData: true,
      isLinkageData: false,
      onOpenChartDialog: data => {
        opened = data;
      },
      requestOriginalData: data => {
        requested = data;
      },
      onUpdateLinkageFiltersGroup: data => {
        linked = data;
      },
    };
    await render(<WorldMap {...props} />);
    const chart = await loaded();
    checkZoomLayout();
    const point = chart.layers[0];
    const click = () => point.emit('click', { feature: point.data.features[0], x: 120, y: 40 });
    check(container.querySelector('.count').textContent === '100', '汇总值正确');
    await act(async () => click());
    check(opened.match['area-2'] === 'a', '缩略图原始数据入口保留原始值');
    props = { ...props, isThumbnail: false };
    await render(<WorldMap {...props} />);
    const detail = await loaded();
    const detailClick = () =>
      detail.layers[0].emit('click', { feature: detail.layers[0].data.features[0], x: 120, y: 40 });
    await act(async () => detailClick());
    check(requested.match['area-2'] === 'a', '详情图直接请求原始数据');
    props = { ...props, isLinkageData: true };
    await render(<WorldMap {...props} />);
    check(last() === detail, '权限变化保留地图实例');
    await act(async () => detailClick());
    check(container.querySelector('[data-menu-open="true"]'), '双权限展示菜单');
    check(container.querySelector('.Absolute').style.left === `${isMobile ? 20 : 120}px`, '双端菜单坐标正确');
    await select('autoLinkage');
    check(linked.value === 'a' && linked.filters[0].values[0] === 'a', '联动参数正确');
    await act(async () => detailClick());
    props = { ...props, isViewOriginalData: false, isLinkageData: false };
    await render(<WorldMap {...props} />);
    check(!container.querySelector('[data-menu-open="true"]'), '撤回权限关闭菜单');
    opened = requested = linked = null;
    await act(async () => detailClick());
    check(!opened && !requested && !linked, '旧地图事件使用最新权限');
    props = { ...props, reportData: { ...world, map: [], summary: { sum: 0 } } };
    await render(<WorldMap {...props} />);
    const empty = await loaded();
    check(detail.destroys === 1 && empty.layers[0].data.features.length === 0, '数据更新清理旧实例并显示空数据');
    check(container.querySelector('.count').textContent === '0', '空数据汇总显示零');
    await act(async () => container.querySelector('[data-icon="add"]').click());
    check(empty.zoom === 2, '缩放控件调用实例');
    await act(async () => container.querySelector('[data-icon="gps_fixed"]').click());
    check(empty.zoom === 1, '完整显示恢复缩放');
    await render(null);
    check(empty.destroys === 1 && !empty.layers[0].handlers.has('click'), '卸载清理实例与事件');
  }

  let pending,
    requests = 0,
    opened,
    linked;
  const reports = [];
  let closedReports = 0;

  window.mapTest.request = () => {
    requests++;
    pending = deferred();
    return pending.promise;
  };

  let props = {
    reportData: country,
    base: { sheetVisible: true },
    isThumbnail: true,
    isMobile: true,
    isViewOriginalData: true,
    isLinkageData: true,
    onOpenChartDialog: data => {
      opened = data;
    },
    onUpdateLinkageFiltersGroup: data => {
      linked = data;
    },
    changeCurrentReport: data => {
      reports.push(data);
    },
    closeCurrentReport: () => {
      closedReports++;
    },
    changeBase: noop,
    getTableData: noop,
  };
  await render(<CountryLayer {...props} />);
  const chart = await loaded();
  checkZoomLayout();
  const clickCountry = () => chart.emit('fillAreaLayer:click', countryEvent);
  await act(async () => clickCountry());
  check(container.querySelectorAll('[data-action]').length === 3, '行政区划图提供原始数据、联动、钻取');
  await select('viewOriginalData');
  check(opened.match['area-1'] === '320000', '行政区划原始数据筛选正确');
  await act(async () => clickCountry());
  await select('autoLinkage');
  check(linked.filters[0].values[0] === '320000', '行政区划联动筛选正确');
  props = { ...props, isViewOriginalData: false, isLinkageData: false };
  await render(<CountryLayer {...props} />);
  await act(async () => clickCountry());
  check(container.querySelectorAll('[data-action]').length === 1, '仅钻取权限仍可打开菜单');
  await select('dataDrill');
  check(requests === 1 && container.textContent.includes('loading'), '钻取发起请求并显示加载状态');
  check(container.querySelector('[data-action="dataDrill"] [data-loading]'), 'loading 显示在数据钻取菜单项内');
  check(container.querySelector('[data-action="dataDrill"]').disabled, '加载期间禁用重复钻取');
  await select('dataDrill');
  check(requests === 1, '重复点击不重复请求');
  await act(async () => clickCountry());
  check(container.querySelector('[data-action="dataDrill"] [data-loading]'), '请求中点击地图保留原菜单加载状态');
  const response = { status: 1, map: [{ code: '320100', name: '南京', value: 30 }], locationMap: { 320100: '118,32' } };
  await act(async () => pending.resolve(response));
  check(
    !container.querySelector('[data-menu-open="true"]') && !container.querySelector('[data-loading]'),
    '钻取完成关闭菜单并移除 loading',
  );
  check(chart.view.level === 'province' && chart.data[0].code === '320100', '钻取切换地图与数据');
  check(
    container.querySelectorAll('.item').length === 2 && reports.at(-1).country.drillFilterCode === '320000',
    '钻取路径与表格筛选同步',
  );
  const [parentPath, currentPath] = container.querySelectorAll('.item');
  check(getComputedStyle(parentPath.parentElement).display === 'flex', '钻取路径采用 Flex 布局');
  check(
    parentPath.getBoundingClientRect().top === currentPath.getBoundingClientRect().top &&
      parentPath.getBoundingClientRect().right < currentPath.getBoundingClientRect().left,
    '钻取路径在同一行从左到右显示',
  );
  await act(async () => container.querySelector('.item').click());
  check(chart.view.level === 'country' && chart.data[0].code === '320000', '上卷恢复根层数据');
  check(!container.querySelector('.item') && closedReports === 1, '缩略图上卷清理路径和当前报表筛选');
  props = { ...props, isViewOriginalData: true, isLinkageData: true };
  await render(<CountryLayer {...props} />);
  await act(async () => clickCountry());
  await select('dataDrill');
  const loadingItems = [...container.querySelectorAll('[data-action]')];
  check(loadingItems.length === 3 && loadingItems.every(item => item.disabled), '加载时保留菜单顺序并禁用其他操作');
  await act(async () => pending.resolve({ status: 0 }));
  check(
    !container.querySelector('[data-menu-open="true"]') && !container.querySelector('[data-loading]'),
    '请求失败也清理菜单和 loading',
  );
  await act(async () => clickCountry());
  await select('dataDrill');
  const reportCount = reports.length;
  await render(null);
  check(pending.promise.aborted && chart.destroys === 1, '卸载取消请求并清理地图');
  await act(async () => pending.resolve(response));
  check(reports.length === reportCount, '卸载后的响应不更新筛选');

  await render(<CountryLayer {...props} reportData={{ ...country, country: { filterCode: '910000' } }} />);
  check(container.textContent.includes('海外地区暂不支持'), '不支持的地区保持提示');
  check(last() === chart, '不支持的地区不创建地图实例');
  await act(async () => root.unmount());
  check(
    instances.every(instance => instance.destroys === 1),
    '所有实例恰好销毁一次',
  );
  check(
    observers.every(observer => observer.disconnected),
    '所有 ResizeObserver 已断开',
  );
  check(runtimeErrors.length === 0, `浏览器无未捕获错误：${runtimeErrors.join('; ')}`);
  return { checks };
}

run().then(
  result => fetch('/result', { method: 'POST', body: JSON.stringify(result) }),
  error => fetch('/result', { method: 'POST', body: JSON.stringify({ error: error.stack }) }),
);
