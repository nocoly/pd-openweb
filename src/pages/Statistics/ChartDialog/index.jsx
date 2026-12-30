import React, { Component, Fragment, lazy, Suspense } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import DocumentTitle from 'react-document-title';
import cx from 'classnames';
import _ from 'lodash';
import PropTypes from 'prop-types';
import { Icon, LoadDiv } from 'ming-ui';
import { Button, Modal, Tooltip } from 'ming-ui/antd-components';
import ErrorBoundary from 'ming-ui/components/ErrorBoundary';
import reportConfig from '../api/reportConfig';
import projectController from 'src/api/project';
import worksheetApi from 'src/api/worksheet';
import store from 'src/redux/configureStore';
import { formatValuesOfOriginConditions } from 'src/utils/domain/worksheet/filterValue';
import MoreOverlay from '../Card/MoreOverlay';
import { getNewReport } from '../common/reportConfigUtils';
import { getReportValidationMessage, validateReportForSave } from '../common/reportConfigValidation';
import { Loading } from '../components/ChartStatus';
import * as actions from '../redux/actions.js';
import Chart from './Chart';
import DisplaySetup from './DisplaySetup';
import Header from './Header';
import Operation from './Operation';
import './index.less';

const LoadableEditorPanel = lazy(() => import('./EditorPanel'));
const LoadableFilterScope = lazy(() => import('../components/FilterScope'));
const CHART_DIALOG_STYLES = {
  header: {
    display: 'flex',
    alignItems: 'center',
    height: 50,
    padding: '0 24px',
    margin: 0,
    boxShadow: 'var(--shadow-sm)',
    zIndex: 9,
  },
  title: { width: '100%' },
  body: { display: 'flex', flexDirection: 'row', overflow: 'hidden', padding: 0, position: 'relative' },
  container: { padding: 0 },
};

