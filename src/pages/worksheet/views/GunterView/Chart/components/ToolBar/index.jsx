import React, { Component } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import { ActionSheet } from 'antd-mobile';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Select, Tooltip } from 'ming-ui/antd-components';
import * as actions from 'worksheet/redux/actions/gunterview';
import { saveGunterExportFilters } from 'worksheet/views/GunterView/components/GunterExport/filterSnapshot';
import { PERIODS } from 'worksheet/views/GunterView/config';
import SearchRecord from 'src/pages/worksheet/views/components/SearchRecord';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { getSearchData } from 'src/utils/services/worksheet/view';
import Zoom from './Zoom';

const TIME_MODE_SELECT_STYLES = {
  popup: { listItem: { paddingInlineStart: 'var(--hap-control-padding-horizontal)' } },
};

const getTimeModeOptions = () => [
  { value: 'actualAndPlan', label: _l('实际与计划') },
  { value: 'plan', label: _l('计划') },
];

const ToolBarWrap = styled.div(
  ({ $isMobile }) => `
  position: absolute;
  bottom: 20px;
  left: ${$isMobile ? '16px' : 'auto'};
  right:  ${$isMobile ? 'auto' : '20px'};
  background-color: var(--color-background-card);
  border-radius: 26px;
  height: ${$isMobile ? '40px' : '44px'};
  padding:${$isMobile ? '0 18px' : '0 22px 0 16px'};
  z-index: 10;
  box-shadow: var(--shadow-lg);
  .icon-download:hover {
    color: var(--color-primary) !important;
  }
  .line{
    height: 20px;
    margin: 10px 0 10px 10px;
    border: 1px solid var(--color-border-secondary);
  }
`,
);

