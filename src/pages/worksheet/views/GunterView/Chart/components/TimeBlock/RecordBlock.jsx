import React, { Component, Fragment } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import cx from 'classnames';
import _ from 'lodash';
import moment from 'moment';
import { Icon } from 'ming-ui';
import { Popover } from 'ming-ui/antd-components';
import * as actions from 'worksheet/redux/actions/gunterview';
import { PERIOD_TYPE } from 'worksheet/views/GunterView/config';
import { getPeriodScrollOffset, setRecordDragging } from 'worksheet/views/GunterView/scrollState';
import { getTimeBlockConfig, getTimeBlockRow, isPlanMode } from 'worksheet/views/GunterView/timeMode';
import { percentageToTime, timeToPercentage } from 'worksheet/views/GunterView/util';
import EditableCard from 'src/pages/worksheet/views/components/EditableCard';
import { renderText as renderCellText } from 'src/utils/domain/control/display';
import { sortControlByIds } from 'src/utils/domain/control/sort';
import { getRecordColorConfig, getRecordLightColor } from 'src/utils/domain/worksheet/record';
import { renderTitleByViewtitle } from 'src/utils/services/worksheet/view';
import Milepost, { MILEPOST_SIZE } from './Milepost';

const RECORD_POPOVER_GAP = 5;
const DRAG_SCROLL_EDGE = 40;
const DRAG_SCROLL_SPEED = 600;

const getAssignWorkDays = (value, time, dayOff) => {
  const result = [];
  const target = Math.abs(value);
  let count = value >= 0 ? 1 : -1;

  while (result.length !== target) {
    const date = moment(time).add(count, 'd');
    const day = date.day();

    if (value >= 0) {
      count = count + 1;
    } else {
      count = count - 1;
    }

    if (!dayOff.includes(day)) {
      result.push(date.format('YYYY-MM-DD'));
    }
  }

  return result;
};

const getNextWorkStartTime = (time, dayOff) => {
  let current = moment(time);

  while (dayOff.includes(current.day())) {
    current = current.add(1, 'd');
  }

  return current.format('YYYY-MM-DD');
};

const getLastWorkEndTime = (time, dayOff) => {
  let current = moment(time);

  while (dayOff.includes(current.day())) {
    current = current.add(-1, 'd');
  }

  return current.format('YYYY-MM-DD');
};

const formatPlanEndTime = (time, viewConfig) => {
  const date = moment(time);
  if (!isPlanMode(viewConfig) || date.hour() || date.minute()) return time;
  // 时间块把 00:00 作为该日结束；拖到次日零点时仍保存前一日，避免多画一天。
  return viewConfig.onlyWorkDay
    ? `${getAssignWorkDays(-1, time, viewConfig.dayOff)[0]} 00:00`
    : date.subtract(1, 'day').format('YYYY-MM-DD HH:mm');
};

