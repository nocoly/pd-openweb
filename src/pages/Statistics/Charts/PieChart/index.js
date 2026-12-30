import React, { useMemo } from 'react';
import _ from 'lodash';
import { isFormatNumber } from 'statistics/common/controlUtils';
import ChartSummary from '../ChartSummary';
import { formatYaxisList } from '../common';
import PlotChart from '../PlotChart';
import { getPieChartOptions } from './options';
import { formatChartData, formatChartMap } from './transform';

export { formatChartData, formatChartMap } from './transform';

function getPieChartSelection(data, props) {
  const { reportData, isMobile } = props;
  const { xaxes, appId, reportId, name, reportType, style } = reportData;
  const event = data.gEvent;
  const currentData = data.data;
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
    const value = currentData.data.originalId;
    param[xaxes.cid] = isNumber && value ? Number(value) : value;
    linkageMatch.value = value;
    linkageMatch.filters.push({
      controlId: xaxes.controlId,
      values: [param[xaxes.cid]],
      controlName: xaxes.controlName,
      controlValue: currentData.data.name,
      type: xaxes.controlType,
      control: xaxes,
    });
  }

  if (_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length) {
    linkageMatch.onlyChartIds = style.autoLinkageChartObjectIds;
  }

  return {
    offset: {
      x: event.x + (isMobile ? -100 : 20),
      y: event.y,
    },
    match: param,
    linkageMatch,
  };
}

function Summary({ reportData }) {
  const { map, yaxisList, xaxes, summary, displaySetup } = reportData;
  const metricList = useMemo(
    () =>
      formatYaxisList(
        xaxes.controlId ? formatChartData(_.get(map[0], 'value')) : formatChartMap(map, yaxisList),
        yaxisList,
      ),
    [map, yaxisList, xaxes.controlId],
  );
  return displaySetup.showTotal && displaySetup.showChartType === 2 ? (
    <ChartSummary summary={summary} metricList={metricList} />
  ) : null;
}

function getInteractions(props) {
  const { displaySetup, style, xaxes, map } = props.reportData;
  return {
    viewOriginalData: Boolean(displaySetup.showRowList && props.isViewOriginalData && map.length),
    autoLinkage: Boolean(
      props.isLinkageData &&
        !(_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length === 0) &&
        xaxes.controlId &&
        map.length,
    ),
  };
}

const definition = {
  getType: () => 'Pie',
  getMode: props => props.reportData.displaySetup.showChartType,
  getOptions: getPieChartOptions,
  getSelection: getPieChartSelection,
  getInteractions,
  Summary,
  sizeSensitive: true,
};

export default function PieChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
