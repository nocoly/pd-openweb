import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import sankeyPanelGenerator from '../../components/ChartStyle/components/SankeyConfig';
import SankeyChart from './index';

window.IS_REACT_ACT_ENVIRONMENT = true;
window.sankeyInstances = [];
const errors = [];
window.addEventListener('error', event => errors.push(event.message));
window.addEventListener('unhandledrejection', event => errors.push(String(event.reason)));
const style = document.createElement('style');
style.textContent =
  ':root { --color-text-primary: #333; --color-primary: #1677ff; --color-text-inverse: #fff; } .chartWrapper { min-height: 0; min-width: 0; } .Absolute { position: absolute; }';
document.head.append(style);
const host = document.getElementById('root');
host.style.cssText = 'height:600px;width:900px;display:flex';
const root = createRoot(host);
let checks = 0;

const check = (value, message) => {
  checks++;
  if (!value) throw new Error(message);
};

const wait = () => new Promise(resolve => setTimeout(resolve, 80));
const lastChart = () => window.sankeyInstances.at(-1);

async function checkEdgeHover(chart, edgeIndex, normalOpacity) {
  const element = chart.chart.views.find(view => view.id === 'edges').geometries[0].elements[edgeIndex];
  const canvas = chart.chart.getCanvas();
  const nativeCanvas = canvas.get('el');
  const ratio = canvas.getPixelRatio();
  const bounds = element.shape.getCanvasBBox();
  const x = (bounds.minX + bounds.maxX) / 2;
  const y = (bounds.minY + bounds.maxY) / 2;
  const rect = nativeCanvas.getBoundingClientRect();
  const getAlpha = () =>
    nativeCanvas.getContext('2d').getImageData(Math.floor(x * ratio), Math.floor(y * ratio), 1, 1).data[3];
  const settle = () => act(async () => new Promise(resolve => setTimeout(resolve, 400)));

  await settle();
  check(Math.abs(getAlpha() - normalOpacity * 255) <= 1, '连线正常透明度保留联动选中状态');
  nativeCanvas.dispatchEvent(
    new MouseEvent('mousemove', { clientX: rect.left + x, clientY: rect.top + y, bubbles: true }),
  );
  await settle();
  check(Math.abs(getAlpha() - 0.8 * 255) <= 1, '鼠标悬停后连线实际填充加深到 80%');
  nativeCanvas.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
  await settle();
  check(Math.abs(getAlpha() - normalOpacity * 255) <= 1, '鼠标移出后恢复连线原有透明度');
}

const report = {
  reportType: 20,
  appId: 'sheet',
  reportId: 'sankey',
  name: '客户流向',
  levels: [
    { controlId: 'source', cid: 'source', controlType: 11, controlName: '来源' },
    { controlId: 'stage', cid: 'stage', controlType: 11, controlName: '阶段', xaxisEmpty: true, xaxisEmptyType: 1 },
    { controlId: 'result', cid: 'result', controlType: 11, controlName: '结果' },
  ],
  nodeOrder: [
    ['same', 'b'],
    ['same', ''],
    ['won', 'lost'],
  ],
  valueMap: { source: { same: '官网', b: '广告' }, stage: { same: '试用' }, result: { won: '赢单', lost: '输单' } },
  links: [
    { level: 0, source: 'same', target: 'same', value: 100 },
    { level: 0, source: 'b', target: '', value: 40 },
    { level: 1, source: 'same', target: 'won', value: 80 },
    { level: 1, source: '', target: 'lost', value: 20 },
  ],
  displaySetup: { showNumber: true, showRowList: true, showTotal: true },
  yaxisList: [
    { controlId: 'amount', controlName: '金额', magnitude: 1, ydot: 0, dot: 0, suffix: '', emptyShowType: 1 },
  ],
  summary: { name: '总计', sum: 140 },
  style: {},
};

