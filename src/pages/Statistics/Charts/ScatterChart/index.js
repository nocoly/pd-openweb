import React from 'react';
import _ from 'lodash';
import { isFormatNumber } from 'statistics/common/controlUtils';
import ChartSummary from '../ChartSummary';
import PlotChart from '../PlotChart';
import { getScatterChartOptions } from './options';

export { formatChartData, getControlRanges, getRangeMidpoint } from './transform';

function getScatterChartSelection(event, props) {
  const { reportData, isMobile } = props;
  const { xaxes, split, appId, reportId, name, reportType, style, map } = reportData;
  const currentData = event.data.data;
  const gEvent = event.gEvent;
  const param = {};
  const linkageMatch = {
    sheetId: appId,
    reportId,
    reportName: name,
    reportType,
    filters: [],
  };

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
    const value = currentData[split.controlId];
    param[split.cid] = isNumber && value ? Number(value) : value;
    linkageMatch.filters.push({
      controlId: split.controlId,
      values: [param[split.cid]],
      controlName: split.controlName,
      controlValue: _.get(
        _.find(map, {
          originalKey: value,
        }),
        'key',
      ),
      type: split.controlType,
      control: xaxes,
    });
  }

  if (_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length) {
    linkageMatch.onlyChartIds = style.autoLinkageChartObjectIds;
  }

  return {
    offset: {
      x: gEvent.x + (isMobile ? -100 : 0),
      y: gEvent.y + 20,
    },
    match: param,
    linkageMatch,
  };
}

function Summary({ reportData }) {
  const { yaxisList, summary, displaySetup } = reportData;
  return displaySetup.showTotal ? <ChartSummary summary={summary} metricList={yaxisList} /> : null;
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
  getType: () => 'Scatter',
  getOptions: getScatterChartOptions,
  getSelection: getScatterChartSelection,
  getInteractions,
  Summary,
};

export default function ScatterChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
