import React, { Component, createRef, Fragment, lazy, Suspense } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import DragMask from 'worksheet/common/DragMask';
import { reportTypes } from 'src/utils/domain/statistics/reportTypes';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import ChartHost from '../components/ChartHost';
import * as actions from '../redux/actions.js';

const isMobile = browserIsMobile();
const VerticalDrag = styled.div(
  ({ $value }) => `
  position: absolute;
  z-index: 2;
  top: ${$value}px;
  width: 100%;
  height: 2px;
  cursor: ns-resize;
  background-color: var(--color-text-placeholder);
  &:hover {
    background-color: var(--color-border-primary);
  }
`,
);
const HorizontalDrag = styled.div(
  ({ $value }) => `
  position: absolute;
  z-index: 2;
  left: ${$value}px;
  width: 2px;
  height: 100%;
  cursor: ew-resize;
  background-color: var(--color-text-placeholder);
  &:hover {
    background-color: var(--color-border-primary);
  }
`,
);
const LoadableSheet = lazy(() => import('./Sheet'));
let Chart = class Chart extends Component {
  constructor(props) {
    super(props);
    this.state = {
      min: 0,
      max: 0,
      dragValue: 0,
      sheetSize: 0,
      dragMaskVisible: false,
    };
    this.$chartRef = createRef(null);
  }

  componentDidMount() {
    this.changeDragValue(this.props.direction);
    this.resizeObserver = new ResizeObserver(() => {
      this.changeDragValue(this.props.direction);
    });
    this.resizeObserver.observe(this.$chartRef.current);
  }

  componentDidUpdate(prevProps) {
    if (this.props.direction !== prevProps.direction) {
      this.changeDragValue(this.props.direction);
    }
  }

  componentWillUnmount() {
    this.resizeObserver.disconnect();
  }

  changeDragValue(direction) {
    const { offsetHeight, offsetWidth } = this.$chartRef.current || {};
    const value = direction === 'vertical' ? offsetHeight : offsetWidth;

    if (!value) return;

    const storeSheetSize = Number(localStorage.getItem(`${direction}ChartSheetSheetSize`) || 0);
    const nextState = {
      dragValue: storeSheetSize ? value - storeSheetSize : value / 2,
      sheetSize: storeSheetSize ? storeSheetSize : value / 2,
      min: (20 / 100) * value,
      max: (80 / 100) * value,
    };
    this.setState(prevState =>
      Object.keys(nextState).every(key => prevState[key] === nextState[key]) ? null : nextState,
    );
  }

  renderChart() {
    const {
      projectId,
      themeColor,
      customPageConfig,
      reportData,
      currentReport,
      base,
      direction,
      requestOriginalData,
      changeCurrentReport,
      loading,
      settingVisible: isSettingVisible,
      worksheetInfo,
    } = this.props;
    const { settingVisible, report = {}, sourceType } = base;
    const reportId = report.id;
    const isPublicShareChart = location.href.includes('public/chart');
    const isPublicSharePage = window.shareAuthor || _.get(window, 'shareState.shareId');
    const viewId = _.get(currentReport, ['filter', 'viewId']);
    const view = _.find(worksheetInfo.views, { viewId });

    return (
      <ChartHost
        chartProps={{
          projectId,
          sourceType,
          isViewOriginalData: !settingVisible && !isMobile && !isPublicShareChart && !isPublicSharePage,
          requestOriginalData,
          direction,
          themeColor,
          customPageConfig,
        }}
        currentReport={currentReport}
        isEdit={isSettingVisible ? !(viewId && _.isEmpty(view)) : false}
        loading={loading}
        onChangeCurrentReport={changeCurrentReport}
        reportData={reportData}
        reportId={reportId}
        settingVisible={settingVisible}
      />
    );
  }

  render() {
    const {
      loading,
      base,
      isCharge,
      sheetVisible,
      settingVisible,
      reportData,
      onChangeSheetVisible,
      renderHeaderDisplaySetup,
    } = this.props;
    const { createdBy = {}, lastModifiedBy = {} } = reportData;

    const { direction } = this.props;
    const { dragMaskVisible, min, max, sheetSize, dragValue } = this.state;
    const { sourceType, permissions, report } = base;
    const idVisible = sourceType === 1 ? isCharge : permissions;
    return (
      <div
        className={cx('chartBody Relative flex', {
          flexColumn: direction === 'vertical',
          flexRow: direction === 'horizontal',
        })}
        ref={this.$chartRef}
      >
        <div className={cx('chart flexColumn', direction)}>
          {reportData.status > 0 ? renderHeaderDisplaySetup() : null}
          {this.renderChart()}
          {!loading && reportData.status > 0 && idVisible && !_.get(window, 'shareState.shareId') && (
            <div className="flexRow mTop10 textTertiary Font13 userInfo">
              <span
                className="mRight25 ellipsis"
                style={{
                  maxWidth: 280,
                }}
              >
                {_l('创建人')}: {createdBy.fullName}
              </span>
              <span
                className="mRight25 ellipsis"
                style={{
                  maxWidth: 280,
                }}
              >
                {_l('最后修改人')}: {lastModifiedBy.fullName}
              </span>
              {report.id && (
                <span>
                  {_l('图表ID')}: {report.id}
                </span>
              )}
            </div>
          )}
        </div>
        {sheetVisible && (
          <Fragment>
            {dragMaskVisible && (
              <DragMask
                direction={direction}
                value={dragValue}
                min={min}
                max={max}
                onChange={value => {
                  const { offsetHeight, offsetWidth } = this.$chartRef.current;
                  const sheetSize = (direction === 'vertical' ? offsetHeight : offsetWidth) - value;
                  this.setState(
                    {
                      dragMaskVisible: false,
                      dragValue: value,
                      sheetSize,
                    },
                    () => {
                      const { style } = reportData;

                      if (
                        direction === 'vertical' &&
                        reportData.reportType === reportTypes.PivotTable &&
                        (style.pivotTableColumnFreeze || style.pivotTableLineFreeze) &&
                        style.paginationVisible
                      ) {
                        this.props.getReportData();
                      }
                    },
                  );
                  safeLocalStorageSetItem(`${direction}ChartSheetSheetSize`, sheetSize);
                }}
              />
            )}
            <Suspense fallback={<LoadDiv className="mTop10" />}>
              <LoadableSheet
                direction={direction}
                settingVisible={settingVisible}
                isSmall={direction === 'horizontal' ? sheetSize < 540 : false}
                style={{
                  height: direction === 'vertical' ? sheetSize : '100%',
                  width: direction === 'horizontal' ? sheetSize : '100%',
                }}
                onClose={() => {
                  onChangeSheetVisible(false);
                }}
              />
            </Suspense>
            {direction === 'vertical' && (
              <VerticalDrag
                $value={dragValue}
                onMouseDown={() =>
                  this.setState({
                    dragMaskVisible: true,
                  })
                }
              />
            )}
            {direction === 'horizontal' && (
              <HorizontalDrag
                $value={dragValue}
                onMouseDown={() =>
                  this.setState({
                    dragMaskVisible: true,
                  })
                }
              />
            )}
          </Fragment>
        )}
      </div>
    );
  }
};
Chart = connect(
  state => ({
    ..._.pick(state.statistics, ['loading', 'currentReport', 'worksheetInfo', 'reportData', 'base', 'direction']),
  }),
  dispatch => bindActionCreators(actions, dispatch),
)(Chart);
export default Chart;
