import React, { useMemo } from 'react';
import _ from 'lodash';
import { Flex } from 'ming-ui/antd-components';
import { isFormatNumber } from 'statistics/common/controlUtils';
import { reportTypes } from 'src/utils/domain/statistics/reportTypes';
import { formatChartData as formatBarChartData } from '../BarChart/transform';
import ChartSummary from '../ChartSummary';
import { formatControlInfo, formatYaxisList } from '../common';
import { applyGroupSort } from '../groupSort';
import { formatChartData as formatLineChartData } from '../LineChart/transform';
import PlotChart from '../PlotChart';
import { getDualAxesChartOptions } from './options';

function getDualAxesChartSelection(data, props) {
  const { reportData, isMobile } = props;
  const { xaxes, split, rightY, appId, reportId, name, reportType, style } = reportData;
  const rightYSplit = rightY.split;
  const event = data.gEvent;
  const currentData = data.data;
  const isRight = 'rightValue' in currentData.data;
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

  if (split.controlId && !isRight) {
    const isNumber = isFormatNumber(split.controlType);
    const value = currentData.data.groupKey;
    param[split.cid] = isNumber && value ? Number(value) : value;
    if (!xaxes.cid) {
      linkageMatch.value = currentData.data.originalId;
    }

    linkageMatch.filters.push({
      controlId: split.controlId,
      values: [param[split.cid]],
      controlName: split.controlName,
      controlValue: formatControlInfo(currentData.data.groupName).name,
      type: split.controlType,
      control: split,
    });
  }

  if (rightYSplit.controlId && isRight) {
    const isNumber = isFormatNumber(rightYSplit.controlType);
    const value = currentData.data.groupKey;
    param[rightYSplit.cid] = isNumber && value ? Number(value) : value;
    if (!xaxes.cid) {
      linkageMatch.value = currentData.data.originalId;
    }

    linkageMatch.filters.push({
      controlId: rightYSplit.controlId,
      values: [param[rightYSplit.cid]],
      controlName: rightYSplit.controlName,
      controlValue: formatControlInfo(currentData.data.groupName).name,
      type: rightYSplit.controlType,
      control: rightYSplit,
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

function renderGeometry(plot) {
  const { chart, options } = plot;
  const { xField, yField, geometryOptions } = options;
  const leftConfig = geometryOptions?.[0];
  const leftView = chart.views[0];

  if (leftView && leftConfig?.geometry === 'column') {
    applyGroupSort(leftView, {
      direction: leftConfig.groupSortDirection,
      categoryField: xField,
      valueField: yField[0],
      seriesField: leftConfig.seriesField,
      widthRatio: leftConfig.columnWidthRatio,
      marginRatio: leftConfig.marginRatio,
    });
  }

  if (leftConfig?.geometry !== 'line' || !leftConfig.area) {
    return;
  }

  if (!leftView || leftView.geometries.some(geometry => geometry.type === 'area')) {
    return;
  }

  // G2Plot 双轴图只内置柱和线，在同一视图补充面积以共享坐标和图例筛选。
  const area = leftView
    .area({
      connectNulls: leftConfig.connectNulls,
    })
    .position(`${xField}*${yField[0]}`)
    .color(leftConfig.seriesField, leftConfig.color)
    .shape(leftConfig.smooth ? 'smooth' : 'area')
    .style({
      fillOpacity: 0.25,
    })
    .tooltip(false);
  area.container.toBack();
}

function Summary({ reportData }) {
  const { map, contrastMap, yaxisList, displaySetup, split, xaxes, rightY, yreportType, summary } = reportData;
  const leftMetrics = useMemo(
    () =>
      formatYaxisList(
        yreportType === reportTypes.LineChart
          ? formatLineChartData(map, yaxisList, displaySetup, split.controlId)
          : formatBarChartData(map, yaxisList, split.controlId, xaxes.controlId),
        yaxisList,
      ),
    [map, yaxisList, displaySetup, split.controlId, xaxes.controlId, yreportType],
  );
  const rightMetrics = useMemo(
    () =>
      formatYaxisList(formatLineChartData(contrastMap, rightY.yaxisList, {}, rightY.split.controlId), rightY.yaxisList),
    [contrastMap, rightY.yaxisList, rightY.split.controlId],
  );
  if (!displaySetup.showTotal && !rightY.summary.showTotal) return null;
  return (
    <Flex justify="space-between" gap={10}>
      {displaySetup.showTotal && <ChartSummary summary={summary} metricList={leftMetrics} multiple />}
      {rightY.summary.showTotal && (
        <Flex flex={1} justify="flex-end">
          <ChartSummary summary={rightY.summary} metricList={rightMetrics} multiple />
        </Flex>
      )}
    </Flex>
  );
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
  getType: () => 'DualAxes',
  getMode: props => [
    props.reportData.yreportType,
    _.pick(props.reportData.displaySetup, ['showChartType', 'isPile', 'isPerPile', 'isAccumulate']),
    _.pick(props.reportData.rightY.display, ['isAccumulate', 'accumulatePerPile', 'isPile']),
  ],
  getOptions: getDualAxesChartOptions,
  getSelection: getDualAxesChartSelection,
  getInteractions,
  Summary,
  beforeRender: renderGeometry,
};

export default function DualAxesChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
