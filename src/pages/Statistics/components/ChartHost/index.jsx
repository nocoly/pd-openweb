import React from 'react';
import ErrorBoundary from 'ming-ui/components/ErrorBoundary';
import charts from '../../Charts';
import { chartDataModes } from '../../common/chartRegistry';
import { chartHostStates, getChartHostState, getChartRenderModel } from '../../common/chartRenderModel';
import { Abnormal, Loading, WithoutData } from '../ChartStatus';

function ChartContent({
  chartProps = {},
  currentReport,
  isEdit = false,
  loading,
  onChangeCurrentReport,
  reportData = {},
  reportId,
  settingVisible = false,
}) {
  const initialState = getChartHostState({ loading, status: reportData.status });

  if (initialState === chartHostStates.LOADING) {
    return <Loading />;
  }

  if (initialState === chartHostStates.ABNORMAL) {
    return (
      <Abnormal
        isEdit={isEdit}
        status={reportData.status}
        reportType={reportData.reportType || currentReport?.reportType}
      />
    );
  }

  const renderModel = getChartRenderModel({ reportData, currentReport, reportId, settingVisible });
  const { state } = renderModel;

  if (state === chartHostStates.EMPTY) {
    return <WithoutData />;
  }

  const Chart = charts[renderModel.reportType];

  if (state === chartHostStates.UNSUPPORTED || !Chart) {
    return <Abnormal isEdit={isEdit} status={0} />;
  }

  const pivotTableProps =
    renderModel.dataMode === chartDataModes.PIVOT ? { settingVisible, onChangeCurrentReport } : {};

  // 保留渲染错误在重新加载后恢复的行为。
  return (
    <ErrorBoundary>
      <Chart {...chartProps} {...pivotTableProps} reportData={renderModel.rendererData} />
    </ErrorBoundary>
  );
}

export default function ChartHost(props) {
  // 状态切换时保留边界，接住图表卸载阶段抛出的异常。
  return (
    <ErrorBoundary>
      <ChartContent {...props} />
    </ErrorBoundary>
  );
}
