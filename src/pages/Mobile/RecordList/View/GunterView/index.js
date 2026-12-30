import React, { Component, lazy, Suspense } from 'react';
import { connect } from 'react-redux';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import { isGunterGroupMultiSelectControl } from 'src/pages/worksheet/views/GunterView/util.js';
import { getAdvanceSetting } from 'src/utils/domain/control/advancedSetting';
import { SYS } from 'src/utils/domain/control/widget';
import { isIllegal } from 'src/utils/services/worksheet/calendar';
import { WithoutRows } from '../../SheetRows';
import ViewErrorPage from '../components/ViewErrorPage';

const LoadableGunterView = lazy(() => import('src/pages/worksheet/views/GunterView'));

const GunterWrapper = styled.div`
  position: relative;
  height: 100%;
  &.waitingForSearch {
    .gunterChartHeader,
    .gunterChartWrapper,
    .timeDotWrapper {
      visibility: hidden;
    }
    > .withoutRows {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
  }
  .gunterQuickFilter {
    padding: 0 !important;
    background: transparent;
    > div:first-child:not(.filterStepListWrapper) {
      margin-left: 10px;
      padding: 0;
      width: 24px;
      height: 30px;
      background: transparent;
    }
  }
`;

class MobileGunterView extends Component {
  render() {
    const { view = {}, controls = [], quickFilter, quickFilterElement } = this.props;
    const waitingForSearch = _.get(view, 'advancedSetting.clicksearch') === '1' && _.isEmpty(quickFilter);
    const { begindate = '', enddate = '' } = getAdvanceSetting(view);
    const groupControl = controls.find(item => item.controlId === view.viewControl);
    const timeControls = controls.filter(
      item =>
        !SYS.includes(item.controlId) &&
        (_.includes([15, 16], item.type) || (item.type === 38 && item.enumDefault === 2)),
    );
    const timeControlsIds = timeControls.map(o => o.controlId);
    const isDelete = begindate && !timeControlsIds.includes(begindate);
    const isDeleteEnd = enddate && !timeControlsIds.includes(enddate);

    if (view.viewControl && isGunterGroupMultiSelectControl(groupControl)) {
      return (
        <ViewErrorPage
          icon="gantt"
          viewName={_l('甘特图')}
          color="var(--color-cyan)"
          errorInfo={_l('该字段不支持作为分组')}
        />
      );
    }

    if (
      isDelete ||
      !begindate ||
      !enddate ||
      isDeleteEnd ||
      isIllegal(controls.find(item => item.controlId === begindate) || {}) ||
      isIllegal(controls.find(item => item.controlId === enddate) || {})
    ) {
      return <ViewErrorPage icon="gantt" viewName={_l('甘特图')} color="var(--color-cyan)" />;
    }

    return (
      <GunterWrapper className={cx({ waitingForSearch })}>
        <Suspense fallback={<LoadDiv className="mTop10" />}>
          <LoadableGunterView {...this.props} layoutType="mobile" mobileQuickFilterElement={quickFilterElement} />
        </Suspense>
        {waitingForSearch && <WithoutRows text={_l('执行查询后显示结果')} />}
      </GunterWrapper>
    );
  }
}

export default connect(state => ({
  controls: state.sheet.controls,
  currentSheetRows: state.mobile.currentSheetRows,
  quickFilter: state.sheet.quickFilter,
}))(MobileGunterView);
