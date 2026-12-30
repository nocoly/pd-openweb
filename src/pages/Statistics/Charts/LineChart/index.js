import React, { useMemo } from 'react';
import _ from 'lodash';
import { isFormatNumber } from 'statistics/common/controlUtils';
import ChartSummary from '../ChartSummary';
import { formatControlInfo, formatYaxisList } from '../common';
import PlotChart from '../PlotChart';
import { getLineChartOptions } from './options';
import { formatChartData } from './transform';

export { formatChartData } from './transform';

function getLineChartSelection({ data, gEvent }, props) {
  const { reportData, isMobile } = props;
  const { xaxes, split, displaySetup, appId, reportId, name, reportType, style } = reportData;
  const { contrastType } = displaySetup;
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
    const value = currentData.originalId;
    param[xaxes.cid] = contrastType ? currentData.originalName : isNumber && value ? Number(value) : value;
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
      controlValue: _.get(formatControlInfo(currentData.groupName), 'name'),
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
    contrastType: currentData.isContrast ? contrastType : undefined,
    match: param,
    linkageMatch,
  };
}

function Summary({ reportData }) {
  const { map, yaxisList, displaySetup, split, summary } = reportData;
  const metricList = useMemo(
    () => formatYaxisList(formatChartData(map, yaxisList, displaySetup, split.controlId), yaxisList),
    [map, yaxisList, displaySetup, split.controlId],
  );
  return displaySetup.showTotal ? <ChartSummary summary={summary} metricList={metricList} multiple /> : null;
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
  getType: props => (props.reportData.displaySetup.showChartType === 2 ? 'Area' : 'Line'),
  getMode: props =>
    _.pick(props.reportData.displaySetup, [
      'showChartType',
      'isPile',
      'isPerPile',
      'isAccumulate',
      'accumulatePerPile',
    ]),
  getOptions: getLineChartOptions,
  getSelection: getLineChartSelection,
  getInteractions,
  Summary,
};

export default function LineChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
