import React from 'react';
import { connect } from 'react-redux';
import _ from 'lodash';
import styled from 'styled-components';
import MapView from 'src/pages/worksheet/views/MapView';
import { setSysWorkflowTimeControlFormat } from 'src/utils/services/worksheet/calendar';
import { WithoutRows } from '../../SheetRows';
import ViewErrorPage from '../components/ViewErrorPage';
import SearchRecord from './SearchRecord';

const Wrap = styled.div`
  position: relative;
  height: 100%;
  .mapSearchBar {
    --map-search-height: 42px;
    position: absolute;
    top: 6px;
    left: 10px;
    right: 10px;
    z-index: 9;
    gap: 8px;
  }
  .mapSearchRecordAutoComplete {
    position: relative;
    top: 0;
    padding: 0;
    margin-right: 0;
    flex: 1;
    min-width: 0;
    .hap-select-auto-complete {
      border-radius: 24px;
    }
  }
  .mapQuickFilter {
    padding: 0 !important;
    background: transparent;
    > div:first-child:not(.filterStepListWrapper) {
      margin-left: 0;
      padding: 0;
      width: var(--map-search-height);
      height: var(--map-search-height);
      flex-shrink: 0;
      box-shadow: var(--shadow-md);
      .icon-filter {
        transform: translateY(1px);
      }
    }
  }
`;

function MobileMapView(props) {
  const { view, controls, sheetSwitchPermit, quickFilter, quickFilterElement } = props;
  const waitingForSearch = _.get(view, 'advancedSetting.clicksearch') === '1' && _.isEmpty(quickFilter);
  const { viewControl } = view;
  const isHaveSelectControl =
    viewControl &&
    _.find(setSysWorkflowTimeControlFormat(controls, sheetSwitchPermit), item => item.controlId === viewControl);

  if (!isHaveSelectControl) {
    return <ViewErrorPage icon="location_map" viewName={view.name + _l('视图')} color="#EB2F96" />;
  }

  return (
    <Wrap>
      <div className="mapSearchBar flexRow alignItemsCenter">
        <SearchRecord key={`${view.viewId}:${waitingForSearch}`} view={view} waitingForSearch={waitingForSearch} />
        {quickFilterElement}
      </div>
      {waitingForSearch ? <WithoutRows text={_l('执行查询后显示结果')} /> : <MapView {...props} />}
    </Wrap>
  );
}

export default connect(state => ({ quickFilter: state.sheet.quickFilter }))(MobileMapView);