let ToolBar = class ToolBar extends Component {
  constructor(props) {
    super(props);
  }

  componentWillUnmount() {
    this.actionSheetHandler && this.actionSheetHandler.close();
  }

  exportImage = () => {
    const { base, filters, quickFilter, loading } = this.props;

    if (loading) return;

    try {
      const exportId = saveGunterExportFilters({ base, filters, quickFilter });

      window.open(
        pathCompletion(`/app/${base.appId}/${base.worksheetId}/${base.viewId}/gunterExport?exportId=${exportId}`),
        '_blank',
        'noopener,noreferrer',
      );
    } catch {
      alert(_l('无法保存导出条件，请重试'), 2);
    }
  };

  renderPeriodSelect() {
    const { periodType, changeViewType } = this.props;
    return (
      <Select
        popupMatchSelectWidth={120}
        suffixIcon={<Icon className="Font12 textTertiary" icon="arrow-down" />}
        defaultActiveFirstOption={false}
        defaultOpen={false}
        value={periodType}
        variant="borderless"
        virtual={false}
        onChange={changeViewType}
        options={PERIODS.map(item => ({
          value: item.value,
          label: item.name,
        }))}
      />
    );
  }

  changeMobileViewType = () => {
    const { periodType, changeViewType } = this.props;
    this.actionSheetHandler = ActionSheet.show({
      actions: PERIODS.map(item => ({
        key: item.value,
        text: <span className={cx({ colorPrimary: item.value === periodType })}>{item.name}</span>,
      })),
      extra: (
        <div className="flexRow header">
          <span className="Font13 ">{_l('颗粒度')}</span>
          <div className="closeIcon" onClick={() => this.actionSheetHandler.close()}>
            <Icon icon="close" />
          </div>
        </div>
      ),
      onAction: (action, index) => {
        const value = (_.find(PERIODS, (v, i) => i === index) || []).value;
        changeViewType(value);
        this.actionSheetHandler.close();
      },
    });
  };

  changeMobileTimeMode = () => {
    const { viewConfig, changeTimeMode } = this.props;
    this.actionSheetHandler?.close();
    this.actionSheetHandler = ActionSheet.show({
      actions: getTimeModeOptions().map(item => ({
        key: item.value,
        text: (
          <span className={cx({ colorPrimary: item.value === (viewConfig.timeMode || 'actualAndPlan') })}>
            {item.label}
          </span>
        ),
      })),
      extra: (
        <div className="flexRow header">
          <span className="Font13">{_l('选择时间块显示内容')}</span>
          <div className="closeIcon" onClick={() => this.actionSheetHandler.close()}>
            <Icon icon="close" />
          </div>
        </div>
      ),
      onAction: action => {
        changeTimeMode(action.key);
        this.actionSheetHandler.close();
      },
    });
  };

  renderTimeModeSelect() {
    const { isMobile, viewConfig, changeTimeMode } = this.props;
    const options = getTimeModeOptions();
    const timeMode = viewConfig.timeMode || 'actualAndPlan';

    if (isMobile) {
      return (
        <div className="mLeft12" aria-label={_l('选择时间块显示内容')} onClick={this.changeMobileTimeMode}>
          {(options.find(item => item.value === timeMode) || options[0]).label}
          <Icon className="Font12 textTertiary mLeft6" icon="arrow-down" />
        </div>
      );
    }

    return (
      <Select
        aria-label={_l('选择时间块显示内容')}
        value={timeMode}
        variant="borderless"
        popupMatchSelectWidth={190}
        styles={TIME_MODE_SELECT_STYLES}
        suffixIcon={<Icon className="Font12 textTertiary" icon="arrow-down" />}
        onChange={changeTimeMode}
        options={[{ label: _l('选择时间块显示内容'), options }]}
      />
    );
  }

  render() {
    const { searchData, isMobile, mobileViewType, isPortalBottomNav, periodType, viewConfig } = this.props;
    const isMobileSingleView = mobileViewType == 'single';
    return (
      <ToolBarWrap $isMobile={isMobile} className="flexRow valignWrapper toolBarWrap">
        {isMobile ? (
          <div onClick={this.changeMobileViewType}>
            {(_.find(PERIODS, v => v.value === periodType) || {}).name || _l('展开')}
            <Icon className="Font12 textTertiary mLeft6" icon="arrow-down" />
          </div>
        ) : (
          this.renderPeriodSelect()
        )}
        {viewConfig.enablePlanTime && this.renderTimeModeSelect()}
        {isMobile && <div className="line"></div>}
        <Zoom />
        {isMobile && <div className="line"></div>}
        {isMobile && (
          <SearchRecord
            popupClassName={
              isMobileSingleView
                ? 'singleViewSearchRecordDropdown'
                : isPortalBottomNav
                  ? 'portalBottomNavSearchRecordDropdown'
                  : 'mobileSearchRecordDropdown'
            }
            queryKey={searchData.queryKey}
            data={searchData.data}
            onSearch={record => {
              this.props.updateGunterSearchRecord(record);
            }}
            onClose={() => {
              this.props.updateGunterSearchRecord(null);
            }}
          >
            <Icon className="textSecondary Font18 pLeft2 mLeft16" icon="search" />
          </SearchRecord>
        )}
        {isMobile && this.props.mobileQuickFilterElement && (
          <>
            <div className="line"></div>
            {this.props.mobileQuickFilterElement}
          </>
        )}
        {!isMobile && (
          <Tooltip title={this.props.loading ? _l('正在加载，请稍后导出') : _l('导出为图片')}>
            <Icon
              icon="download"
              className="textSecondary Font18 mRight14 pointer mLeft24"
              aria-disabled={this.props.loading}
              onClick={this.exportImage}
            />
          </Tooltip>
        )}
      </ToolBarWrap>
    );
  }
};
ToolBar = connect(
  state => ({
    ..._.pick(state.sheet, ['base', 'filters', 'quickFilter']),
    ..._.pick(state.sheet.gunterView, ['periodType', 'viewConfig', 'loading']),
    searchData: browserIsMobile() ? getSearchData(state.sheet) : {},
    mobileViewType: _.get(state.mobile, ['base', 'type']),
    isPortalBottomNav:
      md.global.Account.isPortal &&
      _.get(state.mobile, ['appDetail', 'detail', 'appNaviStyle']) === 2 &&
      location.href.includes('mobile/app'),
  }),
  dispatch => bindActionCreators(actions, dispatch),
)(ToolBar);
export default ToolBar;
