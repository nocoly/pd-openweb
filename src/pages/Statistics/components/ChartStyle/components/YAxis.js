import React, { Component, Fragment } from 'react';
import { Icon } from 'ming-ui';
import { Checkbox, Input, Segmented, Select } from 'ming-ui/antd-components';
import { getChartTypeConfig } from 'statistics/common/chartTypeConfig';
import { reportTypes } from 'src/utils/domain/statistics/reportTypes';

class YAxis extends Component {
  constructor(props) {
    super(props);
  }
  render() {
    const {
      ydisplay,
      onChangeDisplayValue,
      onChangeCurrentReport,
      isRight,
      reportType,
      yreportType,
      isDualAxes,
      displaySetup,
    } = this.props;
    const showChartType = displaySetup?.showChartType;
    const lineChartTypeConfig = getChartTypeConfig(reportTypes.LineChart);
    return (
      <Fragment>
        {isDualAxes && !isRight && (
          <div className="mBottom16">
            <div className="mBottom8">{_l('图表类型')}</div>
            <Segmented
              block
              className="bgDisabled"
              value={[reportTypes.BarChart, reportTypes.LineChart].find(value => value == yreportType) ?? ''}
              options={[
                { label: _l('柱图'), value: reportTypes.BarChart },
                { label: _l('折线图'), value: reportTypes.LineChart },
              ]}
              onChange={value => {
                onChangeCurrentReport(
                  {
                    yreportType: value,
                  },
                  true,
                );
              }}
            />
          </div>
        )}
        {isDualAxes && !isRight && yreportType === reportTypes.LineChart && (
          <div className="mBottom16">
            <div className="mBottom8">{lineChartTypeConfig.title}</div>
            <Segmented
              block
              className="bgDisabled"
              value={lineChartTypeConfig.items.find(item => item.value === showChartType)?.value ?? 1}
              options={lineChartTypeConfig.items.map(({ name, value }) => ({ label: name, value }))}
              onChange={value => {
                onChangeCurrentReport({ displaySetup: { ...displaySetup, showChartType: value } });
              }}
            />
          </div>
        )}
        {reportType !== reportTypes.BidirectionalBarChart && (
          <div className="flexRow valignWrapper">
            <Checkbox
              className="mLeft0 mBottom16"
              checked={ydisplay.showDial}
              onChange={() => {
                const showDial = !ydisplay.showDial;
                const param = {
                  ...ydisplay,
                  showDial,
                };
                onChangeDisplayValue(param);
              }}
            >
              {_l('显示刻度标签')}
            </Checkbox>
          </div>
        )}
        {![reportTypes.BidirectionalBarChart, reportTypes.ScatterChart].includes(reportType) &&
          ydisplay.showDial &&
          !isRight && (
            <div className="mBottom16">
              <div className="mBottom8">{_l('线条样式')}</div>
              <Select
                className="w100"
                value={ydisplay.lineStyle}
                suffixIcon={<Icon icon="expand_more" className="textTertiary Font20" />}
                options={[
                  {
                    value: 1,
                    label: _l('实线'),
                  },
                  {
                    value: 2,
                    label: _l('虚线'),
                  },
                ]}
                onChange={value => {
                  onChangeDisplayValue({
                    ...ydisplay,
                    lineStyle: value,
                  });
                }}
              />
            </div>
          )}
        {reportType !== reportTypes.BidirectionalBarChart && (
          <Fragment>
            <div className="flexRow valignWrapper">
              <Checkbox
                className="mLeft0 mBottom16"
                checked={ydisplay.showTitle}
                onChange={() => {
                  onChangeDisplayValue({
                    ...ydisplay,
                    showTitle: !ydisplay.showTitle,
                  });
                }}
              >
                {_l('显示标题')}
              </Checkbox>
            </div>
            {ydisplay.showTitle && (
              <Input
                className="mBottom16"
                defaultValue={ydisplay.title}
                onPressEnter={event => event.currentTarget.blur()}
                onBlur={event => {
                  onChangeDisplayValue({
                    ...ydisplay,
                    title: event.target.value,
                  });
                }}
              />
            )}
          </Fragment>
        )}
        <Fragment>
          <div className="mBottom16 minWrapper">
            <div className="mBottom8">{_l('最小值')}</div>
            <Input
              placeholder={_l('自动')}
              defaultValue={ydisplay.minValue}
              onBlur={event => {
                let value = event.target.value;
                let count = Number(value || 0);
                onChangeDisplayValue({
                  ...ydisplay,
                  minValue: value ? count : value,
                });
              }}
            />
          </div>
          <div className="maxWrapper">
            <div className="mBottom8">{_l('最大值')}</div>
            <Input
              placeholder={_l('自动')}
              defaultValue={ydisplay.maxValue}
              onBlur={event => {
                let value = event.target.value;
                let count = Number(value || 0);
                onChangeDisplayValue({
                  ...ydisplay,
                  maxValue: value ? count : value,
                });
              }}
            />
          </div>
        </Fragment>
      </Fragment>
    );
  }
}

