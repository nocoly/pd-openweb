import _ from 'lodash';
import { reportTypes } from 'src/utils/domain/statistics/reportTypes';
import { getTranslateInfo } from 'src/utils/services/app';
import { initConfigDetail } from '../common/reportConfigUtils';
import { fillValueMap, mergeReportData } from '../common/reportDataUtils';

export const REPORT_LOAD_TARGET = {
  DATA: 'data',
  WORKSHEET_INFO: 'worksheetInfo',
};

export const getReportConfigLoadTarget = ({ permissions, isPublicShare, reportType, settingVisible, scopeVisible }) => {
  const shouldLoadWorksheetInfo = settingVisible || scopeVisible;

  if (!permissions) {
    return isPublicShare || !shouldLoadWorksheetInfo ? REPORT_LOAD_TARGET.DATA : REPORT_LOAD_TARGET.WORKSHEET_INFO;
  }

  return reportType || !shouldLoadWorksheetInfo ? REPORT_LOAD_TARGET.DATA : REPORT_LOAD_TARGET.WORKSHEET_INFO;
};

const applyReportConfigDefaults = ({ reportId, currentReport, oldReport, viewId }) => {
  let nextReport = currentReport;

  if (viewId && !reportId && !_.get(currentReport, ['filter', 'viewId'])) {
    nextReport = {
      ...nextReport,
      filter: {
        ...nextReport.filter,
        viewId,
      },
    };
  }

  if (currentReport.reportType === reportTypes.BarChart) {
    nextReport = {
      ...nextReport,
      displaySetup: {
        ...nextReport.displaySetup,
        showChartType: _.get(oldReport, 'displaySetup.showChartType') || nextReport.displaySetup.showChartType,
      },
    };
  }

  return nextReport;
};

export const normalizeReportConfigResult = ({
  reportId,
  result,
  oldReport,
  customPageConfig,
  viewId,
  translationAppId,
}) => {
  const { currentReport, axisControls } = initConfigDetail(reportId, result, oldReport, customPageConfig);

  return {
    currentReport: applyReportConfigDefaults({ reportId, currentReport, oldReport, viewId }),
    axisControls: axisControls.map(control => ({
      ...control,
      controlName: getTranslateInfo(translationAppId, null, control.controlId).name || control.controlName,
    })),
  };
};

export const buildPreviewReportRequest = reportConfig => ({
  ...reportConfig,
  filter: {
    ...reportConfig.filter,
    filterId: null,
  },
});

export const buildPublishedReportRequest = ({
  reportId,
  pageId,
  reload,
  reportConfig,
  reportDataLoaded,
  filters,
  filtersGroup,
  linkageFiltersGroup,
  queryParams,
}) => {
  const { filter = {}, sorts, version, reportType } = reportConfig;
  const { particleSizeType } = reportConfig.xaxes || {};
  const params = {
    reportId,
    pageId,
    version,
    reload,
    filters: [],
    ...queryParams,
  };

  [filters, filter.filterControls, filtersGroup, linkageFiltersGroup]
    .filter(item => !_.isEmpty(item))
    .forEach(item => params.filters.push(item));

  if (reportType !== reportTypes.CountryLayer) {
    params.particleSizeType = particleSizeType;
  }

  if (reportDataLoaded) {
    Object.assign(params, {
      filterRangeId: filter.filterRangeId,
      rangeType: filter.rangeType,
      rangeValue: filter.rangeValue,
      today: filter.today,
      dynamicFilter: filter.dynamicFilter,
      sorts,
    });
  }

  return params;
};

const getPivotTableConfig = reportData => ({
  columnSummary: reportData.columnSummary,
  lineSummary: reportData.lineSummary,
  columns: reportData.columns,
  lines: reportData.lines,
  showColumnTotal: reportData.showColumnTotal,
  showLineTotal: reportData.showLineTotal,
});

export const normalizeReportDataResult = ({
  result,
  reportId,
  pageId,
  permissions,
  settingVisible = true,
  currentReport,
}) => {
  const formattedReportData = fillValueMap({ ...result, reportId }, pageId);
  const reportData =
    !permissions && formattedReportData.reportType === reportTypes.PivotTable
      ? {
          ...formattedReportData,
          pivotTable: getPivotTableConfig(formattedReportData),
        }
      : formattedReportData;

  if (!permissions) {
    return {
      currentReport: !_.isNumber(currentReport.status) ? reportData : currentReport,
      reportData,
    };
  }

  const nextReport = settingVisible ? currentReport : { ...reportData, ...currentReport };

  return {
    currentReport: {
      ...nextReport,
      ...mergeReportData(nextReport, reportData, reportId),
      name: reportData.name || currentReport.name,
    },
    reportData,
  };
};
