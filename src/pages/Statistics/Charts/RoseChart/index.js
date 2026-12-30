import React from 'react';
import _ from 'lodash';
import { Flex, Tooltip } from 'ming-ui/antd-components';
import { isFormatNumber } from 'statistics/common/controlUtils';
import { formatSummaryName } from 'statistics/common/reportDataUtils';
import { formatrChartValue, formatYaxisList } from '../common';
import { applyGroupSort } from '../groupSort';
import PlotChart from '../PlotChart';
import { getRoseOptions } from './options';
import { applyRoseGroupSize, registerRoseShape, ROSE_SHAPE_NAME } from './transform';

function getInteractions(props) {
  const { displaySetup = {}, style = {}, xaxes = {}, split = {} } = props.reportData;
  return {
    viewOriginalData: Boolean(displaySetup.showRowList && props.isViewOriginalData),
    autoLinkage: Boolean(
      props.isLinkageData &&
        !(_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length === 0) &&
        (xaxes.controlId || split.controlId),
    ),
  };
}

function getClickSelection({ data, gEvent }, props) {
  const currentData = data.data;
  const { reportData, isMobile } = props;
  const { xaxes = {}, split = {}, appId, reportId, name, reportType, style = {} } = reportData;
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
    const value = currentData.groupKey;
    param[split.cid] = isNumber && value ? Number(value) : value;
    if (!xaxes.cid) {
      linkageMatch.value = currentData.originalId;
    }

    linkageMatch.filters.push({
      controlId: split.controlId,
      values: [param[split.cid]],
      controlName: split.controlName,
      controlValue: currentData.groupName,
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

function RoseSummary({ reportData }) {
  const { summary = {}, displaySetup = {}, yaxisList = [] } = reportData;
  const metricList = formatYaxisList([{ value: summary.sum }], yaxisList);
  const count = formatrChartValue(summary.sum, false, metricList);

  return displaySetup.showTotal ? (
    <Flex align="baseline" gap={4} className="summaryWrap">
      <span>{formatSummaryName(summary)}:</span>
      <Tooltip title={summary.sum?.toLocaleString()}>
        <span className="count">{count || 0}</span>
      </Tooltip>
    </Flex>
  ) : null;
}

const definition = {
  getType: () => 'Rose',
  getMode: ({ reportData }) => {
    if (!reportData.split?.controlId) return 'single';
    return reportData.displaySetup?.isPile === true ? 'stack' : 'group';
  },
  getOptions: props => getRoseOptions(props, ROSE_SHAPE_NAME),
  prepare: ({ G2 }) => registerRoseShape(G2),
  beforeRender: ({ chart, options }) => {
    applyGroupSort(chart, {
      direction: options.groupSortDirection,
      categoryField: options.xField,
      // 空值占位扇区的绘图半径经过替换，排序使用原始指标值。
      valueField: 'originalValue',
      seriesField: options.seriesField,
      // 与 G2Plot Rose adaptor 的分组间距保持一致。
      marginRatio: 1,
    });
    applyRoseGroupSize({ chart, options });
  },
  getSelection: getClickSelection,
  getInteractions,
  Summary: RoseSummary,
};

export default function RoseChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
