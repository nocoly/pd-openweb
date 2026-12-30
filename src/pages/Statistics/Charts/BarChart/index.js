import React, { useMemo } from 'react';
import _ from 'lodash';
import { isFormatNumber } from 'statistics/common/controlUtils';
import ChartSummary from '../ChartSummary';
import { formatControlInfo, formatYaxisList } from '../common';
import { applyGroupSort } from '../groupSort';
import PlotChart from '../PlotChart';
import { getBarOptions } from './options';
import { formatChartData } from './transform';

export { formatChartData, formatDataCount, formatStackedScaleData } from './transform';

const chartModeKeys = ['showChartType', 'isPile', 'isPerPile'];

function getInteractions(props) {
  const { displaySetup, style, xaxes, split } = props.reportData;
  return {
    viewOriginalData: !!(displaySetup.showRowList && props.isViewOriginalData),
    autoLinkage: !!(
      props.isLinkageData &&
      !(_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length === 0) &&
      (xaxes.controlId || split.controlId)
    ),
  };
}

function getClickSelection({ data, gEvent }, props) {
  const currentData = data.data;
  const { reportData, isMobile } = props;
  const { xaxes, split, appId, reportId, name, reportType, style } = reportData;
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
    const value = currentData.name ? currentData.originalId : '';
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
    offset: { x: gEvent.x + (isMobile ? -100 : 20), y: gEvent.y },
    match: param,
    linkageMatch,
  };
}

function BarSummary({ reportData }) {
  const { map, summary, yaxisList, xaxes, split, displaySetup } = reportData;
  const metricList = useMemo(
    () => formatYaxisList(formatChartData(map, yaxisList, split.controlId, xaxes.controlId), yaxisList),
    [map, yaxisList, split.controlId, xaxes.controlId],
  );
  return displaySetup.showTotal ? <ChartSummary summary={summary} metricList={metricList} multiple /> : null;
}

const definition = {
  getType: props => (props.reportData.displaySetup.showChartType === 1 ? 'Column' : 'Bar'),
  getMode: props => _.pick(props.reportData.displaySetup, chartModeKeys),
  getOptions: getBarOptions,
  beforeRender: ({ chart, options, type }) =>
    applyGroupSort(chart, {
      direction: options.isGroup && !options.isStack ? options.groupSortDirection : 0,
      categoryField: 'originalId',
      valueField: 'value',
      seriesField: options.seriesField,
      widthRatio: type === 'bar' ? options.barWidthRatio : options.columnWidthRatio,
      marginRatio: options.marginRatio,
    }),
  getSelection: getClickSelection,
  getInteractions,
  Summary: BarSummary,
};

export default function BarChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
