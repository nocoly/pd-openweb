# 统计图表接入约定

新增图表只通过 `common/chartRegistry.js` 注册，由 `ChartHost` 同时承载编辑器预览和图表卡片。不要再在两个展示入口分别增加 `reportType` 分支。

## 接入步骤

1. 后端类型编号确认后，在 `src/utils/domain/statistics/reportTypes.js` 增加类型；不要预占或猜测编号。
2. 在 `Charts/<ChartName>/` 实现默认导出的 renderer。
3. 在 `CHART_DEFINITIONS` 的目标导航位置增加定义，至少声明 `type`、`icon`、`getName`、`load` 和 `dataMode`。数组顺序就是图表选择器顺序；静态文案必须在 `getName: () => _l('文案')` 中运行时翻译。
4. 优先复用已有 `chartDataModes`。如果接口数据结构无法复用，在 `chartRenderModel.js` 增加数据适配器，并覆盖 ready、empty 和编辑态数据合并测试。
5. 图表专属编辑能力放在定义的 `editor` 中；二级样式配置仍放在 `chartTypeConfig.js`，不要把图片等重资源引入 registry。

```js
{
  type: reportTypes.NewChart,
  icon: 'stats_new_chart',
  getName: () => _l('新图表'),
  load: () => import('../Charts/NewChart'),
  dataMode: chartDataModes.CARTESIAN,
  editor: {
    analysis: chartAnalysisModes.ALWAYS,
  },
}
```

`chartConfigFactories.test.js` 会校验类型是否漏注册或重复注册、定义字段与编辑能力是否合法，以及 `dataMode` 是否已有 `ChartHost` 适配器。新增数据模式或能力字段时，应先扩展契约及相应测试，避免未生效的配置静默进入代码。

## 多系列图表排序

柱状图、折线/面积图、雷达图和分组散点图通过 `Charts/seriesOrder.js` 的 `getSeriesScale`，将接口序列顺序显式写入系列字段的 `meta`。函数以 `originalKey` 匹配绘图数据中的 `groupKey`，仅保留实际出现的系列；散点图通过 `keyField`、`seriesField` 指定动态分组字段。不要通过补零或重排绘图数据修正图例，以免改变空值展示和 X 轴顺序。

双轴图的左右系列分别使用 `groupName`、`rightGroupName` 度量，避免分类范围相互混入；右轴数据仍保留 `groupName`，供点击与标签等既有逻辑使用。折线对比图分别计算本期、上一期的系列顺序后合并。
