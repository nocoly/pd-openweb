import React, { useMemo } from 'react';
import cx from 'classnames';
import { Col, Flex, Row } from 'ming-ui/antd-components';
import { formatrChartValue, getChartColors } from '../common';
import usePlotChart from '../usePlotChart';
import { formatProgressPercent, getProgressChartOptions } from './options';

const getControlMinAndMax = map => {
  const data = {};

  for (const controlId in map) {
    const targetValue = map[controlId].targetValue;
    data[controlId] = { min: 0, max: targetValue, center: targetValue / 2 };
  }

  return data;
};

const getSizeTarget = element => element.closest('.chartWrapper');
const definition = {
  getType: ({ reportData }) =>
    reportData.displaySetup.showChartType === 2
      ? 'RingProgress'
      : reportData.displaySetup.showChartType === 3
        ? 'Liquid'
        : 'Progress',
  getOptions: getProgressChartOptions,
  sizeSensitive: true,
  getSizeTarget,
  getSize: element => ({ width: element.clientWidth, height: getSizeTarget(element).clientHeight }),
};
// G2Plot 挂载前容器为空，需要覆盖 Flex 的 :empty 隐藏规则才能测量尺寸。
const barStyle = { display: 'flex', flex: 1, minWidth: 0, borderRadius: 2, height: 18, overflow: 'hidden' };
const ringStyle = { display: 'flex', width: '100%' };
const percentageStyle = { lineHeight: '18px' };
const scrollStyle = { overflowY: 'scroll', minHeight: 0 };
const containerStyle = { minHeight: 0 };

function ProgressItem(props) {
  const { mobileCount = 1, layoutType, reportData, isMobile, data, yAxis } = props;
  const { displaySetup, style, yaxisList } = reportData;
  const { columnCount = 1, currentValueName = _l('实际'), targetValueName = _l('目标') } = style;
  const count = isMobile || layoutType === 'mobile' ? mobileCount : columnCount;
  const isRingChart = [2, 3].includes(displaySetup.showChartType);
  const chartEl = usePlotChart(props, definition);

  return (
    <Col span={Math.ceil(24 / count)}>
      <Flex vertical gap={7}>
        {!isRingChart && <div className="Font13 textSecondary">{yAxis.rename || yAxis.controlName}</div>}
        <Flex align="center" justify="center" gap={12} className={isRingChart ? undefined : 'printStatisticSign'}>
          <Flex align="center" justify="center" style={isRingChart ? ringStyle : barStyle} ref={chartEl} />
          {!isRingChart && (
            <div className="Font20 ellipsis bold textPrimary" style={percentageStyle}>
              {formatProgressPercent(data.value / (data.targetValue || 1), yaxisList[0])}
            </div>
          )}
        </Flex>
        {!isRingChart && (
          <div className="Font13 textPrimary">
            {displaySetup.showNumber &&
              `${currentValueName}: ${formatrChartValue(data.value || 0, false, yaxisList, '', false)}`}
            {displaySetup.showNumber && displaySetup.showDimension && ' | '}
            {displaySetup.showDimension &&
              `${targetValueName}: ${formatrChartValue(data.targetValue || 0, false, yaxisList, '', false)}`}
          </div>
        )}
      </Flex>
    </Col>
  );
}

export default function ProgressChart(props) {
  const { themeColor, projectId, customPageConfig = {}, reportData, isThumbnail } = props;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light' } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const { map, yaxisList, config, displaySetup } = reportData;
  const { targetList } = config;
  const styleConfig = reportData.style || {};
  const style =
    chartColor && chartColorIndex >= (styleConfig.chartColorIndex || 0)
      ? { ...styleConfig, ...chartColor }
      : styleConfig;
  const colors = getChartColors(style, themeColor, projectId);
  const controlMinAndMax = useMemo(() => getControlMinAndMax(map), [map]);

  return (
    <Flex
      flex={1}
      align={style.allowScroll ? 'flex-start' : 'center'}
      justify="center"
      className={cx('chartWrapper', { overflowHidden: yaxisList.length === 1 })}
      style={style.allowScroll ? scrollStyle : containerStyle}
    >
      <Row gutter={[8, [2, 3].includes(displaySetup.showChartType) ? 10 : 24]} className="w100">
        {yaxisList.map((yAxis, index) => (
          <ProgressItem
            key={yAxis.controlId}
            {...props}
            color={map[yAxis.controlId] ? colors[index % colors.length] : null}
            data={map[yAxis.controlId] || { value: 0, targetValue: targetList[index] ? targetList[index].value : 0 }}
            controlMinAndMax={controlMinAndMax}
            isDark={isDark}
            yAxis={yAxis}
          />
        ))}
      </Row>
    </Flex>
  );
}
