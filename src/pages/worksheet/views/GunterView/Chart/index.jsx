import React, { Component, createRef, useMemo } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import cx from 'classnames';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Skeleton } from 'ming-ui/antd-components';
import { filterButtonBySheetSwitchPermit } from 'worksheet/common/filterButtonBySheetSwitchPermit';
import useButtonStatusOfRows from 'worksheet/hooks/useButtonStatusOfRows';
import * as actions from 'worksheet/redux/actions/gunterview';
import IScroll from 'worksheet/views/GunterView/components/Iscroll';
import {
  getPeriodScrollOffset,
  isGroupingScrollLocked,
  setChartScrollLock,
  setGroupingScrollLock,
} from 'worksheet/views/GunterView/scrollState';
import { getGunterVisibleRange, isSameGunterVisibleRange } from 'worksheet/views/GunterView/virtual';
import { getSheetOperateButtonIds, getSheetOperatesButtons } from 'src/utils/domain/worksheet/helpers';
import Header from './components/Header';
import SpeedCreateTime from './components/SpeedCreateTime';
import TimeBlock from './components/TimeBlock';
import TimeCanvas from './components/TimeCanvas';
import TimeDot from './components/TimeDot';
import ToolBar from './components/ToolBar';
import './index.less';

const isGunterExport = location.href.includes('gunterExport');