async function run() {
  for (const isMobile of [false, true]) {
    host.style.width = isMobile ? '375px' : '900px';
    let linked;
    let opened;
    let props = {
      reportData: structuredClone(report),
      isMobile,
      isLinkageData: true,
      isViewOriginalData: false,
      isThumbnail: isMobile,
      onUpdateLinkageFiltersGroup: value => {
        linked = value;
      },
      requestOriginalData: value => {
        opened = value;
      },
      onOpenChartDialog: value => {
        opened = value;
      },
    };

    const render = async () => {
      await act(async () => {
        root.render(<SankeyChart {...props} />);
        await wait();
      });
      await act(wait);
    };

    await render();
    const chart = lastChart();
    const nodes = chart.chart.views.find(view => view.id === 'nodes').getData();
    const edges = chart.chart.views.find(view => view.id === 'edges').getData();
    check(nodes.length === 6 && edges.length === 4, 'actual G2Plot should render all nodes and edges');
    check(
      nodes.every(node => [...node.x, ...node.y].every(Number.isFinite)),
      'layout coordinates must be finite',
    );
    const middle = nodes.find(node => node.level === 1 && node.originalValue === 'same');
    check(middle.layoutValue === 100, 'middle node uses max(inflow, outflow)');
    check(nodes[0].name !== middle.name, 'same raw values in different levels remain distinct');
    check(host.textContent.includes('来源') && host.textContent.includes('结果'), 'category labels render');
    check(chart.options.nodeWidthRatio === 0.008 && chart.options.nodePaddingRatio === 0.01, 'default ratios');
    await act(async () => chart.emit('element:click', { data: { data: middle }, gEvent: { x: 20, y: 20 } }));
    check(linked.filters.length === 1 && linked.filters[0].values[0] === 'same', 'node linkage uses raw value');
    await act(async () => chart.emit('element:click', { data: { data: edges[0] }, gEvent: { x: 20, y: 20 } }));
    check(linked.filters.length === 2 && linked.filters[1].controlId === 'stage', 'edge linkage includes both levels');
    check(!opened, 'original data requires permission');
    const numericNodes = chart.chart.views.find(view => view.id === 'nodes').geometries[0].elements;
    check(numericNodes.length === 6, 'real polygon geometry contains six nodes');
    const nodesView = chart.chart.views.find(view => view.id === 'nodes');
    // 默认 wave-in 动画会裁剪命中区域，动画结束后再验证悬浮提示。
    await act(async () => new Promise(resolve => setTimeout(resolve, 1100)));
    await checkEdgeHover(chart, 0, 0.3);
    await act(async () => {
      chart.chart.showTooltip(
        nodesView.getCoordinate().convert({
          x: 0.75,
          y: 0.15,
        }),
      );
      await wait();
    });
    const tooltip = host.querySelector('.g2-tooltip');
    check(tooltip?.querySelector('.g2-tooltip-list-item'), 'hover uses the built-in tooltip template');
    check(
      tooltip.textContent.includes('试用 → 赢单') &&
        tooltip.textContent.includes('80') &&
        !tooltip.textContent.includes('%'),
      'tooltip shows edge names and value without percentage',
    );
    const nodeTooltip = chart.options.tooltip.formatter(middle);
    check(nodeTooltip.name === '试用' && nodeTooltip.value === '100', 'node tooltip uses its layout value');
    const unsafe = chart.options.tooltip.formatter({ label: '<img src=x onerror=alert(1)>', value: 80 });
    check(unsafe.name === '&lt;img src=x onerror=alert(1)&gt;', 'default tooltip safely escapes untrusted labels');
    chart.chart.hideTooltip();

    props = { ...props, linkageMatch: { value: edges[0].selectionId } };
    await render();
    await checkEdgeHover(chart, 0, 0.3);
    await checkEdgeHover(chart, 1, 0.09);
    props = { ...props, linkageMatch: undefined };
    await render();

    props = { ...props, isViewOriginalData: true };
    await render();
    linked = null;
    await act(async () => chart.emit('element:click', { data: { data: middle }, gEvent: { x: 20, y: 20 } }));
    check(
      host.querySelector('[data-menu-open="true"]') && !linked && !opened,
      'both actions open the existing chart menu',
    );
    await act(async () => host.querySelector('[data-action="viewOriginalData"]').click());
    check(opened.match.stage === 'same' && Object.keys(opened.match).length === 1, 'node opens matching original data');
    await act(async () => chart.emit('element:click', { data: { data: edges[0] }, gEvent: {} }));
    await act(async () => host.querySelector('[data-action="autoLinkage"]').click());
    check(linked.filters.length === 2, 'menu linkage still includes both edge dimensions');
    props = { ...props, isLinkageData: false };
    await render();
    opened = null;
    await act(async () => chart.emit('element:click', { data: { data: edges[0] }, gEvent: {} }));
    check(
      opened.match.source === 'same' && opened.match.stage === 'same' && Object.keys(opened.match).length === 2,
      'edge directly opens original records when linkage is disabled',
    );
    props = {
      ...props,
      reportData: { ...props.reportData, displaySetup: { ...report.displaySetup, showRowList: false } },
    };
    await render();
    opened = null;
    await act(async () => chart.emit('element:click', { data: { data: middle }, gEvent: {} }));
    check(!opened, 'turning off original data disables record viewing');
    props = { ...props, isLinkageData: true };
    props = {
      ...props,
      reportData: {
        ...props.reportData,
        style: { sankey: { nodeWidthRatio: 0.02, nodePaddingRatio: 0.04, categoryLabelPosition: 'top' } },
      },
    };
    await render();
    check(lastChart() === chart && chart.options.nodeWidthRatio === 0.02, 'style change updates existing chart');
    const summaryBox = host.querySelector('.summaryWrap').getBoundingClientRect();
    const categoryBox = host.querySelector('[title="来源"]').getBoundingClientRect();
    const canvasBox = host.querySelector('canvas').getBoundingClientRect();
    check(summaryBox.bottom <= categoryBox.top, '类别标签在图形上方时，总计位于类别标签之上');
    check(categoryBox.bottom <= canvasBox.top, '上方类别标签位于图形之上');
    check(host.querySelectorAll('.summaryWrap').length === 1, '总计只展示一次');
    for (const position of ['top', 'bottom', null]) {
      for (const showTotal of [false, true]) {
        props = {
          ...props,
          reportData: {
            ...props.reportData,
            displaySetup: { ...props.reportData.displaySetup, showTotal },
            style: { sankey: { ...props.reportData.style.sankey, categoryLabelPosition: position } },
          },
        };
        await render();
        const summary = host.querySelector('.summaryWrap');
        const category = host.querySelector('[title="来源"]');
        const canvas = host.querySelector('canvas').getBoundingClientRect();
        check(Boolean(summary) === showTotal, '类别标签位置不影响总计开关');
        check(Boolean(category) === (position !== null), '总计开关不影响类别标签显示');
        if (summary) check(summary.getBoundingClientRect().bottom <= canvas.top, '总计始终位于图形之上');
        if (position === 'top') {
          check(category.getBoundingClientRect().bottom <= canvas.top, '开启或关闭总计时上方类别标签均在图形之上');
          if (summary)
            check(
              summary.getBoundingClientRect().bottom <= category.getBoundingClientRect().top,
              '总计在上方类别标签之前',
            );
        } else if (position === 'bottom') {
          check(category.getBoundingClientRect().top >= canvas.bottom, '下方类别标签保持在图形下方');
        }

        check(lastChart() === chart, '调整总计和类别标签不重建图表实例');
      }
    }

    props = {
      ...props,
      reportData: {
        ...props.reportData,
        style: { sankey: { ...props.reportData.style.sankey, categoryLabelPosition: null } },
      },
    };
    await render();
    check(
      !host.querySelector('[title="来源"]') && !host.querySelector('[title="结果"]'),
      'category switch hides labels without affecting data labels',
    );
    check(
      lastChart().options.label !== false &&
        lastChart()
          .chart.views.find(view => view.id === 'nodes')
          .getData().length === 6,
      'hiding categories keeps the chart and data labels',
    );
    props = { ...props, reportData: { ...props.reportData, style: { autoLinkageChartObjectIds: [] } } };
    await render();
    linked = null;
    await act(async () => chart.emit('element:click', { data: { data: middle }, gEvent: {} }));
    check(linked === null, 'disabled linkage does nothing');
    props = { ...props, reportData: { ...props.reportData, links: [{ ...report.links[0], value: -1 }] } };
    await render();
    check(host.textContent.includes('不支持负数'), 'negative value shows message');
    props = { ...props, reportData: { ...props.reportData, links: [] } };
    await render();
    check(host.textContent.includes('NO_DATA'), 'empty report shows empty state');
    props = { ...props, reportData: { ...props.reportData, levels: null } };
    await render();
    check(host.textContent.includes('图表数据异常'), 'invalid level data does not crash the chart');
    props = {
      ...props,
      reportData: {
        ...report,
        levels: [...report.levels, { controlId: 'fourth', controlName: '第四层' }],
        nodeOrder: [['same', 'b'], ['same', ''], ['won', 'lost'], ['last']],
        links: [...report.links, { level: 2, source: 'won', target: 'last', value: 60 }],
      },
    };
    await render();
    const fourNodes = lastChart()
      .chart.views.find(view => view.id === 'nodes')
      .getData();
    check(fourNodes.find(node => node.level === 3).x[1] === 1, 'fourth level stays at right edge');
    check(
      fourNodes.filter(node => node.level === 2).every(node => node.x[0] < 0.8),
      'early terminal nodes remain in their configured level',
    );
    props = {
      ...props,
      reportData: { ...props.reportData, links: [{ level: 2, source: 'won', target: 'last', value: 60 }] },
    };
    await render();
    const disconnected = lastChart()
      .chart.views.find(view => view.id === 'nodes')
      .getData();
    check(
      disconnected.length === 2 && disconnected.every(node => [...node.x, ...node.y].every(Number.isFinite)),
      'empty earlier levels do not break disconnected flow layout',
    );
    props = { ...props, reportData: { ...report, displaySetup: { showNumber: false, mobileShowNumber: false } } };
    await render();
    check(lastChart().options.label === false, 'data labels can be disabled on either device');
  }

  let saved;
  const getPanels = (style = report.style) =>
    sankeyPanelGenerator({
      currentReport: { ...report, style },
      onChangeStyle: patch => {
        saved = patch;
      },
    });
  const panels = getPanels();
  const inputs = panels[0].children.props.children.map(row => row.props.children[1]);
  check(inputs[0].props.value === 0.8 && inputs[1].props.value === 1, 'editor shows percentages');
  inputs[0].props.onChange(2);
  check(saved.sankey.nodeWidthRatio === 0.02, 'editor converts maximum width to ratio');
  inputs[1].props.onChange(2);
  check(saved.sankey.nodePaddingRatio === 0.02, 'editor converts maximum padding to ratio');
  await act(async () => root.render(panels[1].extra));
  check(
    host.querySelector('[role="switch"]').getAttribute('aria-checked') === 'true',
    'category switch defaults to enabled',
  );
  await act(async () => host.querySelector('[role="switch"]').click());
  check(saved.sankey.categoryLabelPosition === null, 'category switch saves null to hide labels');
  check(!('categoryLabelVisible' in saved.sankey), 'saved style omits the old visibility field');
  const disabledPanel = getPanels(saved)[1];
  check(disabledPanel.className === 'collapsible', 'hidden category panel collapses');
  await act(async () => root.render(disabledPanel.extra));
  check(
    host.querySelector('[role="switch"]').getAttribute('aria-checked') === 'false',
    'saved null restores the disabled switch',
  );
  await act(async () => host.querySelector('[role="switch"]').click());
  check(saved.sankey.categoryLabelPosition === 'bottom', 'category labels can be re-enabled at bottom');
  getPanels(saved)[1].children.props.children[1].props.onChange('top');
  await act(async () => root.render(getPanels(saved)[1].extra));
  await act(async () => host.querySelector('[role="switch"]').click());
  check(saved.sankey.categoryLabelPosition === null, 'top labels can be hidden');
  await act(async () => root.render(getPanels(saved)[1].extra));
  await act(async () => host.querySelector('[role="switch"]').click());
  check(saved.sankey.categoryLabelPosition === 'top', 're-enabling restores the previous position');
  await act(async () => root.render(<div />));
  await act(async () => root.render(getPanels({ sankey: { categoryLabelPosition: null } })[1].extra));
  await act(async () => host.querySelector('[role="switch"]').click());
  check(saved.sankey.categoryLabelPosition === 'bottom', 'hidden labels without edit history default to bottom');
  host.style.width = '900px';
  await act(async () => {
    root.render(<SankeyChart reportData={report} />);
    await wait();
  });
  await act(wait);
  check(errors.length === 0, errors.join('\n'));
  return { checks };
}

run()
  .then(result => fetch('/result', { method: 'POST', body: JSON.stringify(result) }))
  .catch(error => fetch('/result', { method: 'POST', body: JSON.stringify({ error: error.stack }) }));
