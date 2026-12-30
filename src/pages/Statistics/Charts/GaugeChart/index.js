import React from 'react';
import { Flex } from 'ming-ui/antd-components';
import usePlotChart from '../usePlotChart';
import { getGaugeChartOptions, registerGaugeShape } from './options';

export { replaceColor } from './options';

const definition = {
  getType: () => 'Gauge',
  getMode: props => props.reportData.displaySetup.showChartType,
  getOptions: getGaugeChartOptions,
  prepare: registerGaugeShape,
  sizeSensitive: true,
};
const chartStyle = { flex: 1, minHeight: 0, minWidth: 0 };

export default function GaugeChart(props) {
  const chartEl = usePlotChart(props, definition);
  return (
    <Flex vertical flex={1} className="chartWrapper">
      <div ref={chartEl} style={chartStyle} />
    </Flex>
  );
}
