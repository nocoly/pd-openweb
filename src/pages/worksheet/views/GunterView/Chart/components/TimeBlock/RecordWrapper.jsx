import React, { Component, Fragment, lazy, Suspense } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import _ from 'lodash';
import { Tooltip } from 'ming-ui/antd-components';
import * as actions from 'worksheet/redux/actions/gunterview';
import { getPlanDeviation } from 'worksheet/views/GunterView/planDeviation';
import { isRecordDragging } from 'worksheet/views/GunterView/scrollState';
import { isPlanMode } from 'worksheet/views/GunterView/timeMode';
import { handleRecordClick } from 'src/utils/domain/worksheet/recordNavigation';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { addBehaviorLog } from 'src/utils/services/project';
import PlanTimeTooltip from './PlanTimeTooltip';
import RecordBlock from './RecordBlock';

const LoadableRecordInfo = lazy(() => import('worksheet/views/GunterView/components/RecordInfo'));

const PLAN_TOOLTIP_GAP = 4;
const PLAN_TOOLTIP_STYLES = {
  root: { width: 'max-content' },
  container: { minWidth: 160, padding: 8, fontWeight: 400 },
};

let RecordWrapper = class RecordWrapper extends Component {
  constructor(props) {
    super(props);
    this.state = {
      recordInfoVisible: false,
      planTooltipOffsetY: PLAN_TOOLTIP_GAP,
    };
  }

  handlePlanMouseEnter = event => {
    const { bottom } = event.currentTarget.getBoundingClientRect();
    this.setState({ planTooltipOffsetY: bottom - event.clientY + PLAN_TOOLTIP_GAP });
  };

  handleClick = () => {
    if (isRecordDragging()) {
      return;
    }

    const { row, base, worksheetInfo, viewConfig } = this.props;
    const { appId, worksheetId } = worksheetInfo;
    handleRecordClick(
      {
        advancedSetting: {
          clicktype: viewConfig.clickType,
        },
      },
      row,
      () => {
        if (window.isMingDaoApp && (!window.shareState.shareId || window.APP_OPEN_NEW_PAGE)) {
          window.location.href = pathCompletion(`/mobile/record/${appId}/${worksheetId}/${base.viewId}/${row.rowid}`);
        } else {
          this.setState({
            recordInfoVisible: true,
          });
        }

        addBehaviorLog('worksheetRecord', worksheetId, {
          rowId: row.rowid,
        }); // 埋点
      },
    );
  };

  render() {
    const { recordInfoVisible, planTooltipOffsetY } = this.state;
    const { row, style, groupKey, buttonsCheckStatus, viewConfig, now } = this.props;
    const isMobile = browserIsMobile();
    const planMode = isPlanMode(viewConfig);
    const planDeviation = planMode ? null : getPlanDeviation(row, viewConfig, now);
    return (
      <Fragment>
        <RecordBlock
          key={planMode ? 'plan' : 'actual'}
          isMobile={isMobile}
          disable={!row.allowedit}
          row={row}
          style={style}
          groupKey={groupKey}
          onClick={this.handleClick}
          buttonsCheckStatus={buttonsCheckStatus}
          planDeviation={viewConfig.showPlanDiff ? planDeviation : null}
        />
        {!planMode && row.planTime?.width > 0 && (
          <Tooltip
            title={!isMobile && planDeviation ? <PlanTimeTooltip deviation={planDeviation} /> : null}
            placement="bottomLeft"
            alignPoint
            align={{ offset: [0, planTooltipOffsetY] }}
            arrow={false}
            styles={PLAN_TOOLTIP_STYLES}
          >
            <div
              className="planTimeBlock"
              style={{ top: style.top + 20, left: row.planTime.left, width: row.planTime.width }}
              onClick={this.handleClick}
              onMouseEnter={this.handlePlanMouseEnter}
            />
          </Tooltip>
        )}
        {recordInfoVisible && (
          <Suspense fallback={null}>
            <LoadableRecordInfo
              row={row}
              onClose={() => {
                this.setState({
                  recordInfoVisible: false,
                });
              }}
            />
          </Suspense>
        )}
      </Fragment>
    );
  }
};
RecordWrapper = connect(
  state => ({
    ..._.pick(state.sheet.gunterView, ['viewConfig']),
    ..._.pick(state.sheet, ['isCharge', 'base', 'worksheetInfo', 'controls', 'sheetSwitchPermit']),
  }),
  dispatch => bindActionCreators(actions, dispatch),
)(RecordWrapper);
export default RecordWrapper;