class GunterChart extends Component {
  constructor(props) {
    super(props);
    this.state = {
      loading: false,
      visibleRange: getGunterVisibleRange(null, props.gunterView.grouping),
    };
    this.$ref = createRef(null);
    this.isUpdatingPeriods = false;
    this.debounceUpdateVisibleRange = _.debounce(() => this.updateVisibleRange(), 100);
  }
  componentDidMount() {
    const { isMobile } = this.props;
    const scroll = new IScroll(this.$ref.current, {
      scrollX: true,
      scrollY: true,
      mouseWheelScrollsHorizontally: false,
      freeScroll: true,
      scrollbars: true,
      mouseWheel: true,
      bounce: false,
      momentum: false,
      disablePointer: window.isIPad ? false : !isMobile,
      interactiveScrollbars: true,
      probeType: 2,
    });

    if (!isGunterExport) {
      setChartScrollLock(true);
      scroll.on('scroll', this.handleScroll);
      scroll.on('scroll', this.linkageScroll);
      scroll.on('scrollStart', () => {
        setChartScrollLock(true);
        setGroupingScrollLock(false);
      });
      scroll.on('scrollEnd', () => {
        setChartScrollLock(false);
        setGroupingScrollLock(true);
      });
    }

    if (window.isWindows) {
      window.addEventListener('wheel', this.handleWheel);
    }

    this.props.updateChartScroll(scroll);
    this.updateVisibleRange(scroll);
    window.addEventListener('resize', this.debounceUpdateVisibleRange);
  }
  componentDidUpdate(prevProps) {
    if (prevProps !== this.props) {
      if (this.pendingPeriodShift && this.props.gunterView.periodList !== this.pendingPeriodShift) {
        const previousPeriods = this.pendingPeriodShift;
        this.pendingPeriodShift = null;
        try {
          this.setScrollValue(getPeriodScrollOffset(previousPeriods, this.props.gunterView.periodList));
        } finally {
          this.isUpdatingPeriods = false;
        }
      }

      if (this.props.gunterView.zoom !== prevProps.gunterView.zoom) {
        window.isZoom = true;
        const { chartScroll, periodList } = this.props.gunterView;
        const newWidth = periodList.reduce((count, item) => count + item.width, 0);
        const oldWidth = prevProps.gunterView.periodList.reduce((count, item) => count + item.width, 0);
        const diff = oldWidth - newWidth;
        chartScroll.refresh();
        chartScroll.scrollTo(chartScroll.x + diff / 2, chartScroll.y);
        chartScroll._execEvent('scroll');
        setTimeout(() => {
          chartScroll._execEvent('scroll');
        }, 0);
        return;
      }

      const { loading, periodType, isRefresh, chartScroll } = this.props.gunterView;
      const previous = prevProps.gunterView;

      if (loading && !previous.loading) {
        clearTimeout(this.scrollPositionTimer);
        this.scrollBeforeLoad = this.scrollBeforeLoad || { periodList: previous.periodList, x: chartScroll.x };
      }

      if (!loading && (previous.loading || periodType !== previous.periodType || isRefresh !== previous.isRefresh)) {
        this.headerEl = null;
        this.timeDotWrapperEl = null;
        clearTimeout(this.scrollPositionTimer);
        this.scrollPositionTimer = setTimeout(() => {
          const scrollBeforeLoad = this.scrollBeforeLoad;
          this.scrollBeforeLoad = null;
          window.isZoom = true;
          chartScroll.refresh();
          let x = isGunterExport ? 0 : chartScroll.maxScrollX / 2;

          // 仅刷新记录时沿用原位置；主动定位或切换粒度会生成新的时间轴。
          if (!isGunterExport && scrollBeforeLoad?.periodList === this.props.gunterView.periodList) {
            x = _.clamp(scrollBeforeLoad.x, chartScroll.maxScrollX, 0);
          }

          chartScroll.scrollTo(x, chartScroll.y);
          chartScroll._execEvent('scroll');
        }, 0);
      }

      if (this.props.gunterView.groupingVisible !== prevProps.gunterView.groupingVisible) {
        const { chartScroll, groupingScroll } = this.props.gunterView;
        chartScroll.refresh();
        chartScroll._execEvent('scroll');
        if (this.props.gunterView.groupingVisible) {
          setTimeout(() => {
            const controlHeader = document.querySelector(
              `.gunterView-${this.props.base.viewId} .groupingControlHeader`,
            );
            groupingScroll.refresh();
            groupingScroll._execEvent('scroll');
            if (controlHeader) {
              controlHeader.style.width = `${groupingScroll.scrollerWidth}px`;
              controlHeader.classList.remove('hide');
            }
          }, 0);
        }
      }

      if (
        this.props.gunterView.grouping !== prevProps.gunterView.grouping ||
        this.props.gunterView.loading !== prevProps.gunterView.loading
      ) {
        setTimeout(() => {
          this.updateVisibleRange();
        }, 0);
      }
    }
  }
  componentWillUnmount() {
    const { chartScroll } = this.props.gunterView;
    clearTimeout(this.scrollPositionTimer);

    if (chartScroll) {
      chartScroll.off('scroll', this.handleScroll);
      chartScroll.off('scroll', this.linkageScroll);
      chartScroll.destroy && chartScroll.destroy();
    }

    if (window.isWindows) {
      window.removeEventListener('wheel', this.handleWheel);
    }

    window.removeEventListener('resize', this.debounceUpdateVisibleRange);
    this.debounceUpdateVisibleRange.cancel && this.debounceUpdateVisibleRange.cancel();
  }
  updateVisibleRange = scroll => {
    const { gunterView } = this.props;
    const visibleRange = getGunterVisibleRange(scroll || gunterView.chartScroll, gunterView.grouping);

    if (!isSameGunterVisibleRange(this.state.visibleRange, visibleRange)) {
      this.setState({
        visibleRange,
      });
    }
  };
  setScrollValue = value => {
    const { chartScroll } = this.props.gunterView;
    const { x, y } = chartScroll;
    chartScroll.refresh();
    chartScroll.scrollTo(Math.max(chartScroll.maxScrollX, Math.min(0, x + value)), y);
    chartScroll._execEvent('scroll');
  };
  loadMorePeriods = loadPeriods => {
    // React state 尚未提交时也必须拦住后续滚动事件，避免重复加载和累加位置补偿。
    this.isUpdatingPeriods = true;
    this.pendingPeriodShift = this.props.gunterView.periodList;
    try {
      if (!loadPeriods()) {
        this.pendingPeriodShift = null;
        this.isUpdatingPeriods = false;
      }
    } catch (error) {
      this.pendingPeriodShift = null;
      this.isUpdatingPeriods = false;
      throw error;
    }
  };
  handleScroll = () => {
    const { chartScroll, periodList } = this.props.gunterView;
    const { loading } = this.state;
    const scrollLeft = Math.abs(chartScroll.x);
    const boundary = (10 / 100) * screen.width;

    if (this.props.gunterView.loading || !chartScroll.enabled || !periodList.length) {
      return;
    }

    this.updateVisibleRange(chartScroll);
    const { viewId } = this.props.base;

    if (!this.headerEl) {
      this.headerEl = document.querySelector(`.gunterView-${viewId} .gunterChartHeader .headerScroll`);
    }

    if (!this.timeDotWrapperEl) {
      this.timeDotWrapperEl = document.querySelector(`.gunterView-${viewId} .gunterChart .timeDotWrapper`);
    }

    this.headerEl && (this.headerEl.style.transform = `translateX(${chartScroll.x}px)`);
    this.timeDotWrapperEl && (this.timeDotWrapperEl.style.transform = `translateY(${chartScroll.y}px)`);
    if (this.isUpdatingPeriods) return;
    if (boundary >= scrollLeft && loading) {
      this.loadMorePeriods(this.props.loadLeftPeriodList);
      return;
    }

    if (scrollLeft >= chartScroll.scrollerWidth - chartScroll.wrapperWidth - boundary && loading) {
      this.loadMorePeriods(this.props.loadRightPeriodList);
      return;
    }

    if (!loading) {
      this.setState({
        loading: true,
      });
    }
  };
  linkageScroll = () => {
    const { groupingScroll, chartScroll } = this.props.gunterView;

    if (isGroupingScrollLocked()) {
      return;
    }

    if (groupingScroll) {
      groupingScroll.scrollTo(groupingScroll.x, chartScroll.y);
      groupingScroll._execEvent('scroll');
    }
  };
  handleUpdateGroupingVisible = () => {
    this.props.updateGroupingVisible();
  };
  handleWheel = e => {
    const { chartScroll } = this.props.gunterView;

    if (e.shiftKey) {
      if (e.deltaY >= 0) {
        chartScroll.scrollTo(chartScroll.x - 30, chartScroll.y);
      } else {
        chartScroll.scrollTo(chartScroll.x + 30, chartScroll.y);
      }
    }
  };
  renderContent() {
    const { gunterView, buttonsCheckStatus } = this.props;
    const { withoutArrangementVisible } = gunterView;
    const { visibleRange } = this.state;
    return (
      <div className="Relative">
        <TimeCanvas />
        <TimeBlock buttonsCheckStatus={buttonsCheckStatus} visibleRange={isGunterExport ? undefined : visibleRange} />
        {withoutArrangementVisible && <SpeedCreateTime />}
      </div>
    );
  }
  renderLoading() {
    return (
      <div className="Relative w100">
        <Skeleton
          className="pAll20 pBottom0"
          style={{
            flex: 1,
          }}
          active
          paragraph={{
            rows: 4,
            width: ['30%', '40%', '90%', '60%'],
          }}
        />
        <Skeleton
          className="pAll20 pBottom0"
          style={{
            flex: 1,
          }}
          active
          paragraph={{
            rows: 4,
            width: ['40%', '55%', '100%', '80%'],
          }}
        />
        <Skeleton
          className="pAll20"
          style={{
            flex: 2,
          }}
          active
          paragraph={{
            rows: 4,
            width: ['45%', '100%', '100%', '100%'],
          }}
        />
      </div>
    );
  }
  render() {
    const { base, gunterView, isMobile } = this.props;
    const { loading, groupingVisible } = gunterView;
    return (
      <div className="gunterChart flexColumn flex">
        <Header />
        <div className="flex Relative overflowHidden">
          <div className="gunterChartWrapper" ref={this.$ref}>
            <div
              className={cx('gunterChartScroller', {
                w100: loading,
              })}
            >
              {!loading && this.renderContent()}
            </div>
          </div>
          {loading && this.renderLoading()}
          {!loading && <TimeDot />}
          {isMobile ? (
            // 查询加载时保留筛选面板，避免卸载后丢失已选条件。
            <div hidden={loading}>
              <ToolBar isMobile mobileQuickFilterElement={this.props.mobileQuickFilterElement} />
            </div>
          ) : (
            !loading && <ToolBar isMobile={false} />
          )}
          {!isMobile && (
            <div
              className={cx('gunterDivider valignWrapper pointer', {
                hideGrouping: !groupingVisible,
              })}
              onClick={this.handleUpdateGroupingVisible}
              onMouseOver={() => {
                if (!groupingVisible) return;
                const el = document.querySelector(`.gunterView-${base.viewId} .gunterDirectory`);
                if (el) el.style.borderColor = 'var(--color-primary)';
              }}
              onMouseOut={() => {
                if (!groupingVisible) return;
                const el = document.querySelector(`.gunterView-${base.viewId} .gunterDirectory`);
                if (el) el.style.borderColor = null;
              }}
            >
              <Icon className="textDisabled" icon="a-arrowback" />
            </div>
          )}
        </div>
      </div>
    );
  }
}
function GunterChartContainer(props) {
  const { gunterView, base, worksheetInfo, views, sheetButtons, printList, sheetSwitchPermit, ...rest } = props;
  const { viewId } = base;
  const { worksheetId } = worksheetInfo;
  const currentView = useMemo(() => views.find(o => o.viewId === viewId) || {}, [views, viewId]);
  const grouping = useMemo(() => gunterView.grouping || [], [gunterView.grouping]);
  const allRecordIds = useMemo(() => {
    const ids = [];
    grouping.forEach(group => {
      (group.rows || []).forEach(row => {
        if (row && row.rowid) {
          ids.push(row.rowid);
        }
      });
    });
    return _.uniq(ids);
  }, [grouping]);
  const operateButtons = useMemo(() => {
    let buttons = getSheetOperatesButtons(currentView, {
      buttons: sheetButtons,
      printList,
    });
    buttons = filterButtonBySheetSwitchPermit(buttons, sheetSwitchPermit, viewId);
    return buttons;
  }, [currentView, sheetButtons, printList, sheetSwitchPermit, viewId]);
  const btnIds = useMemo(() => getSheetOperateButtonIds(operateButtons), [operateButtons]);
  const { buttonsCheckStatus } = useButtonStatusOfRows(worksheetId, allRecordIds, btnIds);
  return <GunterChart {...rest} gunterView={gunterView} base={base} buttonsCheckStatus={buttonsCheckStatus} />;
}

export default connect(
  state => ({
    gunterView: state.sheet.gunterView,
    base: state.sheet.base,
    worksheetInfo: state.sheet.worksheetInfo,
    views: state.sheet.views,
    sheetButtons: state.sheet.sheetButtons,
    printList: state.sheet.printList,
    sheetSwitchPermit: state.sheet.sheetSwitchPermit || [],
  }),
  dispatch => bindActionCreators(actions, dispatch),
)(GunterChartContainer);
