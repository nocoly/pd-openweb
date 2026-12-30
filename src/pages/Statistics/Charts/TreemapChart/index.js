import React from 'react';
import { isFormatNumber } from 'statistics/common/controlUtils';
import { WithoutData } from 'statistics/components/ChartStatus';
import ChartSummary from '../ChartSummary';
import { formatYaxisList } from '../common';
import PlotChart from '../PlotChart';
import { getTreemapOptions, registerTreemapLabelLayout } from './options';
import { formatTreemapData, getTreemapOtherMatch } from './transform';

export function getTreemapSelection({ data, gEvent }, { reportData, isMobile }) {
  const row = data.data;
  const { xaxes = {}, style = {}, appId, reportId, name, reportType } = reportData;
  if (!xaxes.cid) return null;
  const offset = { x: gEvent.x + (isMobile ? -100 : 20), y: gEvent.y };

  if (row.isOther) {
    const match = getTreemapOtherMatch(reportData);
    return match ? { offset, match } : null;
  }

  const value = isFormatNumber(xaxes.controlType) && row.originalId ? Number(row.originalId) : row.originalId;
  return {
    offset,
    match: { [xaxes.cid]: value },
    linkageMatch: {
      sheetId: appId,
      reportId,
      reportName: name,
      reportType,
      value: row.originalId,
      ...(style.autoLinkageChartObjectIds?.length ? { onlyChartIds: style.autoLinkageChartObjectIds } : {}),
      filters: [
        {
          controlId: xaxes.controlId,
          values: [value],
          controlName: xaxes.controlName,
          controlValue: row.name,
          type: xaxes.controlType,
          control: xaxes,
        },
      ],
    },
  };
}

function Summary({ reportData }) {
  const { summary = {}, displaySetup = {}, yaxisList = [] } = reportData;
  return displaySetup.showTotal ? (
    <ChartSummary summary={summary} metricList={formatYaxisList(formatTreemapData(reportData), yaxisList)} />
  ) : null;
}

const definition = {
  getType: () => 'Treemap',
  optionPropKeys: ['isViewOriginalData', 'isLinkageData'],
  getOptions: getTreemapOptions,
  prepare: registerTreemapLabelLayout,
  getSelection: getTreemapSelection,
  getInteractions: ({ reportData, isViewOriginalData, isLinkageData }) => ({
    viewOriginalData: Boolean(isViewOriginalData && reportData.displaySetup?.showRowList),
    autoLinkage: Boolean(
      isLinkageData && reportData.xaxes?.controlId && reportData.style?.autoLinkageChartObjectIds?.length !== 0,
    ),
  }),
  Summary,
};

export default function TreemapChart(props) {
  return formatTreemapData(props.reportData).length ? (
    <PlotChart {...props} definition={definition} />
  ) : (
    <WithoutData />
  );
}
