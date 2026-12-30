import React, { useMemo } from 'react';
import { isFormatNumber } from 'statistics/common/controlUtils';
import ChartSummary from '../ChartSummary';
import { formatYaxisList } from '../common';
import PlotChart from '../PlotChart';
import { WATERFALL_TOTAL } from './config';
import { getWaterfallOptions } from './options';
import { formatWaterfallData } from './transform';

export function getWaterfallSelection({ data, gEvent }, props) {
  const point = data.data;
  if (point.categoryId === WATERFALL_TOTAL) return null;
  const { xaxes, appId, reportId, name, reportType, style = {} } = props.reportData;
  if (!xaxes?.cid) return null;
  const value =
    isFormatNumber(xaxes.controlType) && point.originalId !== '' ? Number(point.originalId) : point.originalId;
  return {
    offset: { x: gEvent.x + (props.isMobile ? -100 : 20), y: gEvent.y },
    match: { [xaxes.cid]: value },
    linkageMatch: {
      sheetId: appId,
      reportId,
      reportName: name,
      reportType,
      value: point.originalId,
      ...(style.autoLinkageChartObjectIds?.length ? { onlyChartIds: style.autoLinkageChartObjectIds } : {}),
      filters: [
        {
          controlId: xaxes.controlId,
          values: [value],
          controlName: xaxes.controlName,
          controlValue: point.name,
          type: xaxes.controlType,
          control: xaxes,
        },
      ],
    },
  };
}

function Summary({ reportData }) {
  const { map, yaxisList, displaySetup, summary } = reportData;
  const metricList = useMemo(() => formatYaxisList(formatWaterfallData(map, yaxisList), yaxisList), [map, yaxisList]);
  return displaySetup.showTotal ? <ChartSummary summary={summary} metricList={metricList} /> : null;
}

const definition = {
  getType: () => 'Waterfall',
  getOptions: getWaterfallOptions,
  getSelection: getWaterfallSelection,
  getInteractions: ({ reportData, isViewOriginalData, isLinkageData }) => ({
    viewOriginalData: Boolean(reportData.displaySetup.showRowList && isViewOriginalData),
    autoLinkage: Boolean(
      isLinkageData &&
        reportData.xaxes?.controlId &&
        !(
          Array.isArray(reportData.style?.autoLinkageChartObjectIds) &&
          reportData.style.autoLinkageChartObjectIds.length === 0
        ),
    ),
  }),
  Summary,
};

export default function WaterfallChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