export function bidirectionalBarChartYAxisPanelGenerator(props) {
  const { currentReport, changeCurrentReport } = props;
  const { displaySetup, rightY, reportType, yreportType } = currentReport;
  const { ydisplay } = displaySetup;

  const onChangeDisplayValue = data => {
    changeCurrentReport({
      displaySetup: {
        ...displaySetup,
        ydisplay: data,
      },
    });
  };

  return {
    key: 'bidirectionalBarChartYAxis',
    label: _l('测量轴'),
    children: (
      <div>
        <div className="flexRow valignWrapper">
          <Checkbox
            className="mLeft0 mBottom16"
            checked={ydisplay.showDial}
            onChange={() => {
              const showDial = !ydisplay.showDial;
              const param = {
                ...ydisplay,
                showDial,
              };
              onChangeDisplayValue(param);
            }}
          >
            {_l('显示刻度标签')}
          </Checkbox>
        </div>
        {ydisplay.showDial && (
          <div className="mBottom16">
            <div className="mBottom8">{_l('线条样式')}</div>
            <Select
              className="w100"
              value={ydisplay.lineStyle}
              suffixIcon={<Icon icon="expand_more" className="textTertiary Font20" />}
              options={[
                {
                  value: 1,
                  label: _l('实线'),
                },
                {
                  value: 2,
                  label: _l('虚线'),
                },
              ]}
              onChange={value => {
                onChangeDisplayValue({
                  ...ydisplay,
                  lineStyle: value,
                });
              }}
            />
          </div>
        )}
        <div className="mBottom10 textSecondary">{_l('方向1(数值)')}</div>
        <YAxis
          yreportType={yreportType}
          reportType={reportType}
          isDualAxes={false}
          ydisplay={displaySetup.ydisplay}
          onChangeCurrentReport={changeCurrentReport}
          onChangeDisplayValue={onChangeDisplayValue}
        />
        <div className="mTop16 mBottom10 textSecondary">{_l('方向2(数值)')}</div>
        <YAxis
          isRight={true}
          reportType={reportType}
          ydisplay={rightY.display.ydisplay}
          onChangeDisplayValue={data => {
            changeCurrentReport({
              rightY: {
                ...rightY,
                display: {
                  ...rightY.display,
                  ydisplay: data,
                },
              },
            });
          }}
        />
      </div>
    ),
  };
}

export default function yAxisPanelGenerator(props) {
  const { currentReport, changeCurrentReport } = props;
  const { displaySetup, rightY, reportType, yreportType } = currentReport;
  const isDualAxes = reportType === reportTypes.DualAxes;
  const isBarChart = reportType === reportTypes.BarChart;
  const isVertical = isBarChart && displaySetup.showChartType === 2;
  return [
    {
      key: 'yAxis',
      label: isDualAxes ? _l('Y轴') : isVertical ? _l('X轴') : _l('Y轴'),
      children: (
        <YAxis
          displaySetup={displaySetup}
          yreportType={yreportType}
          reportType={reportType}
          isDualAxes={isDualAxes}
          ydisplay={displaySetup.ydisplay}
          onChangeCurrentReport={changeCurrentReport}
          onChangeDisplayValue={data => {
            changeCurrentReport({
              displaySetup: {
                ...displaySetup,
                ydisplay: data,
              },
            });
          }}
        />
      ),
    },
    isDualAxes && {
      key: 'rightyAxis',
      label: isDualAxes ? _l('辅助Y轴') : _l('数值(2)'),
      children: (
        <YAxis
          isRight={true}
          reportType={reportType}
          ydisplay={rightY.display.ydisplay}
          onChangeDisplayValue={data => {
            changeCurrentReport({
              rightY: {
                ...rightY,
                display: {
                  ...rightY.display,
                  ydisplay: data,
                },
              },
            });
          }}
        />
      ),
    },
  ].filter(Boolean);
}
