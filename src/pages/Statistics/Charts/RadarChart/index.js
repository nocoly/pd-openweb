import React, { useMemo } from 'react';
import _ from 'lodash';
import { isFormatNumber } from 'statistics/common/controlUtils';
import ChartSummary from '../ChartSummary';
import { formatControlInfo, formatYaxisList } from '../common';
import PlotChart from '../PlotChart';
import { getRadarChartOptions } from './options';
import { formatChartData } from './transform';

export { formatChartData } from './transform';

function getRadarChartSelection({ data, gEvent }, props) {
  const { reportData, isMobile } = props;
  const { xaxes, split, appId, reportId, name, reportType, style } = reportData;
  const currentData = data.data;
  const param = {};
  const linkageMatch = {
    sheetId: appId,
    reportId,
    reportName: name,
    reportType,
    filters: [],
  };

  if (_.isArray(currentData)) {
    return;
  }

  if (xaxes.cid) {
    const isNumber = isFormatNumber(xaxes.controlType);
    const value = currentData.originalId;
    param[xaxes.cid] = isNumber && value ? Number(value) : value;
    linkageMatch.value = value;
    linkageMatch.filters.push({
      controlId: xaxes.controlId,
      values: [param[xaxes.cid]],
      controlName: xaxes.controlName,
      controlValue: currentData.name,
      type: xaxes.controlType,
      control: xaxes,
    });
  }

  if (split.controlId) {
    const isNumber = isFormatNumber(split.controlType);
    const value = currentData.groupKey;
    param[split.cid] = isNumber && value ? Number(value) : value;
    if (!xaxes.cid) {
      linkageMatch.value = currentData.originalId;
    }

    linkageMatch.filters.push({
      controlId: split.controlId,
      values: [param[split.cid]],
      controlName: split.controlName,
      controlValue: formatControlInfo(currentData.groupName).name,
      type: split.controlType,
      control: split,
    });
  }

  if (_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length) {
    linkageMatch.onlyChartIds = style.autoLinkageChartObjectIds;
  }

  return {
    offset: {
      x: gEvent.x + (isMobile ? -100 : 20),
      y: gEvent.y,
    },
    match: param,
    linkageMatch,
  };
}

function Summary({ reportData }) {
  const { map, yaxisList, displaySetup, split, xaxes, summary } = reportData;
  const metricList = useMemo(
    () =>
      formatYaxisList(
        formatChartData(
          map,
          yaxisList,
          split.controlId,
          xaxes.controlId,
          displaySetup.ydisplay.minValue,
          displaySetup.ydisplay.maxValue,
        ),
        yaxisList,
      ),
    [map, yaxisList, displaySetup.ydisplay.minValue, displaySetup.ydisplay.maxValue, split.controlId, xaxes.controlId],
  );
  return displaySetup.showTotal ? <ChartSummary summary={summary} metricList={metricList} /> : null;
}

function getInteractions(props) {
  const { displaySetup, style, xaxes, split } = props.reportData;
  return {
    viewOriginalData: Boolean(displaySetup.showRowList && props.isViewOriginalData),
    autoLinkage: Boolean(
      props.isLinkageData &&
        !(_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length === 0) &&
        (xaxes.controlId || split.controlId),
    ),
  };
}

const definition = {
  getType: () => 'Radar',
  getOptions: getRadarChartOptions,
  getSelection: getRadarChartSelection,
  getInteractions,
  Summary,
};

export default function RadarChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