let RowBlock = class RowBlock extends Component {
  constructor(props) {
    super(props);
    this.state = {
      dragPreview: null,
      currentChangeStartTime: null,
      currentChangeEndTime: null,
      tooltipVisible: false,
      popoverOffsetY: -RECORD_POPOVER_GAP,
    };
  }

  componentDidUpdate(prevProps) {
    if (this.drag && prevProps.periodList !== this.props.periodList) {
      // 时间轴会换入新的区间；原点变化不能计入用户拖动的距离。
      this.drag.periodOffset += getPeriodScrollOffset(prevProps.periodList, this.props.periodList);
    }

    if (this.drag && this.props.row.resetTime !== prevProps.row.resetTime) {
      this.cancelDrag();
    }
  }

  componentWillUnmount() {
    if (this.drag) setRecordDragging(false);
    this.removeDocumentDragListeners();
  }

  removeDocumentDragListeners = () => {
    cancelAnimationFrame(this.scrollFrame);
    this.scrollFrame = null;
    document.removeEventListener('mousemove', this.handleDragMouseMove);
    document.removeEventListener('mouseup', this.handleDragMouseUp);
    window.removeEventListener('blur', this.cancelDrag);
    if (this.drag) this.drag.scroll.off('scroll', this.updateDragPreview);
    this.drag = null;
  };

  cancelDrag = () => {
    this.removeDocumentDragListeners();
    setRecordDragging(false);
    this.setState({
      dragPreview: null,
      tooltipVisible: false,
      currentChangeStartTime: null,
      currentChangeEndTime: null,
    });
  };

  handleUpdateRecordTime = (start, end) => {
    const { row, updateRecordTime } = this.props;
    updateRecordTime(row, start, end, this.props.viewConfig.timeMode);
  };

  handleChange(value) {
    const [start, end] = this.getAllTime(value);
    this.handleUpdateRecordTime(start, end);
  }

  getAllTime(value) {
    const row = getTimeBlockRow(this.props.row);
    const viewConfig = getTimeBlockConfig(this.props.viewConfig);
    const { minDayWidth, onlyWorkDay, periodType, startType, endType, startFormat, endFormat, dayOff } = viewConfig;
    const day = parseInt(value / minDayWidth);
    const isHours = startType === 16 && endType === 16 && periodType === PERIOD_TYPE.day;

    if (!row.startTime || !row.endTime) {
      const time = row.startTime || row.endTime;
      if (!time) return [null, null];
      const date = moment(time);

      if (onlyWorkDay) {
        const days = getAssignWorkDays(day, time, dayOff);
        const target = days[days.length - 1];
        if (target) date.add(moment(target).diff(moment(time).startOf('day'), 'days'), 'days');
      } else {
        date.add(day, 'days');
      }

      return row.startTime ? [date.format(startFormat), null] : [null, date.format(endFormat)];
    }

    if (onlyWorkDay) {
      const isStartDayOff = dayOff.includes(moment(row.startTime).days());
      const isEndDayOff = dayOff.includes(moment(row.endTime).days());
      const isStartHour = moment(row.startTime).minute() || moment(row.startTime).hour();
      const isEndHour = moment(row.endTime).minute() || moment(row.endTime).hour();
      const starts = getAssignWorkDays(day, getNextWorkStartTime(row.startTime, dayOff), dayOff);
      const ends = getAssignWorkDays(day, getLastWorkEndTime(row.endTime, dayOff), dayOff);
      let startTime = starts[starts.length - 1];
      let endTime = ends[ends.length - 1];

      if (isHours) {
        const startIsZero = !moment(row.startTime).minute() && !moment(row.startTime).hour();
        const startIsDayOff = dayOff.includes(moment(row.startTime).days());
        const startHoursWidth = startIsZero ? 0 : timeToPercentage(row.startTime, minDayWidth);
        const startDay =
          (value > 0
            ? startIsDayOff
              ? value
              : startHoursWidth + value
            : startIsDayOff
              ? value - minDayWidth
              : startHoursWidth + value - minDayWidth) / minDayWidth;
        const currentStartTime = getNextWorkStartTime(row.startTime, dayOff);
        const starts = getAssignWorkDays(parseInt(startDay), currentStartTime, dayOff);
        const startDayTime = starts[starts.length - 1];
        const startHours =
          value > 0 ? percentageToTime((startDay % 1) * 100) : percentageToTime(100 - (Math.abs(startDay) % 1) * 100);
        const startTime = moment(startDayTime ? startDayTime : currentStartTime)
          .add(startHours, 'h')
          .format('YYYY-MM-DD HH:mm');
        const endIsZero = !moment(row.endTime).minute() && !moment(row.endTime).hour();
        const endIsDayOff = dayOff.includes(moment(row.endTime).days());
        const endHoursWidth = endIsZero ? minDayWidth : timeToPercentage(row.endTime, minDayWidth);
        const endDay =
          (value > 0
            ? endIsDayOff
              ? minDayWidth + value
              : endHoursWidth + value
            : endIsDayOff
              ? value
              : endHoursWidth + value - minDayWidth) / minDayWidth;
        const currentEndTime = getLastWorkEndTime(row.endTime, dayOff);
        const ends = getAssignWorkDays(parseInt(endDay), currentEndTime, dayOff);
        const endDayTime = ends[ends.length - 1];
        const endHours =
          value > 0
            ? percentageToTime(((endDayTime ? endDay : value / minDayWidth) % 1) * 100)
            : percentageToTime(100 - (Math.abs(endDay) % 1) * 100);
        const endTime = moment(endDayTime ? endDayTime : currentEndTime)
          .add(endHours, 'h')
          .format('YYYY-MM-DD HH:mm');
        return [startTime, formatPlanEndTime(endTime, viewConfig)];
      } else if ((startType === 16 || endType === 16) && periodType === PERIOD_TYPE.day) {
        if (isStartHour && !isStartDayOff) {
          const [, hour] = row.startTime.split(' ');
          startTime = `${startTime} ${hour}`;
        }

        if (isEndHour && !isEndDayOff) {
          const [, hour] = row.endTime.split(' ');
          endTime = `${endTime} ${hour}`;
        }

        return [startTime, endTime];
      } else {
        return [startTime, endTime];
      }
    } else {
      if (isHours) {
        const day = value / minDayWidth;
        const endIsZero = !moment(row.endTime).minute() && !moment(row.endTime).hour();
        const hours = percentageToTime((day % 1) * 100);
        const startDayCount = parseInt(day);
        const endDayCount = endIsZero ? parseInt(day) + 1 : parseInt(day);
        const startTime = moment(row.startTime).add(startDayCount, 'd').add(hours, 'h').format(startFormat);
        const endTime = moment(row.endTime).add(endDayCount, 'd').add(hours, 'h').format(endFormat);
        return [startTime, formatPlanEndTime(endTime, viewConfig)];
      } else {
        const startTime = moment(row.startTime).add(day, 'd').format(startFormat);
        const endTime = moment(row.endTime).add(day, 'd').format(endFormat);
        return [startTime, endTime];
      }
    }
  }

  handleChangeStart(value) {
    const [start, end] = this.getStartTime(value);
    this.handleUpdateRecordTime(start, end);
  }

  getStartTime(value) {
    const row = getTimeBlockRow(this.props.row);
    const viewConfig = getTimeBlockConfig(this.props.viewConfig);
    const { minDayWidth, onlyWorkDay, periodType, startType, startFormat, dayOff } = viewConfig;

    if (startType === 16 && periodType === PERIOD_TYPE.day) {
      if (onlyWorkDay) {
        const startIsZero = !moment(row.startTime).minute() && !moment(row.startTime).hour();
        const startIsDayOff = dayOff.includes(moment(row.startTime).days());
        const startHoursWidth = startIsZero ? 0 : timeToPercentage(row.startTime, minDayWidth);
        const startDay =
          (value > 0
            ? startIsDayOff
              ? value
              : startHoursWidth + value
            : startIsDayOff
              ? value - minDayWidth
              : startHoursWidth + value - minDayWidth) / minDayWidth;
        const currentStartTime = getNextWorkStartTime(row.startTime, dayOff);
        const starts = getAssignWorkDays(parseInt(startDay), currentStartTime, dayOff);
        const startDayTime = starts[starts.length - 1];
        const startHours =
          value > 0 ? percentageToTime((startDay % 1) * 100) : percentageToTime(100 - (Math.abs(startDay) % 1) * 100);
        const startTime = moment(startDayTime ? startDayTime : currentStartTime)
          .add(startHours, 'h')
          .format('YYYY-MM-DD HH:mm');
        return [startTime, null];
      } else {
        const day = value / minDayWidth;
        const hours = percentageToTime((day % 1) * 100);
        const dayCount = parseInt(day);
        const startTime = moment(row.startTime).add(dayCount, 'd').add(hours, 'h').format('YYYY-MM-DD HH:mm');
        return [startTime, null];
      }
    }

    const day = parseInt(value / minDayWidth);

    if (onlyWorkDay) {
      const starts = getAssignWorkDays(day, getNextWorkStartTime(row.startTime, dayOff), dayOff);
      const startTime = starts[starts.length - 1];
      return [startTime, null];
    } else {
      const startTime = moment(row.startTime).add(day, 'd').format(startFormat);
      return [startTime, null];
    }
  }

  handleChangeEnd(value) {
    const [start, end] = this.getEndTime(value);
    this.handleUpdateRecordTime(start, end);
  }

  getEndTime(value) {
    const row = getTimeBlockRow(this.props.row);
    const viewConfig = getTimeBlockConfig(this.props.viewConfig);
    const { minDayWidth, onlyWorkDay, periodType, endType, endFormat, dayOff } = viewConfig;

    if (endType === 16 && periodType === PERIOD_TYPE.day) {
      const endIsZero = !moment(row.endTime).minute() && !moment(row.endTime).hour();

      if (onlyWorkDay) {
        const endIsDayOff = dayOff.includes(moment(row.endTime).days());
        const endHoursWidth = endIsZero ? minDayWidth : timeToPercentage(row.endTime, minDayWidth);
        const endDay =
          (value > 0
            ? endIsDayOff
              ? minDayWidth + value
              : endHoursWidth + value
            : endIsDayOff
              ? value
              : endHoursWidth + value - minDayWidth) / minDayWidth;
        const currentEndTime = getLastWorkEndTime(row.endTime, dayOff);
        const ends = getAssignWorkDays(parseInt(endDay), currentEndTime, dayOff);
        const endDayTime = ends[ends.length - 1];
        const endHours =
          value > 0
            ? percentageToTime(((endDayTime ? endDay : value / minDayWidth) % 1) * 100)
            : percentageToTime(100 - (Math.abs(endDay) % 1) * 100);
        const endTime = moment(endDayTime ? endDayTime : currentEndTime)
          .add(endHours, 'h')
          .format('YYYY-MM-DD HH:mm');
        return [null, formatPlanEndTime(endTime, viewConfig)];
      } else {
        const day = value / minDayWidth;
        const hours = percentageToTime((day % 1) * 100);
        const dayCount = endIsZero ? parseInt(day) + 1 : parseInt(day);
        const endTime = moment(row.endTime).add(dayCount, 'd').add(hours, 'h').format('YYYY-MM-DD HH:mm');
        return [null, formatPlanEndTime(endTime, viewConfig)];
      }
    }

    const day = parseInt(value / minDayWidth);

    if (onlyWorkDay) {
      const ends = getAssignWorkDays(day, getLastWorkEndTime(row.endTime, dayOff), dayOff);
      const endTime = ends[ends.length - 1];
      return [null, endTime];
    } else {
      const endTime = moment(row.endTime).add(day, 'd').format(endFormat);
      return [null, endTime];
    }
  }

  formatRemainder(value) {
    const viewConfig = getTimeBlockConfig(this.props.viewConfig);
    const { minDayWidth } = viewConfig;
    const diff = value % minDayWidth;
    return value - diff;
  }

  handleMouseEnter = event => {
    const { top } = event.currentTarget.getBoundingClientRect();
    this.setState({ popoverOffsetY: top - event.clientY - RECORD_POPOVER_GAP });
  };

  startDrag = (event, type) => {
    const { chartScroll, style } = this.props;
    if (event.button !== 0 || !chartScroll.wrapper || !chartScroll.enabled) return;
    event.stopPropagation();
    event.preventDefault();
    this.removeDocumentDragListeners();
    setRecordDragging(true);
    this.drag = {
      type,
      scroll: chartScroll,
      startX: event.clientX,
      pointerX: event.clientX,
      scrollStartX: chartScroll.x,
      periodOffset: 0,
      left: style.left,
      width: style.width,
      value: 0,
    };
    document.addEventListener('mousemove', this.handleDragMouseMove);
    document.addEventListener('mouseup', this.handleDragMouseUp);
    window.addEventListener('blur', this.cancelDrag);
    chartScroll.on('scroll', this.updateDragPreview);
  };

  handleMouseDown = event => {
    if (event.target.closest('.recordTitle')) return;
    this.startDrag(event, 'move');
  };

  handleMouseDownStart = event => this.startDrag(event, 'start');

  handleMouseDownEnd = event => this.startDrag(event, 'end');

  handleDragMouseMove = event => {
    if (!this.drag) return;
    this.drag.pointerX = event.clientX;
    this.drag.moved = this.drag.moved || event.clientX !== this.drag.startX;
    this.updateDragPreview();
    if (this.drag.moved && this.scrollFrame == null) {
      this.scrollFrame = requestAnimationFrame(this.autoScroll);
    }
  };

  autoScroll = timestamp => {
    this.scrollFrame = null;
    const drag = this.drag;
    if (!drag || !drag.scroll.enabled) return;
    const { scroll, pointerX } = drag;
    const { left, right } = scroll.wrapper.getBoundingClientRect();
    const edge = Math.min(DRAG_SCROLL_EDGE, (right - left) / 2);
    const speed =
      edge <= 0
        ? 0
        : pointerX < left + edge
          ? DRAG_SCROLL_SPEED * Math.min(1, (left + edge - pointerX) / edge)
          : pointerX > right - edge
            ? -DRAG_SCROLL_SPEED * Math.min(1, (pointerX - right + edge) / edge)
            : 0;

    if (!speed) {
      drag.frameTime = null;
      return;
    }

    const elapsed = Math.min(timestamp - (drag.frameTime ?? timestamp - 16), 32);
    drag.frameTime = timestamp;
    const x = Math.max(scroll.maxScrollX, Math.min(0, scroll.x + (speed * elapsed) / 1000));
    scroll.scrollTo(x, scroll.y);
    scroll._execEvent('scroll');
    if (this.drag === drag) this.scrollFrame = requestAnimationFrame(this.autoScroll);
  };

  updateDragPreview = () => {
    const drag = this.drag;
    if (!drag || !drag.moved) return;
    const { type, scroll, pointerX, startX, scrollStartX, periodOffset, left, width } = drag;
    const bounds = scroll.wrapper.getBoundingClientRect();
    const pointer = Math.max(bounds.left, Math.min(bounds.right, pointerX));
    const distance = pointer - startX + scrollStartX - scroll.x + periodOffset;
    const row = getTimeBlockRow(this.props.row);
    const { startType, endType, periodType, milepost, minDayWidth } = getTimeBlockConfig(this.props.viewConfig);
    const isHours =
      periodType === PERIOD_TYPE.day &&
      (type === 'start'
        ? startType === 16
        : type === 'end'
          ? endType === 16
          : row.startTime && row.endTime && startType === 16 && endType === 16 && row[milepost] !== '1');
    let value = isHours ? distance : this.formatRemainder(distance);

    if (type === 'start') {
      value = isHours ? distance : this.formatRemainder(left + distance) - left;
      value = Math.min(value, width - (isHours ? 5 : minDayWidth));
    } else if (type === 'end') {
      value = isHours ? distance : this.formatRemainder(width + distance) - width;
      value = Math.max(value, (isHours ? 5 : minDayWidth) - width);
    }

    drag.value = value;
    const [start, end] = value
      ? type === 'start'
        ? this.getStartTime(value)
        : type === 'end'
          ? this.getEndTime(value)
          : this.getAllTime(value)
      : [type === 'end' ? null : row.startTime, type === 'start' ? null : row.endTime];
    this.setState({
      dragPreview: {
        left: left - periodOffset + (type === 'end' ? 0 : value),
        width: width + (type === 'start' ? -value : type === 'end' ? value : 0),
      },
      tooltipVisible: true,
      currentChangeStartTime: start,
      currentChangeEndTime: end,
    });
  };

  handleDragMouseUp = () => {
    if (!this.drag) return;
    const { type, value } = this.drag;
    this.removeDocumentDragListeners();
    try {
      if (value) {
        if (type === 'start') this.handleChangeStart(value);
        else if (type === 'end') this.handleChangeEnd(value);
        else this.handleChange(value);
      }
    } finally {
      this.setState({
        dragPreview: null,
        tooltipVisible: false,
        currentChangeStartTime: null,
        currentChangeEndTime: null,
      });
      setRecordDragging(!!value);
    }
  };

  renderPopoverContent() {
    const {
      viewConfig,
      row,
      base,
      isCharge,
      groupKey,
      controls,
      worksheetInfo,
      views,
      removeRecord = () => {},
      buttonsCheckStatus,
    } = this.props;
    const newRow = { ...row, [viewConfig.startId]: row.originalStartTime, [viewConfig.endId]: row.originalEndTime };
    const { appId, projectId } = worksheetInfo;
    const view =
      _.find(views, {
        viewId: base.viewId,
      }) || {};
    const titleId = view.viewtitle
      ? view.viewtitle
      : _.get(
          _.find(controls, {
            attribute: 1,
          }),
          'controlId',
        );
    const coverControl = view.coverCid
      ? _.find(controls, {
          controlId: view.coverCid,
        }) || {}
      : _.find(controls, {
          type: 14,
        }) || {};
    const cover = row[coverControl.controlId];
    const showControls = [viewConfig.startId, viewConfig.endId].concat(view.showControls);
    const formData = sortControlByIds(
      controls.map(c => {
        return { ...c, value: newRow[c.controlId] || undefined };
      }),
      view.controlsSorts || [],
    );
    let coverUrl;

    try {
      coverUrl = safeParse(cover, 'array')[0] ? safeParse(cover, 'array')[0].previewUrl : '';
    } catch (err) {
      console.log(err);
    }

    return (
      <EditableCard
        type="board"
        showNull={true}
        worksheetInfo={worksheetInfo}
        hoverShowAll={true}
        canDrag={false}
        data={{
          allAttachments: safeParse(cover, 'array'),
          allowDelete: row.allowdelete,
          allowEdit: false,
          coverData: coverControl,
          coverImage: coverUrl
            ? coverUrl.indexOf('imageView2') > -1
              ? coverUrl.replace(/imageView2\/\d\/w\/\d+\/h\/\d+(\/q\/\d+)?/, 'imageView2/0/h/200')
              : `${coverUrl}&imageView2/0/h/200`
            : '',
          fields: showControls
            .concat([titleId])
            .map(id =>
              _.find(formData, {
                controlId: id,
              }),
            )
            .filter(_ => _),
          rawRow: newRow,
          rowId: row.rowid,
          formData,
          recordColorConfig: { ...getRecordColorConfig(view), showLine: false, showBg: false },
        }}
        isCharge={isCharge}
        currentView={{ ...view, appId, projectId }}
        allowCopy={worksheetInfo.allowAdd}
        allowRecreate={worksheetInfo.allowAdd}
        sheetSwitchPermit={this.props.sheetSwitchPermit}
        onUpdate={() => {}}
        updateTitleData={() => {}}
        onDelete={({ recordId }) => {
          removeRecord(recordId);
        }}
        onCopySuccess={data => {
          const { rows } = _.find(this.props.grouping, {
            key: groupKey,
          });

          const index = _.findIndex(rows, {
            rowid: row.rowid,
          });

          this.props.addNewRecord(data, index + 1);
        }}
        buttonsCheckStatus={buttonsCheckStatus}
      />
    );
  }

  renderPlanArrowOutline(width, missingStart) {
    const right = Math.max(width, 18) - 1;
    const points = missingStart
      ? `10,1 ${right},1 ${right},17 10,17 2,9`
      : `1,1 ${right - 9},1 ${right - 1},9 ${right - 9},17 1,17`;
    return (
      <svg className="planArrowOutline" width="100%" height="18" aria-hidden="true">
        <polygon points={points} />
      </svg>
    );
  }

  renderTitle() {
    const { row, controls, viewConfig, base, planDeviation } = this.props;

    const titleControl = _.find(controls, {
      attribute: 1,
    });

    const value = row[titleControl?.controlId] || row.titleValue;

    const emptyValue = _l('未命名');

    const title = _.get(viewConfig, 'viewtitle')
      ? renderTitleByViewtitle(row, controls, {
          advancedSetting: {
            viewtitle: _.get(viewConfig, 'viewtitle'),
          },
          appId: base.appId,
        })
      : titleControl
        ? renderCellText(
            { ...titleControl, value },
            {
              appId: base.appId,
            },
          )
        : emptyValue;
    return planDeviation?.badge ? (
      <span className="recordTitle recordTitleWithDeviation">
        <span className="recordTitleText overflow_ellipsis">{title || emptyValue}</span>
        <span className={cx('planDeviationBadge', planDeviation.tone)}>{planDeviation.badge}</span>
      </span>
    ) : (
      <span className="recordTitle overflow_ellipsis">{title || emptyValue}</span>
    );
  }

  render() {
    const { tooltipVisible, popoverOffsetY, dragPreview } = this.state;
    const { style: recordStyle, onClick, searchRecordId, disable, isMobile } = this.props;
    const style = dragPreview ? { ...recordStyle, ...dragPreview } : recordStyle;
    // 保留纵向可见行的组件实例，避免时间轴换页时卸载仍在拖动的记录。
    if (!(style.width > 0)) return null;
    const row = getTimeBlockRow(this.props.row);
    const viewConfig = getTimeBlockConfig(this.props.viewConfig);
    const planMode = isPlanMode(viewConfig);
    const { milepost, startDisable, endDisable, periodType, minDayWidth } = viewConfig;
    const isMilepost = row[milepost] === '1';
    const dragDisable = disable || startDisable || endDisable;
    const isSingleTime = !isMilepost && !!row.startTime !== !!row.endTime;
    return (
      <Popover
        arrow={true}
        destroyOnHidden={false}
        title={undefined}
        content={this.renderPopoverContent()}
        classNames={{ root: 'gunterPopoverWrap' }}
        noPadding
        placement="top"
        alignPoint
        styles={{ container: { maxHeight: 600, overflowY: 'auto' } }}
        align={{
          offset: [0, popoverOffsetY],
        }}
        open={isMobile ? false : tooltipVisible}
        onOpenChange={tooltipVisible => {
          this.setState({
            tooltipVisible,
          });
        }}
      >
        <div
          className={cx(isMilepost ? 'milepostRecordBlock' : 'recordBlock', {
            disable: dragDisable,
            planMode,
            missingStart: isSingleTime && !row.startTime,
            missingEnd: isSingleTime && !row.endTime,
          })}
          style={{
            backgroundColor: isSingleTime || planMode ? 'var(--color-background-primary)' : row.color,
            '--record-block-color': row.color,
            '--record-block-background-color': planMode ? getRecordLightColor(row.color) : undefined,
            width: isMilepost ? 0 : style.width,
            left:
              isMilepost && periodType === PERIOD_TYPE.day
                ? style.left + (minDayWidth - MILEPOST_SIZE) / 2
                : style.left,
            top: isMilepost ? style.top - 5 : style.top,
          }}
          onMouseDown={dragDisable ? _.noop() : this.handleMouseDown}
          onMouseEnter={this.handleMouseEnter}
          onClick={onClick}
        >
          {row.rowid === searchRecordId && (
            <Icon
              className={cx('forward', {
                isMilepost,
              })}
              icon="forward1"
            />
          )}
          {isMilepost && <Milepost color={row.color} />}
          {planMode && isSingleTime && this.renderPlanArrowOutline(style.width, !row.startTime)}
          {!disable && !isMilepost && !isSingleTime && (
            <Fragment>
              {!startDisable && (
                <div
                  onMouseDown={this.handleMouseDownStart}
                  className="dragStart"
                  style={{
                    borderColor: row.color,
                  }}
                ></div>
              )}
              {!endDisable && (
                <div
                  onMouseDown={this.handleMouseDownEnd}
                  className="dragEnd"
                  style={{
                    borderColor: row.color,
                  }}
                ></div>
              )}
            </Fragment>
          )}
          {this.renderTitle()}
        </div>
      </Popover>
    );
  }
};
RowBlock = connect(
  state => ({
    ..._.pick(state.sheet.gunterView, ['searchRecordId', 'viewConfig', 'chartScroll', 'grouping', 'periodList']),
    ..._.pick(state.sheet, ['controls', 'base', 'isCharge', 'worksheetInfo', 'views', 'sheetSwitchPermit']),
  }),
  dispatch => bindActionCreators(actions, dispatch),
)(RowBlock);
export default RowBlock;
