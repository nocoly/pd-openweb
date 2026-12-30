import _ from 'lodash';
import { chartDataModes, getChartDefinition } from './chartRegistry';
import { isOptionControl } from './controlUtils';

export const chartHostStates = {
  ABNORMAL: 'abnormal',
  EMPTY: 'empty',
  LOADING: 'loading',
  READY: 'ready',
  UNSUPPORTED: 'unsupported',
};

const createRenderModel = (dataMode, reportType, rendererData, isEmpty = false) => ({
  dataMode,
  reportType,
  rendererData,
  state: isEmpty ? chartHostStates.EMPTY : chartHostStates.READY,
});

const DATA_MODE_ADAPTERS = {
  [chartDataModes.SANKEY]: ({ currentReport, dataMode, reportData, reportId, reportType }) =>
    createRenderModel(dataMode, reportType, {
      ...currentReport,
      reportId,
      levels: reportData.levels,
      links: reportData.links,
      nodeOrder: reportData.nodeOrder,
      valueMap: reportData.valueMap,
      summary: { ...currentReport.summary, sum: reportData.summary?.sum },
    }),
  [chartDataModes.PIVOT]: ({ currentReport, dataMode, reportData, reportId, reportType }) => {
    const { data = {}, columns, ylist, lines = [], valueMap, yvalueMap } = reportData;
    const currentLines = currentReport.pivotTable?.lines;
    const rendererData = {
      ...currentReport,
      reportId,
      data,
      columns,
      ylist,
      lines: currentLines ? _.merge([], lines, currentLines) : lines,
      valueMap,
      yvalueMap,
    };

    return createRenderModel(dataMode, reportType, rendererData, _.isEmpty(data.data));
  },
  [chartDataModes.MAP]: ({ currentReport, dataMode, reportData, reportId, reportType, settingVisible }) => {
    const { map = [], country, summary, locationMap, valueMap } = reportData;
    const rendererData = {
      ...currentReport,
      reportId,
      map,
      country,
      summary: settingVisible ? currentReport.summary : summary,
      locationMap,
      valueMap,
    };

    return createRenderModel(dataMode, reportType, rendererData, !map.length);
  },
  [chartDataModes.TARGET]: ({ currentReport, dataMode, reportData, reportId, reportType }) =>
    createRenderModel(dataMode, reportType, {
      ...currentReport,
      reportId,
      map: reportData.map,
    }),
  [chartDataModes.CARTESIAN]: ({
    chartDefinition,
    currentReport,
    dataMode,
    reportData,
    reportId,
    reportType,
    settingVisible,
  }) => {
    const { xaxes = {}, map = [], contrastMap = [], summary, rightY = {}, valueMap } = reportData;
    const supportsEmptyOption = chartDefinition.supportsOptionEmptyData && isOptionControl(xaxes.controlType);
    const rendererData = {
      ...currentReport,
      reportId,
      map,
      contrastMap,
      valueMap,
      summary: settingVisible ? currentReport.summary : summary,
      rightY: settingVisible ? currentReport.rightY : rightY,
    };

    return createRenderModel(
      dataMode,
      reportType,
      rendererData,
      !(map.length || contrastMap.length || supportsEmptyOption),
    );
  },
  [chartDataModes.PIE]: ({
    chartDefinition,
    currentReport,
    dataMode,
    reportData,
    reportId,
    reportType,
    settingVisible,
  }) => {
    const { xaxes = {}, map = [], summary } = reportData;
    const supportsEmptyOption = chartDefinition.supportsOptionEmptyData && isOptionControl(xaxes.controlType);
    const rendererData = {
      ...currentReport,
      reportId,
      map,
      summary: settingVisible ? currentReport.summary : summary,
    };

    return createRenderModel(dataMode, reportType, rendererData, !(map.length || supportsEmptyOption));
  },
  [chartDataModes.NUMBER]: ({ currentReport, dataMode, reportData, reportId, reportType }) => {
    const { map, contrast, contrastMap } = reportData;

    return createRenderModel(dataMode, reportType, {
      ...currentReport,
      reportId,
      map,
      contrast,
      contrastMap,
    });
  },
};

export const isChartDataModeSupported = dataMode => Boolean(DATA_MODE_ADAPTERS[dataMode]);

export const getChartRenderModel = ({
  reportData = {},
  currentReport = reportData,
  reportId,
  settingVisible = false,
}) => {
  const { reportType } = reportData;
  const chartDefinition = getChartDefinition(reportType);
  const dataMode = chartDefinition?.dataMode;
  const adaptData = DATA_MODE_ADAPTERS[dataMode];

  if (!adaptData) {
    return {
      dataMode,
      reportType,
      rendererData: currentReport,
      state: chartHostStates.UNSUPPORTED,
    };
  }

  return adaptData({
    chartDefinition,
    currentReport,
    dataMode,
    reportData,
    reportId,
    reportType,
    settingVisible,
  });
};

export const getChartHostState = ({ loading, status, renderState = chartHostStates.READY }) => {
  if (loading) {
    return chartHostStates.LOADING;
  }

  if (!(status > 0)) {
    return chartHostStates.ABNORMAL;
  }

  return renderState;
};
