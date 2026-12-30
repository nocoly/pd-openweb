import React, { Component, Fragment } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import _ from 'lodash';
import moment from 'moment';
import * as actions from 'worksheet/redux/actions/gunterview';
import GroupContent from 'worksheet/views/GunterView/components/GroupContent';
import { getVisibleGunterGroups, GUNTER_ROW_HEIGHT } from 'worksheet/views/GunterView/virtual';
import { getTimeZone } from 'src/utils/platform/runtime/timeZone';
import RecordWrapper from './RecordWrapper';
import './index.less';

const lineHeight = GUNTER_ROW_HEIGHT;
const groupingBlockHeight = 7;
const rowBlockHeight = 18;
const getCurrentUserTime = () => moment().utcOffset(getTimeZone().userZone).format('YYYY-MM-DD HH:mm');
let TimeBlock = class TimeBlock extends Component {
  constructor(props) {
    super(props);
    this.state = { now: getCurrentUserTime() };
  }

  componentDidMount() {
    this.clockTimer = setInterval(() => {
      if (this.props.gunterView.viewConfig.enablePlanTime) {
        this.setState({ now: getCurrentUserTime() });
      }
    }, 60000);
  }

  componentDidUpdate(prevProps) {
    if (!prevProps.gunterView.viewConfig.enablePlanTime && this.props.gunterView.viewConfig.enablePlanTime) {
      this.setState({ now: getCurrentUserTime() });
    }
  }

  componentWillUnmount() {
    clearInterval(this.clockTimer);
  }

  renderRow(row, groupKey, index) {
    const { buttonsCheckStatus } = this.props;
    const style = {
      top: index * lineHeight + (lineHeight / 2 - rowBlockHeight / 2),
      left: row.left,
      width: row.width,
    };
    return (
      <RecordWrapper
        key={row.rowid}
        groupKey={groupKey}
        row={row}
        now={this.state.now}
        style={style}
        buttonsCheckStatus={buttonsCheckStatus}
      />
    );
  }

  renderGroupingItem(visibleGroup) {
    const { updateGroupSubVisible } = this.props;
    const { groupVisible, group: item, rows } = visibleGroup;
    const { groupingIndex } = item;
    return (
      <Fragment key={item.key}>
        {groupVisible && item.width > 0 && (
          <div
            className="groupingBlock"
            style={{
              top: groupingIndex * lineHeight + (lineHeight / 2 - groupingBlockHeight / 2),
              left: item.left,
              width: item.width,
              color: item.color,
            }}
            onClick={() => {
              updateGroupSubVisible(item.key);
            }}
          >
            <span className="recordTitle textPrimary">{<GroupContent group={item} />}</span>
          </div>
        )}
        {item.subVisible && rows.map(({ row, rowIndex }) => this.renderRow(row, item.key, rowIndex))}
      </Fragment>
    );
  }

  render() {
    const { visibleRange } = this.props;
    const { grouping, withoutArrangementVisible } = this.props.gunterView;
    const visibleGroups = getVisibleGunterGroups(grouping, visibleRange, withoutArrangementVisible);
    return <div className="timeBlockWrapper">{visibleGroups.map(item => this.renderGroupingItem(item))}</div>;
  }
};
TimeBlock = connect(
  state => ({ ..._.pick(state.sheet, ['gunterView']) }),
  dispatch => bindActionCreators(actions, dispatch),
)(TimeBlock);
export default TimeBlock;
