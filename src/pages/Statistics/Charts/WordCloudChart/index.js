import React, { useMemo } from 'react';
import _ from 'lodash';
import { isFormatNumber } from 'statistics/common/controlUtils';
import { formatChartData } from '../BarChart/transform';
import ChartSummary from '../ChartSummary';
import { formatYaxisList } from '../common';
import PlotChart from '../PlotChart';
import { getWordCloudChartOptions } from './options';

function getWordCloudChartSelection(data, props) {
  const { reportData, isMobile } = props;
  const { xaxes, appId, reportId, name, reportType, style } = reportData;
  const event = data.gEvent;
  const currentData = data.data.data;
  if (!currentData.datum) return null;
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
    const value = currentData.datum.originalId;
    param[xaxes.cid] = isNumber && value ? Number(value) : value;
    linkageMatch.value = value;
    linkageMatch.filters.push({
      controlId: xaxes.controlId,
      values: [param[xaxes.cid]],
      controlName: xaxes.controlName,
      controlValue: currentData.datum.name,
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
  const { map, yaxisList, summary, displaySetup } = reportData;
  const metricList = useMemo(() => formatYaxisList(formatChartData(map, yaxisList), yaxisList), [map, yaxisList]);
  return displaySetup.showTotal ? <ChartSummary summary={summary} metricList={metricList} /> : null;
}

function getInteractions(props) {
  const { displaySetup, style } = props.reportData;
  return {
    viewOriginalData: Boolean(displaySetup.showRowList && props.isViewOriginalData),
    autoLinkage: Boolean(
      props.isLinkageData &&
        !(_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length === 0),
    ),
  };
}

const definition = {
  getType: () => 'WordCloud',
  getOptions: getWordCloudChartOptions,
  getSelection: getWordCloudChartSelection,
  getInteractions,
  Summary,
};

export default function WordCloudChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
