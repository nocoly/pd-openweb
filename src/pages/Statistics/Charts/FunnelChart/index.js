import React, { useMemo } from 'react';
import _ from 'lodash';
import { isFormatNumber } from 'statistics/common/controlUtils';
import ChartSummary from '../ChartSummary';
import { formatYaxisList } from '../common';
import PlotChart from '../PlotChart';
import { getFunnelChartOptions } from './options';
import { formatChartData } from './transform';

export { formatChartData, mergeTimeComparisonData } from './transform';

function getFunnelChartSelection({ data, gEvent }, props) {
  const { reportData, isMobile } = props;
  const { xaxes, displaySetup, appId, reportId, name, reportType, style } = reportData;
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
    const value = currentData.id;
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
  const { map, displaySetup, xaxes, yaxisList, summary } = reportData;
  const metricList = useMemo(
    () => formatYaxisList(formatChartData(map, displaySetup, xaxes, yaxisList), yaxisList),
    [map, displaySetup, xaxes, yaxisList],
  );
  return displaySetup.showTotal ? <ChartSummary summary={summary} metricList={metricList} /> : null;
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
  getType: () => 'Funnel',
  getMode: props => [
    props.reportData.displaySetup.showChartType,
    props.reportData.displaySetup.isAccumulate,
    !!props.reportData.contrastMap.length,
  ],
  getOptions: getFunnelChartOptions,
  getSelection: getFunnelChartSelection,
  getInteractions,
  Summary,
};

export default function FunnelChart(props) {
  return <PlotChart {...props} definition={definition} />;
}
