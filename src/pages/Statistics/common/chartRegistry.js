import { VersionProductType } from 'src/utils/domain/shared/productFeatures';
import { reportTypes } from 'src/utils/domain/statistics/reportTypes';

// 图表的轻量公共元数据统一维护在这里。二级图形配置仍保留在 chartTypeConfig，避免基础展示链路加载图片资源。
export const chartDataModes = {
  CARTESIAN: 'cartesian',
  MAP: 'map',
  NUMBER: 'number',
  PIE: 'pie',
  PIVOT: 'pivot',
  TARGET: 'target',
  SANKEY: 'sankey',
};

export const chartEditorPanelTypes = {
  FUNNEL_ACCUMULATE: 'funnelAccumulate',
  FUNNEL_CURVATURE: 'funnelCurvature',
  FUNNEL_SHAPE: 'funnelShape',
};

export const chartValueAxisPanelTypes = {
  GAUGE: 'gauge',
  TARGET: 'target',
};

export const chartAnalysisModes = {
  ALWAYS: 'always',
  NEVER: 'never',
  WITHOUT_LOCATION_DIMENSION: 'withoutLocationDimension',
};

const DEFAULT_EDITOR_CAPABILITIES = {
  analysis: chartAnalysisModes.ALWAYS,
  panels: [],
  showXAxis: true,
  valueAxisPanel: null,
};

export const CHART_DEFINITIONS = Object.freeze([
  {
    type: reportTypes.BarChart,
    icon: 'stats_bar_chart',
    getName: () => _l('柱图'),
    load: () => import('../Charts/BarChart'),
    verifyLength: true,
    dataMode: chartDataModes.CARTESIAN,
    supportsOptionEmptyData: true,
    navigationVariants: [
      { showChartType: 1 },
      { showChartType: 2, icon: 'stats_bar_chart1', getName: () => _l('横向柱图') },
    ],
  },
  {
    type: reportTypes.BidirectionalBarChart,
    icon: 'stats_symmetric_graph_chart',
    getName: () => _l('对称条形图'),
    load: () => import('../Charts/BidirectionalBarChart'),
    dataMode: chartDataModes.CARTESIAN,
    supportsOptionEmptyData: true,
  },
  {
    type: reportTypes.LineChart,
    icon: 'stats_line_chart',
    getName: () => _l('折线图'),
    load: () => import('../Charts/LineChart'),
    verifyLength: true,
    dataMode: chartDataModes.CARTESIAN,
    supportsOptionEmptyData: true,
  },
  {
    type: reportTypes.DualAxes,
    icon: 'stats_biaxial_chart',
    getName: () => _l('双轴图'),
    load: () => import('../Charts/DualAxesChart'),
    verifyLength: true,
    dataMode: chartDataModes.CARTESIAN,
    supportsOptionEmptyData: true,
  },
  {
    type: reportTypes.WaterfallChart,
    icon: 'waterfall',
    getName: () => _l('瀑布图'),
    load: () => import('../Charts/WaterfallChart'),
    verifyLength: true,
    dataMode: chartDataModes.CARTESIAN,
  },
  {
    type: reportTypes.ScatterChart,
    icon: 'stats_bubble_chart',
    getName: () => _l('散点图'),
    load: () => import('../Charts/ScatterChart'),
    dataMode: chartDataModes.CARTESIAN,
  },
  {
    type: reportTypes.RadarChart,
    icon: 'stats_radar_chart',
    getName: () => _l('雷达图'),
    load: () => import('../Charts/RadarChart'),
    verifyLength: true,
    dataMode: chartDataModes.CARTESIAN,
    supportsOptionEmptyData: true,
  },
  {
    type: reportTypes.PieChart,
    icon: 'stats_pie_chart',
    getName: () => _l('饼图'),
    load: () => import('../Charts/PieChart'),
    verifyLength: true,
    dataMode: chartDataModes.PIE,
    supportsOptionEmptyData: true,
  },
  {
    type: reportTypes.FunnelChart,
    icon: 'stats_funnel_chart',
    getName: () => _l('漏斗图'),
    load: () => import('../Charts/FunnelChart'),
    verifyLength: true,
    dataMode: chartDataModes.CARTESIAN,
    editor: {
      panels: [
        chartEditorPanelTypes.FUNNEL_SHAPE,
        chartEditorPanelTypes.FUNNEL_CURVATURE,
        chartEditorPanelTypes.FUNNEL_ACCUMULATE,
      ],
    },
  },
  {
    type: reportTypes.RoseChart,
    icon: 'rose',
    getName: () => _l('玫瑰图'),
    load: () => import('../Charts/RoseChart'),
    verifyLength: true,
    dataMode: chartDataModes.CARTESIAN,
  },
  {
    type: reportTypes.TreemapChart,
    icon: 'treemap',
    getName: () => _l('矩形树图'),
    load: () => import('../Charts/TreemapChart'),
    dataMode: chartDataModes.PIE,
  },
  {
    type: reportTypes.SankeyChart,
    icon: 'sankey',
    getName: () => _l('桑基图'),
    load: () => import('../Charts/SankeyChart'),
    dataMode: chartDataModes.SANKEY,
    editor: { showXAxis: false },
  },
  {
    type: reportTypes.WordCloudChart,
    icon: 'stats_word_cloud_chart',
    getName: () => _l('词云'),
    load: () => import('../Charts/WordCloudChart'),
    verifyLength: true,
    dataMode: chartDataModes.CARTESIAN,
  },
  {
    type: reportTypes.NumberChart,
    icon: 'stats_numerical_chart',
    getName: () => _l('数值图'),
    load: () => import('../Charts/NumberChart'),
    dataMode: chartDataModes.NUMBER,
  },
  {
    type: reportTypes.GaugeChart,
    icon: 'stats_instrument_panel_chart',
    getName: () => _l('仪表盘'),
    load: () => import('../Charts/GaugeChart'),
    dataMode: chartDataModes.TARGET,
    editor: {
      analysis: chartAnalysisModes.NEVER,
      showXAxis: false,
      valueAxisPanel: chartValueAxisPanelTypes.GAUGE,
    },
  },
  {
    type: reportTypes.ProgressChart,
    icon: 'stats_progress_bar_chart',
    getName: () => _l('进度条'),
    load: () => import('../Charts/ProgressChart'),
    dataMode: chartDataModes.TARGET,
    editor: {
      analysis: chartAnalysisModes.NEVER,
      showXAxis: false,
      valueAxisPanel: chartValueAxisPanelTypes.TARGET,
    },
  },
  {
    type: reportTypes.TopChart,
    icon: 'stats_ranking_list_chart',
    getName: () => _l('排行榜'),
    load: () => import('../Charts/TopChart'),
    dataMode: chartDataModes.CARTESIAN,
  },
  {
    type: reportTypes.CountryLayer,
    icon: 'map',
    getName: () => _l('行政区划'),
    load: () => import('../Charts/CountryLayer'),
    dataMode: chartDataModes.MAP,
    isAvailable: ({ geoCountryRegionCode } = {}) => !geoCountryRegionCode || geoCountryRegionCode === 'CN',
  },
  {
    type: reportTypes.WorldMap,
    icon: 'public',
    getName: () => _l('地图'),
    load: () => import('../Charts/WorldMap'),
    dataMode: chartDataModes.MAP,
    feature: VersionProductType.worldMap,
    editor: {
      analysis: chartAnalysisModes.WITHOUT_LOCATION_DIMENSION,
    },
  },
  {
    type: reportTypes.PivotTable,
    icon: 'table',
    getName: () => _l('透视表'),
    load: () => import('../Charts/PivotTable'),
    dataMode: chartDataModes.PIVOT,
  },
]);