let ChartDialog = class ChartDialog extends Component {
  static propTypes = {
    appId: PropTypes.string,
    projectId: PropTypes.string,
    worksheetId: PropTypes.string,
    nodialog: PropTypes.bool,
    settingVisible: PropTypes.bool,
    scopeVisible: PropTypes.bool,
    permissions: PropTypes.bool,
    report: PropTypes.shape({}),
    updateDialogVisible: PropTypes.func,
    onGetReportConfigList: PropTypes.func,
  };
  static defaultProps = {
    nodialog: false,
    settingVisible: true,
    scopeVisible: false,
    sheetVisible: false,
    permissions: true,
  };

  constructor(props) {
    super(props);
    this.isUnmounted = false;
    this.saveRequestPending = false;
    const { settingVisible, scopeVisible, sheetVisible, report, worksheetId, viewId, activeData } = props;
    this.state = {
      reportId: report.id,
      worksheetId,
      viewId,
      settingVisible,
      scopeVisible,
      sheetVisible,
      saveLoading: false,
      chartIsUnfold: true,
      dataIsUnfold: true,
      activeData,
    };
  }

  componentDidMount() {
    this.loadReportConfigDetail();

    if (this.state.settingVisible && !window.shareState.shareId) {
      this.getProjectInfo();
    }
  }

  componentWillUnmount() {
    this.isUnmounted = true;
    this.props.destroy();
    delete window[`filterReportId-${this.state.reportId}`];
  }

  componentDidUpdate(prevProps, prevState) {
    if (!prevState.settingVisible && this.state.settingVisible && !window.shareState.shareId) {
      this.getProjectInfo();
    }

    if (prevProps !== this.props) {
      const { activeData } = this.state;

      if (!this.props.loading && prevProps.loading && !_.isEmpty(activeData)) {
        prevProps.requestOriginalData(activeData);
        this.setState({
          activeData: null,
        });
      }
    }
  }

  loadReportConfigDetail(reportType) {
    const {
      base,
      report = {},
      permissions,
      pageId,
      ownerId,
      sourceType,
      filters,
      filtersGroup,
      linkageFiltersGroup,
      customPageConfig = {},
      appType,
    } = this.props;
    const { reportId, worksheetId, viewId, settingVisible, scopeVisible, sheetVisible } = this.state;
    this.props.changeBase({
      permissions,
      report,
      sourceType,
      appType: base.appType || appType,
      isPublic: !ownerId,
      sheetId: worksheetId,
      viewId,
      pageId,
      settingVisible,
      scopeVisible,
      sheetVisible,
      filters,
      filtersGroup,
      linkageFiltersGroup,
    });
    this.props.getReportConfigDetail({
      reportId,
      appId: worksheetId,
      reportType,
      customPageConfig,
    });
  }

  ensureWorksheetInfo = () => {
    const { worksheetInfo = {} } = this.props;
    const { worksheetId } = this.state;

    if (worksheetId && worksheetInfo.worksheetId === worksheetId) {
      return false;
    }

    this.props.getWorksheetInfo(worksheetId);
    return true;
  };

  getProjectInfo() {
    projectController
      .getProjectInfo(
        {
          projectId: this.props.projectId,
        },
        {
          silent: true,
        },
      )
      .then(res => {
        this.setState({
          geoCountryRegionCode: res.geoCountryRegionCode,
        });
      });
  }

  handleCancel = () => {
    const { currentReport } = this.props;
    this.props.updateDialogVisible({
      dialogVisible: false,
      isRequest: false,
      reportName: currentReport.name,
      reportDesc: currentReport.desc,
    });
    this.props.closeCurrentReport();
  };
  handleSave = filterId => {
    const { appType } = this.props.base;
    const data = getNewReport(this.props);
    const filter = {
      ..._.omit(data.filter, ['filterControls']),
      ...(_.isUndefined(filterId) ? {} : { filterId }),
    };

    return reportConfig.saveReportConfig({ ...data, filter, appType }).then(result => {
      const { updateDialogVisible } = this.props;

      updateDialogVisible({
        dialogVisible: false,
        isRequest: true,
        reportId: result.reportId,
        reportName: data.name,
        reportType: data.reportType,
        worksheetId: data.appId,
      });
    });
  };
  handleVerifySave = () => {
    if (this.saveRequestPending) {
      return;
    }

    const { loading, currentReport, reportData } = this.props;
    const validationCode = validateReportForSave({ loading, currentReport, reportData });

    if (validationCode) {
      alert(getReportValidationMessage(validationCode), 2);
      return;
    }

    this.saveRequestPending = true;
    this.setState({ saveLoading: true });

    return Promise.resolve()
      .then(this.handleSaveFilter)
      .catch(_.noop)
      .finally(() => {
        this.saveRequestPending = false;
        if (!this.isUnmounted) {
          this.setState({ saveLoading: false });
        }
      });
  };
  handleSaveFilter = () => {
    const { filterItem, currentReport, worksheetInfo } = this.props;
    const { filter = {} } = currentReport;
    const { appId } = this.props;

    if (_.isEmpty(filter.filterId) && _.isEmpty(filterItem)) {
      return this.handleSave();
    }

    return worksheetApi
      .saveWorksheetFilter({
        name: '',
        type: '',
        worksheetId: worksheetInfo.worksheetId,
        items: formatValuesOfOriginConditions(filterItem),
        filterId: filter.filterId,
        appId,
        module: 2,
      })
      .then(result => {
        return this.handleSave(result.filterId);
      });
  };
  handleChangeSheetVisible = value => {
    this.props.changeBase({
      sheetVisible: value,
    });
  };
  handleUpdateReportType = type => {
    const { currentReport, loading } = this.props;
    if (loading || type === currentReport.reportType) return;
    this.loadReportConfigDetail(type);
  };

  renderHeader() {
    const {
      report,
      permissions,
      isCharge,
      isLock,
      permissionType,
      sourceType = 0,
      currentReport,
      customPageConfig,
      reportData,
      worksheetInfo,
      base,
      onRemove,
      ownerId,
      projectId,
      onCancelFavorite,
    } = this.props;
    const { saveLoading, settingVisible } = this.state;
    const isPublicShareChart = location.href.includes('public/chart');

    const isPublicSharePage = window.shareAuthor || _.get(window, 'shareState.shareId');

    return (
      <div className="header valignWrapper">
        <Header {...this.props} />
        <div className="flexRow valignWrapper settingWrapper">
          {settingVisible && (
            <Button
              className="bold"
              block
              shape="round"
              type="primary"
              onClick={this.handleVerifySave}
              loading={saveLoading}
            >
              {_l('保存')}
            </Button>
          )}
          {!settingVisible && report.id && (sourceType === 1 ? isCharge : permissions) && (
            <Tooltip title={_l('设置')} placement="bottom">
              <Icon
                icon="settings"
                className={cx('Font20 pointer textTertiary', {
                  active: settingVisible,
                })}
                onClick={() => {
                  this.props.changeBase({
                    settingVisible: true,
                    scopeVisible: false,
                    sheetVisible: false,
                    reportSingleCacheId: null,
                    apkId: null,
                    match: null,
                  });
                  this.props.getReportConfigDetail({
                    reportId: this.state.reportId,
                    appId: this.state.worksheetId,
                    customPageConfig,
                  });
                  this.setState({
                    settingVisible: true,
                    scopeVisible: false,
                    sheetVisible: false,
                  });
                }}
              />
            </Tooltip>
          )}
          {!settingVisible && this.renderChartOperation()}
          {!settingVisible && !isPublicShareChart && !isPublicSharePage && (
            <MoreOverlay
              className="textTertiary pointer mLeft16 Font24"
              reportType={currentReport.reportType}
              reportData={reportData}
              reportStatus={reportData.status}
              favorite={reportData.favorite}
              onCancelFavorite={onCancelFavorite}
              permissions={permissions}
              isCharge={isCharge}
              isLock={isLock}
              permissionType={permissionType}
              sourceType={sourceType}
              isMove={sourceType ? false : permissions && isCharge}
              report={report}
              filter={currentReport.filter}
              exportData={{
                filters: base.filters,
                filtersGroup: base.filtersGroup,
                linkageFiltersGroup: base.linkageFiltersGroup,
                sorts: currentReport.sorts,
                particleSizeType: currentReport.particleSizeType,
                ...currentReport.filter,
              }}
              customPageConfig={customPageConfig}
              sheetVisible={base.sheetVisible}
              projectId={projectId}
              appId={this.props.appId || worksheetInfo.appId}
              worksheetId={reportData.appId}
              onRemove={sourceType ? false : permissions && report.id && onRemove}
              ownerId={ownerId}
            />
          )}
          {!isPublicShareChart && (
            <Tooltip title={_l('关闭')} placement="bottom">
              <Icon icon="close" className="Font24 pointer mLeft16 textTertiary" onClick={this.handleCancel} />
            </Tooltip>
          )}
        </div>
        {isPublicShareChart && <DocumentTitle title={currentReport.name} />}
      </div>
    );
  }

  renderChart() {
    const { projectId, base, isCharge, themeColor, customPageConfig = {} } = this.props;
    const { settingVisible, scopeVisible } = this.state;
    return (
      <Chart
        projectId={projectId}
        customPageConfig={customPageConfig}
        themeColor={themeColor || _.get(store.getState(), 'appPkg.iconColor')}
        sheetVisible={base.sheetVisible}
        settingVisible={settingVisible}
        scopeVisible={scopeVisible}
        isCharge={isCharge}
        renderHeaderDisplaySetup={this.renderHeaderDisplaySetup}
        onChangeSheetVisible={visible => {
          this.handleChangeSheetVisible(visible);
        }}
      />
    );
  }

  renderHeaderDisplaySetup = () => {
    const { settingVisible } = this.state;
    return <DisplaySetup settingVisible={settingVisible}>{settingVisible && this.renderChartOperation()}</DisplaySetup>;
  };
  renderChartOperation = () => {
    const { sourceType, base, direction } = this.props;
    const { settingVisible, scopeVisible } = this.state;
    return (
      <Fragment>
        <Operation
          sheetVisible={base.sheetVisible}
          direction={direction}
          settingVisible={settingVisible}
          scopeVisible={scopeVisible}
          sourceType={sourceType}
          appId={this.props.appId}
          projectId={this.props.projectId}
          onChangeScopeVisible={scopeVisible => {
            this.setState({
              scopeVisible,
            });
            this.props.changeBase({ scopeVisible });
            if (scopeVisible) {
              this.ensureWorksheetInfo();
            }
          }}
          onChangeSheetVisible={() => {
            if (settingVisible) {
              this.props.changeDirection('vertical');
            }

            this.handleChangeSheetVisible(!base.sheetVisible);
          }}
          onChangeDirection={() => {
            if (base.sheetVisible) {
              this.props.changeDirection();
            } else {
              this.handleChangeSheetVisible(!base.sheetVisible);
            }
          }}
        />
      </Fragment>
    );
  };

  renderContent() {
    const { settingVisible, dataIsUnfold, reportId, scopeVisible, chartIsUnfold, geoCountryRegionCode } = this.state;
    const {
      permissions,
      permissionType,
      appId,
      projectId,
      sourceType,
      ownerId,
      currentReport,
      reportData,
      loading,
      themeColor,
      customPageConfig = {},
    } = this.props;
    return (
      <ErrorBoundary>
        {this.renderChart()}
        {settingVisible && permissions && (
          <Suspense fallback={<LoadDiv className="mTop10" />}>
            <LoadableEditorPanel
              appId={appId}
              projectId={projectId}
              sourceType={sourceType}
              permissionType={permissionType}
              ownerId={ownerId}
              currentReport={currentReport}
              reportData={reportData}
              loading={loading}
              themeColor={themeColor}
              customPageConfig={customPageConfig}
              reportId={reportId}
              dataIsUnfold={dataIsUnfold}
              chartIsUnfold={chartIsUnfold}
              geoCountryRegionCode={geoCountryRegionCode}
              changeCurrentReport={this.props.changeCurrentReport}
              onUpdateReportType={this.handleUpdateReportType}
              onToggleChartUnfold={() => {
                this.setState({
                  chartIsUnfold: !chartIsUnfold,
                });
              }}
              onChangeDataIsUnfold={() => {
                this.setState({
                  dataIsUnfold: !dataIsUnfold,
                });
              }}
              onChangeSheetId={worksheetId => {
                this.props.changeSheetId(worksheetId);
                this.props.changeBase({
                  sheetId: worksheetId,
                });
                this.setState({
                  worksheetId,
                  reportId: null,
                });
              }}
            />
          </Suspense>
        )}
        {scopeVisible && !_.isEmpty(currentReport) && (
          <div className="ChartDialogSetting flexRow h100">
            <Suspense fallback={<LoadDiv className="mTop10" />}>
              <LoadableFilterScope id={reportId} projectId={projectId} />
            </Suspense>
          </div>
        )}
      </ErrorBoundary>
    );
  }

  render() {
    const { nodialog, detailLoading, className } = this.props;
    const content = detailLoading ? <Loading /> : this.renderContent();

    if (nodialog) {
      return (
        <div className={cx('ChartDialog', className)}>
          {this.renderHeader()}
          <div className="flexRow flex overflowHidden">{content}</div>
        </div>
      );
    }

    return (
      <Modal
        wrapClassName="ChartDialogContainer"
        className={cx('ChartDialog', className)}
        width={document.body.clientWidth - 64}
        verticalAlign="bottom"
        type="fixed"
        open
        mask={{ closable: false }}
        closable={false}
        styles={CHART_DIALOG_STYLES}
        title={this.renderHeader()}
        onCancel={this.handleCancel}
      >
        {content}
      </Modal>
    );
  }
};
ChartDialog = connect(
  state => ({
    ..._.pick(state.statistics, [
      'currentReport',
      'axisControls',
      'worksheetInfo',
      'reportData',
      'filterItem',
      'detailLoading',
      'loading',
      'base',
      'direction',
    ]),
  }),
  dispatch => bindActionCreators(actions, dispatch),
)(ChartDialog);
export default ChartDialog;
