import React from 'react';
import _ from 'lodash';
import { Flex } from 'ming-ui/antd-components';
import { isFormatNumber } from 'statistics/common/controlUtils';
import ChartSummary from '../ChartSummary';
import PlotChart from '../PlotChart';
import { getBidirectionalBarChartOptions } from './options';

function getBidirectionalBarChartSelection(event, props, options) {
  const { reportData, isMobile } = props;
  const { xaxes, appId, reportId, name, reportType, style } = reportData;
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
  const { data = [] } = options;

  if (xaxes.cid) {
    const isNumber = isFormatNumber(xaxes.controlType);
    const value = currentData.originalId;
    param[xaxes.cid] = isNumber && value ? Number(value) : value;
    linkageMatch.value = value;
    linkageMatch.filters.push({
      controlId: xaxes.controlId,
      values: [param[xaxes.cid]],
      controlName: xaxes.controlName,
      controlValue:
        _.get(
          _.find(data, {
            originalId: value,
          }),
          'name',
        ) || value,
      type: xaxes.controlType,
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
  const { summary, yaxisList, rightY } = reportData;
  if (!summary.showTotal && !rightY.summary.showTotal) return null;
  return (
    <Flex justify="space-between" gap={10}>
      {summary.showTotal && <ChartSummary summary={summary} metricList={yaxisList} hideEmptyValue={false} />}
      {rightY.summary.showTotal && (
        <Flex flex={1} justify="flex-end">
          <ChartSummary summary={rightY.summary} metricList={rightY.yaxisList} hideEmptyValue={false} />
        </Flex>
      )}
    </Flex>
  );
}

function getInteractions(props) {
  const { displaySetup, style, xaxes } = props.reportData;
  return {
    viewOriginalData: Boolean(displaySetup.showRowList && props.isViewOriginalData),
    autoLinkage: Boolean(
      props.isLinkageData &&
        !(_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length === 0) &&
        xaxes.controlId,
    ),
  };
}

const definition = {
  getType: () => 'BidirectionalBar',
  getMode: props => props.reportData.displaySetup.showChartType,
  getOptions: getBidirectionalBarChartOptions,
  getSelection: getBidirectionalBarChartSelection,
  getInteractions,
  Summary,
};

export default function BidirectionalBarChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