const CHART_DEFINITION_MAP = CHART_DEFINITIONS.reduce((result, definition) => {
  result[definition.type] = definition;
  return result;
}, {});

export const getChartDefinition = reportType => CHART_DEFINITION_MAP[reportType];

export const getChartNavigationItems = context =>
  CHART_DEFINITIONS.filter(definition => !definition.isAvailable || definition.isAvailable(context)).flatMap(
    definition => {
      const variants = definition.navigationVariants || [{}];

      return variants.map(variant => ({
        type: definition.type,
        name: (variant.getName || definition.getName)(),
        icon: variant.icon || definition.icon,
        feature: definition.feature,
        showChartType: variant.showChartType,
      }));
    },
  );

export const getReportTypeIcon = reportType => getChartDefinition(reportType)?.icon || 'insert_chart';

export const getReportTypeName = reportType => getChartDefinition(reportType)?.getName() || _l('图表');

export const getChartEditorCapabilities = reportType => ({
  ...DEFAULT_EDITOR_CAPABILITIES,
  ...getChartDefinition(reportType)?.editor,
});

export const isChartAnalysisVisible = (reportType, currentReport = {}) => {
  const { analysis } = getChartEditorCapabilities(reportType);

  if (analysis === chartAnalysisModes.NEVER) {
    return false;
  }

  if (analysis === chartAnalysisModes.WITHOUT_LOCATION_DIMENSION) {
    return currentReport.xaxes?.controlType !== 40;
  }

  return true;
};
