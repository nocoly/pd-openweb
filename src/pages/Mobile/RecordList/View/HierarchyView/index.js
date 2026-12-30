import React, { Component, lazy, Suspense } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import * as actions from 'mobile/RecordList/redux/actions';
import { shouldWaitForMobileHierarchyQuery } from 'src/pages/worksheet/redux/hierarchyQuery';
import 'src/pages/worksheet/views/HierarchyView/index.less';
import { WithoutRows } from '../../SheetRows';
import ViewErrorPage from '../components/ViewErrorPage';

const LoadableHierarchyVerticalView = lazy(() => import('src/pages/worksheet/views/HierarchyVerticalView'));
const LoadableHierarchyMixView = lazy(() => import('src/pages/worksheet/views/HierarchyMixView'));
const LoadableHierarchyView = lazy(() => import('src/pages/worksheet/views/HierarchyView'));

const HierarchyWrapper = styled.div`
  height: 100%;
  &.waitingForSearch .structureViewWrap {
    padding-top: 0;
    background-color: var(--color-background-primary);
  }
  .hierarchyQuickFilter {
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

class MobileHierarchyView extends Component {
  render() {
    const { view = {}, controls = [], waitingForSearch, quickFilterElement } = this.props;

    const hierarchyViewType = _.get(view, 'advancedSetting.hierarchyViewType');

    const Component =
      hierarchyViewType === '1'
        ? LoadableHierarchyVerticalView
        : hierarchyViewType === '2'
          ? LoadableHierarchyMixView
          : LoadableHierarchyView;
    const { viewControl, viewControls } = view;
    const isHaveSelectControl =
      viewControl === 'create' ||
      (viewControl && _.find(controls, item => item.controlId === viewControl)) ||
      !_.isEmpty(viewControls); // 视图配置错误

    if (!isHaveSelectControl) {
      return <ViewErrorPage icon="hierarchy" viewName={_l('层级视图')} color="var(--color-mingo)" />;
    }

    return (
      <HierarchyWrapper className={cx({ waitingForSearch })}>
        <Suspense fallback={<LoadDiv className="mTop10" />}>
          <Component
            {...this.props}
            mobileQuickFilterElement={quickFilterElement}
            mobileEmptyState={waitingForSearch ? <WithoutRows text={_l('执行查询后显示结果')} /> : null}
          />
        </Suspense>
      </HierarchyWrapper>
    );
  }
}

export default connect(
  (state, { view }) => ({
    controls: state.sheet.controls,
    currentSheetRows: state.mobile.currentSheetRows,
    waitingForSearch: shouldWaitForMobileHierarchyQuery(state.sheet, view),
  }),
  dispatch => bindActionCreators(_.pick(actions, []), dispatch),
)(MobileHierarchyView);
