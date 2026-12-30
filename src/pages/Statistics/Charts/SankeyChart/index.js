import React from 'react';
import { Flex } from 'ming-ui/antd-components';
import { WithoutData } from '../../components/ChartStatus';
import ChartSummary from '../ChartSummary';
import { formatYaxisList } from '../common';
import PlotChart from '../PlotChart';
import { getSankeyStyle } from './config';
import { getSankeyOptions } from './options';
import { formatSankeyData, getSankeySelection } from './transform';

const wrapperStyle = { minHeight: 0, minWidth: 0 };
const categoriesStyle = { position: 'relative', height: 24, marginInline: 8, flexShrink: 0 };

function CategoryLabels({ levels }) {
  return (
    <div style={categoriesStyle}>
      {levels.map((axis, index) => (
        <span
          key={axis.controlId}
          className="ellipsis textSecondary"
          title={axis.rename || axis.controlName}
          style={{
            position: 'absolute',
            width: `${100 / levels.length}%`,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            textAlign: index === 0 ? 'left' : index === levels.length - 1 ? 'right' : 'center',
            left: `${(index * 100) / (levels.length - 1)}%`,
            transform: `translateX(${index === 0 ? 0 : index === levels.length - 1 ? -100 : -50}%)`,
          }}
        >
          {axis.rename || axis.controlName}
        </span>
      ))}
    </div>
  );
}

function Summary({ reportData }) {
  const { displaySetup = {}, summary = {}, yaxisList = [], levels = [], style = {} } = reportData;
  return (
    <>
      {displaySetup.showTotal && (
        <ChartSummary summary={summary} metricList={formatYaxisList([{ value: summary.sum }], yaxisList)} />
      )}
      {getSankeyStyle(style.sankey).categoryLabelPosition === 'top' && <CategoryLabels levels={levels} />}
    </>
  );
}

const definition = {
  getType: () => 'Sankey',
  getOptions: getSankeyOptions,
  getInteractions: ({ isLinkageData, isViewOriginalData, reportData }) => ({
    viewOriginalData: Boolean(isViewOriginalData && reportData.displaySetup?.showRowList),
    autoLinkage: Boolean(isLinkageData && reportData.style?.autoLinkageChartObjectIds?.length !== 0),
  }),
  getSelection: ({ data, gEvent = {} }, { reportData, isMobile }) => {
    const selection = getSankeySelection(data.data, reportData);
    return selection && { ...selection, offset: { x: gEvent.x + (isMobile ? -100 : 20), y: gEvent.y } };
  },
  Summary,
};

export default function SankeyChart(props) {
  const { levels = [], style = {} } = props.reportData;
  const graph = formatSankeyData(props.reportData);
  const sankey = getSankeyStyle(style.sankey);
  const maxNodes = Math.max(
    0,
    ...(Array.isArray(levels)
      ? levels.map((axis, level) => graph.nodes.filter(node => node.level === level && node.name !== null).length)
      : []),
  );
  let message;
  if (graph.error === 'negative') message = _l('桑基图不支持负数，请调整数值或筛选条件');
  else if (graph.error) message = _l('图表数据异常');
  else if (sankey.nodeWidthRatio >= 1 || sankey.nodePaddingRatio * (maxNodes - 1) >= 1)
    message = _l('节点宽度或上下间距过大，请调小后重试');
  if (message)
    return (
      <Flex flex={1} align="center" justify="center" className="textSecondary">
        {message}
      </Flex>
    );
  if (!graph.links.length) return <WithoutData />;

  return (
    <Flex vertical flex={1} style={wrapperStyle}>
      <PlotChart {...props} definition={definition} />
      {sankey.categoryLabelPosition === 'bottom' && <CategoryLabels levels={levels} />}
    </Flex>
  );
}
