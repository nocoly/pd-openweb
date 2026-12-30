import React, { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DataFilter from '../../components/ChartStyle/components/DataFilter';
import TreemapDataFilter from '../../components/ChartStyle/components/TreemapDataFilter';
import TreemapChart from './index';

window.IS_REACT_ACT_ENVIRONMENT = true;
window.treemapInstances = [];
const errors = [];
window.addEventListener('error', event => errors.push(event.message));
window.addEventListener('unhandledrejection', event => errors.push(String(event.reason)));
const style = document.createElement('style');
style.textContent = `
  :root { --color-text-primary: black; --color-primary: royalblue; --color-text-inverse: white; --color-background-card: white; }
  .chartWrapper { min-height: 0; min-width: 0; } .Absolute { position: absolute; }
`;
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
const lastChart = () => window.treemapInstances.at(-1);
const report = {
  reportType: 19,
  appId: 'sheet',
  reportId: 'treemap',
  name: '销售分布',
  xaxes: { controlId: 'category', cid: 'category-filter', controlType: 11, controlName: '分类' },
  yaxisList: [{ controlId: 'amount', controlName: '金额', normType: 1, magnitude: 1, ydot: 0, suffix: '' }],
  displaySetup: { showXAxisCount: 2, showRowList: true, showTotal: true, showNumber: false, percent: { enable: true } },
  map: [
    {
      value: [
        { originalX: 'a', x: 'A', v: 40 },
        { originalX: 'b', x: 'B', v: 30 },
        { originalX: 'c', x: 'C', v: 20 },
        { originalX: 'd', x: 'D', v: 10 },
      ],
    },
  ],
  summary: { name: '总计', sum: 100 },
  treemap: { mergeOther: true, otherName: '' },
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
        root.render(<TreemapChart {...props} />);
        await wait();
      });
      await act(wait);
    };

    const click = async row => {
      await act(async () => lastChart().emit('element:click', { data: { data: row }, gEvent: { x: 20, y: 30 } }));
    };

    await render();
    const chart = lastChart();
    const rows = chart.chart.getData();
    check(rows.length === 3 && chart.chart.geometries[0].elements.length === 3, '真实绘图库生成三个分区');
    check(rows.map(row => row.name).join(',') === 'A,B,其他', '布局保持接口排序，追加其他');
    check(rows[0].percent === 0.4 && rows[2].percent === 0.3, '其他参与占比');
    const area = row => Math.abs((row.x[1] - row.x[0]) * (row.y[0] - row.y[2]));
    check(Math.abs(area(rows[0]) - 0.4) < 1e-6 && Math.abs(area(rows[2]) - 0.3) < 1e-6, '矩形面积与汇总数值成比例');
    check(host.querySelector('canvas') && host.querySelector('.count').textContent === '100', '两端显示图表和汇总');
    check(chart.options.label.formatter(rows[0]) === 'A\n40%', '默认显示名称和百分比，不显示数据');
    check(chart.options.tooltip.formatter(rows[2]).value === '30 (30%)', '其他 Tooltip 展示数值与占比');
    const longName = '这是非常长的分区名称🌳'.repeat(30);
    props = {
      ...props,
      reportData: {
        ...report,
        displaySetup: { ...report.displaySetup, showNumber: true, mobileShowNumber: true },
        treemap: { mergeOther: true, otherName: longName },
      },
    };
    await render();
    const getOtherLabel = () =>
      chart.chart.geometries[0].labelsContainer.getChildren().find(label => label.get('data')?.isOther);

    const checkLongLabel = () => {
      const label = getOtherLabel();
      check(label && label.get('visible'), '长分区名称不应导致整组标签消失');
      const text = label.find(shape => shape.get('type') === 'text').attr('text');
      check(text.split('\n')[0].endsWith('…'), '长名称按分区宽度省略');
      check(text.endsWith('\n30\n30%'), '省略名称仍保留数值和百分比');
      const shape = chart.chart.geometries[0].elements.find(element => element.getData().isOther).shape;
      const labelBox = label.getCanvasBBox();
      const shapeBox = shape.getCanvasBBox();
      check(
        labelBox.minX >= shapeBox.minX && labelBox.maxX <= shapeBox.maxX,
        `省略后的标签位于分区内：${JSON.stringify({ labelBox, shapeBox })}`,
      );
      return text;
    };

    const wideText = checkLongLabel();
    check(chart.options.tooltip.formatter(chart.chart.getData().at(-1)).name === longName, '悬浮提示保留完整分区名称');
    const { width, height } = chart.chart;
    chart.changeSize(220, height);
    await new Promise(resolve => setTimeout(resolve, 600));
    check(checkLongLabel().length < wideText.length, '缩窄图表后重新计算名称省略长度');
    chart.changeSize(12, height);
    await new Promise(resolve => setTimeout(resolve, 600));
    check(!getOtherLabel(), '极窄分区放不下数值时隐藏标签，避免文字越界');
    chart.changeSize(width, height);
    await new Promise(resolve => setTimeout(resolve, 600));
    check(checkLongLabel() === wideText, '恢复图表宽度后恢复可显示的名称长度');
    props = { ...props, reportData: report };
    await render();
    check(
      getOtherLabel()
        .find(shape => shape.get('type') === 'text')
        .attr('text') === '其他\n30%',
      '改回短名称时恢复完整标签',
    );
    for (const showNumber of [false, true]) {
      props = {
        ...props,
        reportData: {
          ...report,
          displaySetup: {
            ...report.displaySetup,
            showNumber,
            mobileShowNumber: showNumber,
            percent: { enable: !showNumber },
          },
          map: [{ value: report.map[0].value.map((row, index) => (index === 0 ? { ...row, x: longName } : row)) }],
        },
      };
      await render();
      const label = chart.chart.geometries[0].labelsContainer
        .getChildren()
        .find(item => item.get('data')?.originalId === 'a');
      check(!!label, '普通分区长名称也保留标签');
      const text = label.find(shape => shape.get('type') === 'text').attr('text');
      check(text.endsWith(showNumber ? '…\n40' : '…\n40%'), '分别启用数值或百分比时，长名称省略不影响指标');
      check(chart.chart.getData()[0].name === longName, '标签省略不修改原始分区名称');
    }

    props = { ...props, reportData: report };
    await render();
    await click(rows[0]);
    check(linked.filters[0].values[0] === 'a', '联动使用分类原始 ID');
    linked = null;
    await click(rows[2]);
    check(linked === null, '其他不触发联动');
    check(chart.options.rectStyle(rows[2]).cursor === 'default', '仅允许联动时其他没有可点击提示');
    props = { ...props, isLinkageData: false, isViewOriginalData: true };
    await render();
    await click(rows[0]);
    check(opened.match['category-filter'] === 'a', 'PC 详情和移动卡片均支持穿透');
    opened = null;
    await click(rows[2]);
    check(
      JSON.stringify(opened?.match) === JSON.stringify({ 'category-filter': { $nin: ['a', 'b'] } }),
      '其他排除保留分类，PC 详情和移动卡片均可查看原始数据',
    );
    check(chart.options.rectStyle(rows[2]).cursor === 'pointer', '允许查看原始数据时其他显示可点击提示');
    props = { ...props, isLinkageData: true };
    await render();
    opened = null;
    await click(rows[2]);
    check(opened?.match['category-filter'].$nin.length === 2, '同时启用两种交互时其他直接查看原始数据');
    check(linked === null && !host.querySelector('[data-menu-open="true"]'), '其他不显示或触发联动菜单');
    await click(rows[1]);
    check(host.querySelector('[data-menu-open="true"]'), '同时启用两种交互时展示菜单');
    await act(async () => host.querySelector('[data-action="autoLinkage"]').click());
    check(linked.filters[0].values[0] === 'b', '菜单联动保留分类');

    props = { ...props, reportData: { ...report, displaySetup: { ...report.displaySetup, showRowList: false } } };
    await render();
    opened = null;
    linked = null;
    await click(rows[2]);
    check(opened === null && linked === null, '关闭查看原始数据后其他不发起任何交互');
    check(chart.options.rectStyle(rows[2]).cursor === 'default', '关闭查看原始数据后其他恢复默认光标');
    props = { ...props, reportData: report };

    props = {
      ...props,
      reportData: {
        ...props.reportData,
        treemap: { mergeOther: false },
        map: [{ value: report.map[0].value.slice(0, 2) }],
      },
    };
    await render();
    check(lastChart() === chart, '筛选配置更新复用图表实例');
    check(chart.chart.getData().length === 2, '关闭合并只保留前 N 项');
    check(chart.options.label.formatter(chart.chart.getData()[0]) === 'A\n57.14%', '未合并时以显示项重新计算占比');
    props = {
      ...props,
      reportData: {
        ...props.reportData,
        displaySetup: { ...report.displaySetup, showXAxisCount: -2 },
        treemap: { mergeOther: true, otherName: '剩余' },
        map: report.map,
      },
    };
    await render();
    check(
      chart.chart
        .getData()
        .map(row => row.name)
        .join(',') === 'C,D,剩余',
      '后 N 项与自定义其他名称',
    );
    await click(chart.chart.getData().at(-1));
    check(
      JSON.stringify(opened?.match) === JSON.stringify({ 'category-filter': { $nin: ['c', 'd'] } }),
      '后 N 项穿透使用最新保留分类，不受其他名称影响',
    );
    props = {
      ...props,
      reportData: {
        ...props.reportData,
        yaxisList: [{ ...report.yaxisList[0], normType: 4 }],
        map: [{ value: report.map[0].value.slice(-2) }],
      },
    };
    await render();
    check(chart.chart.getData().length === 2, '平均值下不合并，使用后端已截取的数据');
    props = {
      ...props,
      reportData: {
        ...report,
        map: [{ value: [{ originalX: 0, x: '<img src=x onerror=alert(1)>', v: -12 }] }],
        displaySetup: {
          ...report.displaySetup,
          showLegend: true,
          showDimension: false,
          showNumber: false,
          mobileShowNumber: false,
          percent: { enable: false },
        },
      },
      customPageConfig: { pageStyleType: 'dark' },
      isThumbnail: true,
    };
    window.themeMode = 'dark';
    await render();
    check(chart.options.label === false && chart.chart.getData()[0].value === 12, '标签开关和负数绝对值绘图');
    check(chart.options.tooltip.formatter(chart.chart.getData()[0]).value === '-12 (100%)', 'Tooltip 保留负数原值');
    check(
      chart.options.tooltip.formatter(chart.chart.getData()[0]).name.startsWith('&lt;img'),
      '分类名称经过 HTML 编码',
    );
    check(chart.options.legend === false, '已有配置开启图例时仍不显示图例');
    check(chart.options.tooltip.domStyles, '保留深色主题');
    for (const { display, expected } of [
      { display: { showNumber: true, mobileShowNumber: false }, expected: isMobile ? null : 'A\n40' },
      { display: { showNumber: false, mobileShowNumber: true }, expected: isMobile ? 'A\n40' : null },
      { display: { showNumber: true }, expected: 'A\n40' },
      { display: { showDimension: true, showNumber: false }, expected: null },
      {
        display: { showDimension: true, showNumber: false, mobileShowNumber: true, percent: { enable: true } },
        expected: isMobile ? 'A\n40\n40%' : 'A\n40%',
      },
      { display: { showNumber: true, percent: { enable: true } }, expected: 'A\n40\n40%' },
    ]) {
      props = {
        ...props,
        reportData: {
          ...report,
          displaySetup: { ...report.displaySetup, percent: { enable: false }, ...display },
        },
      };
      await render();
      check(
        expected === null
          ? chart.options.label === false
          : chart.options.label.formatter(chart.chart.getData()[0]) === expected,
        'PC 和移动端分别按显示端配置显示数值，百分比独立控制',
      );
    }

    props = {
      ...props,
      isMobile: false,
      layoutType: 'mobile',
      reportData: {
        ...report,
        displaySetup: { ...report.displaySetup, showNumber: false, mobileShowNumber: true, percent: { enable: false } },
      },
    };
    await render();
    check(chart.options.label.formatter(chart.chart.getData()[0]) === 'A\n40', '移动端布局使用移动端显示配置');

    props = { ...props, reportData: { ...report, map: [{ value: [{ x: 'A', v: 0 }] }] } };
    await render();
    check(host.textContent.includes('NO_DATA') && chart.chart.destroyed, '全零数据展示空态并销毁实例');
    window.themeMode = 'light';
  }

  let panelReport = structuredClone(report);
  const panelChanges = [];

  const renderPanel = async () => {
    await act(async () =>
      root.render(
        <TreemapDataFilter
          currentReport={panelReport}
          onChangeCurrentReport={(patch, isRequest) => {
            panelReport = { ...panelReport, ...patch };
            panelChanges.push({ patch, isRequest });
          }}
        />,
      ),
    );
  };

  await renderPanel();
  check(host.textContent.includes('显示分区'), '复用数据过滤组件并显示正确标题');
  check(host.querySelector('input[placeholder="其他"]'), '合并开启后显示名称输入');
  const nameInput = host.querySelector('input[placeholder="其他"]');

  const setInputValue = (input, value, isComposing = false) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new InputEvent('input', { bubbles: true, data: value, isComposing }));
  };

  await act(async () => {
    nameInput.focus();
    nameInput.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    setInputValue(nameInput, 'qi', true);
    nameInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }));
  });
  check(!panelReport.treemap.otherName, '中文组字期间不提交中间拼音或重绘图表');
  await renderPanel();
  check(nameInput.value === 'qi' && document.activeElement === nameInput, '父组件更新时保留组字内容和焦点');
  await act(async () => {
    setInputValue(nameInput, '其他分类', true);
    nameInput.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '其他分类' }));
    setInputValue(nameInput, '其他分类');
    nameInput.blur();
  });
  check(panelReport.treemap.otherName === '其他分类', '完成中文输入后失焦保存名称');
  check(panelChanges.at(-1).isRequest === false, '仅修改名称无需重新取数');
  await renderPanel();
  check(host.querySelector('input[placeholder="其他"]').value === '其他分类', '保存后保留中文名称');

  const enterNameInput = host.querySelector('input[placeholder="其他"]');
  await act(async () => {
    enterNameInput.focus();
    setInputValue(enterNameInput, '剩余分类');
    enterNameInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, bubbles: true }));
  });
  check(panelReport.treemap.otherName === '其他分类', '输入法确认键不提前保存名称');
  check(document.activeElement === enterNameInput, '输入法确认键保留输入焦点');
  await act(async () => enterNameInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
  check(panelReport.treemap.otherName === '剩余分类', '回车立即保存分区名称');
  await renderPanel();
  check(host.querySelector('input[placeholder="其他"]').value === '剩余分类', '回车保存后显示最新名称');

  const limitedNameInput = host.querySelector('input[placeholder="其他"]');
  await act(async () => {
    limitedNameInput.focus();
    limitedNameInput.select();
    document.execCommand('insertText', false, '分'.repeat(31));
  });
  check(limitedNameInput.value === '分'.repeat(30), '批量输入分区名称时最多保留30个字符');
  await act(async () => document.execCommand('insertText', false, '区'));
  check(limitedNameInput.value === '分'.repeat(30), '达到30个字符后无法继续输入');
  await act(async () => limitedNameInput.blur());
  check(panelReport.treemap.otherName === '分'.repeat(30), '失焦保存限制后的分区名称');
  await renderPanel();
  await act(async () => {
    const input = host.querySelector('input[placeholder="其他"]');
    input.focus();
    input.select();
    document.execCommand('insertText', false, '剩余分类');
    input.blur();
  });
  check(panelReport.treemap.otherName === '剩余分类', '达到长度限制后仍可改回短名称');

  for (const showXAxisCount of [0, undefined, null]) {
    panelReport = { ...panelReport, displaySetup: { ...panelReport.displaySetup, showXAxisCount } };
    await renderPanel();
    check(!host.querySelector('input[type="checkbox"]'), '未填写分区数量时隐藏合并选项');
    check(!host.querySelector('input[placeholder="其他"]'), '未填写分区数量时隐藏分区名称');
  }

  let countInput = host.querySelector('input.ant-input');
  await act(async () => {
    countInput.focus();
    setInputValue(countInput, '3');
  });
  check(panelReport.displaySetup.showXAxisCount === 3, '填写数量后立即更新通用限项配置');
  check(panelChanges.at(-1).isRequest === true, '填写数量后重新取数');
  check(panelReport.displaySetup.showTotal && panelReport.treemap.otherName === '剩余分类', '限项更新保留其他配置');
  await renderPanel();
  check(host.querySelector('input[type="checkbox"]'), '填写数量后立即显示合并选项');
  check(document.activeElement === countInput, '数量更新保留输入焦点');
  await act(async () => setInputValue(countInput, ''));
  check(panelReport.displaySetup.showXAxisCount === 0, '清空数量后立即取消数量限制');
  check(panelChanges.at(-1).isRequest === true, '清空数量后重新获取全部分类');
  await renderPanel();
  check(!host.querySelector('input[type="checkbox"]'), '清空数量后立即隐藏合并选项');
  check(!host.querySelector('input[placeholder="其他"]'), '清空数量后立即隐藏分区名称');

  panelReport = { ...panelReport, displaySetup: { ...panelReport.displaySetup, showXAxisCount: -2 } };
  await renderPanel();
  check(host.querySelector('input[type="checkbox"]'), '后 N 项同样显示合并选项');
  panelReport.yaxisList = [{ ...report.yaxisList[0], normType: 4 }];
  await renderPanel();
  check(host.querySelector('input[type="checkbox"]').disabled, '平均值禁用合并开关');
  check(!host.querySelector('input[placeholder="其他"]'), '禁用时隐藏名称输入');
  panelReport.yaxisList = report.yaxisList;
  await renderPanel();
  await act(async () => host.querySelector('input[type="checkbox"]').click());
  check(panelReport.treemap.mergeOther === false, '合并开关更新顶层 treemap 配置');
  check(panelChanges.at(-1).isRequest === true, '关闭合并后重新获取后端截取的数据');
  await renderPanel();
  await act(async () => host.querySelector('input[type="checkbox"]').click());
  check(panelReport.treemap.mergeOther === true && panelChanges.at(-1).isRequest, '开启合并后重新获取全部分类');

  let legacyCount;
  await act(async () =>
    root.render(
      <DataFilter
        reportType={3}
        showXAxisCount={0}
        onChange={value => {
          legacyCount = value;
        }}
      />,
    ),
  );
  countInput = host.querySelector('input.ant-input');
  await act(async () => {
    countInput.focus();
    setInputValue(countInput, '3');
  });
  check(legacyCount === undefined, '其他图表输入数量时仍保留草稿');
  await act(async () => countInput.blur());
  check(legacyCount === 3, '其他图表仍在失焦时提交数量');

  await act(async () =>
    root.render(
      <StrictMode>
        <TreemapChart reportData={report} />
      </StrictMode>,
    ),
  );
  await act(wait);
  await act(async () => root.unmount());
  check(
    window.treemapInstances.every(chart => chart.chart.destroyed),
    'StrictMode 与卸载清理图表',
  );
  check(errors.length === 0, errors.join('\n'));
  return { checks };
}

run().then(
  result => fetch('/result', { method: 'POST', body: JSON.stringify(result) }),
  error => fetch('/result', { method: 'POST', body: JSON.stringify({ error: error.stack }) }),
);
