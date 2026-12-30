import { reportTypes } from 'src/utils/domain/statistics/reportTypes';

export const reportValidationCodes = {
  REPORT_TYPE_REQUIRED: 'REPORT_TYPE_REQUIRED',
  NO_PERMISSION: 'NO_PERMISSION',
  DATA_CONFIGURATION_REQUIRED: 'DATA_CONFIGURATION_REQUIRED',
  NUMBER_AXIS_REQUIRED: 'NUMBER_AXIS_REQUIRED',
  AXIS_AND_VALUE_REQUIRED: 'AXIS_AND_VALUE_REQUIRED',
  SANKEY_CONFIGURATION_REQUIRED: 'SANKEY_CONFIGURATION_REQUIRED',
  FILTER_INVALID: 'FILTER_INVALID',
};

export function validateReportForSave({ loading, currentReport = {}, reportData = {} }) {
  const { reportType, yaxisList = [] } = currentReport;

  if (!reportType) {
    return reportValidationCodes.REPORT_TYPE_REQUIRED;
  }

  if (Number(reportType) === reportTypes.SankeyChart) {
    const levels = currentReport.sankey?.levels || [];

    if (
      levels.length < 2 ||
      levels.length > 4 ||
      yaxisList.length !== 1 ||
      levels.some(level => !level.controlId) ||
      new Set(levels.map(level => level.controlId)).size !== levels.length
    ) {
      return reportValidationCodes.SANKEY_CONFIGURATION_REQUIRED;
    }
  }

  if (reportData.status !== 1 && !loading) {
    if (reportData.status === -1) {
      if (Number(reportType) === reportTypes.SankeyChart) return reportValidationCodes.FILTER_INVALID;
      return reportValidationCodes.NO_PERMISSION;
    }

    if (reportData.status !== -2) {
      return reportValidationCodes.DATA_CONFIGURATION_REQUIRED;
    }
  }

  if (Number(reportType) === reportTypes.NumberChart && !yaxisList.length) {
    return reportValidationCodes.NUMBER_AXIS_REQUIRED;
  }

  if (
    [reportTypes.RoseChart, reportTypes.TreemapChart, reportTypes.WaterfallChart].includes(Number(reportType)) &&
    (!currentReport.xaxes?.controlId || yaxisList.length !== 1)
  ) {
    return reportValidationCodes.AXIS_AND_VALUE_REQUIRED;
  }

  if (Number(reportType) !== reportTypes.PivotTable && !yaxisList.length) {
    return reportValidationCodes.AXIS_AND_VALUE_REQUIRED;
  }

  return null;
}

export function getReportValidationMessage(code) {
  switch (code) {
    case reportValidationCodes.REPORT_TYPE_REQUIRED:
      return _l('请选择图表类型');
    case reportValidationCodes.NO_PERMISSION:
      return _l('无权限');
    case reportValidationCodes.DATA_CONFIGURATION_REQUIRED:
      return _l('选择或将字段拖拽到右侧维度、数值栏添加数据');
    case reportValidationCodes.NUMBER_AXIS_REQUIRED:
      return _l('请配置维度后再保存图表');
    case reportValidationCodes.AXIS_AND_VALUE_REQUIRED:
      return _l('请配置维度和数值后再保存图表');
    case reportValidationCodes.SANKEY_CONFIGURATION_REQUIRED:
      return _l('桑基图需要配置2至4个不重复的节点类别和1个数值');
    case reportValidationCodes.FILTER_INVALID:
      return _l('筛选条件异常，请调整筛选条件后重试');
    default:
      return '';
  }
}
