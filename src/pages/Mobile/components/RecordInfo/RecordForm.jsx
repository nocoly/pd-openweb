import React, { Component, Fragment } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { PullToRefreshWrapper } from 'ming-ui/antd-mobile-components';
import instanceVersion from 'src/pages/workflow/api/instanceVersion';
import DocumentTitle from 'mobile/components/DocumentTitle';
import * as actions from 'mobile/RelationRow/redux/actions';
import FormCover from 'worksheet/common/recordInfo/RecordForm/FormCover';
import CustomFields from 'src/components/Form';
import SheetWorkflow from 'src/pages/workflow/components/SheetWorkflow';
import RecordPay from 'src/pages/worksheet/common/recordInfo/RecordPay';
import PayLog from 'src/pages/worksheet/components/DiscussLogFile/PayLog';
import { getTitleTextFromControls } from 'src/utils/domain/control/display';
import { permitList } from 'src/utils/domain/control/formEnum';
import { controlState } from 'src/utils/domain/control/state';
import { isOpenPermit } from 'src/utils/domain/permission/worksheet';
import { RECORD_INFO_FROM } from 'src/utils/domain/worksheet/constants';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import RecordOwner from './components/RecordOwner';
import { isPagedRelationTable } from './relationTable';

const LockWrap = styled.div`
  display: flex;
  align-items: center;
  padding-top: 10px;
`;
let RecordForm = class RecordForm extends Component {
  approveCountRequestId = 0;

  constructor(props) {
    super(props);
    this.state = {
      approveCount: 0,
    };
    this.isLoadApprove =
      props.getDataType !== 21 &&
      !props.isPublicShare &&
      !_.get(window, 'shareState.isPublicForm') &&
      !_.get(window, 'shareState.isPublicWorkflowRecord') &&
      !window.isPublicApp;
  }

  componentDidMount() {
    this.unmounted = false;
    if (this.isLoadApprove) {
      this.getApproveTodoList();
    } // 兼容ios返回关闭确认支付弹层

    window.addEventListener('pagehide', this.handlePageHide);
  }

  componentWillUnmount() {
    this.unmounted = true;
    this.approveCountRequestId += 1;
    window.removeEventListener('pagehide', this.handlePageHide);
  }

  componentDidUpdate(prevProps) {
    if (this.isEmbeddedDetailView && prevProps.hideHeader !== this.props.hideHeader) {
      this.updateFixedTabs();
    }
  }

  get isEmbeddedDetailView() {
    const { notModal, view = {} } = this.props;
    return notModal && view.viewType === 6 && view.childType === 1;
  }

  handlePageHide = () => {
    $('.mobilePayOrderDialog').parent().parent().remove();
  };

  getApproveTodoList = () => {
    if (this.unmounted) return;

    const { recordBase } = this.props;
    const requestId = ++this.approveCountRequestId;
    return instanceVersion
      .getTodoCount2({
        startAppId: recordBase.worksheetId,
        startSourceId: recordBase.recordId,
      })
      .then(data => {
        if (
          requestId !== this.approveCountRequestId ||
          recordBase.worksheetId !== this.props.recordBase.worksheetId ||
          recordBase.recordId !== this.props.recordBase.recordId
        ) {
          return;
        }

        this.setState({
          approveCount: data,
        });
      });
  };

  handleScroll = () => {
    const { isEditRecord, currentTab, relationRow, loadParams, updatePageIndex = () => {}, workflow } = this.props;

    if (isEditRecord || !this.formWrap) {
      return;
    }

    const { scrollTop, scrollHeight, clientHeight } = this.formWrap;
    const targetVlaue = workflow ? scrollHeight - clientHeight - 5 : scrollHeight - clientHeight - 30;
    const { loading, isMore, pageIndex } = loadParams;
    const isLoadMore = _.includes([29, 51], currentTab.type) ? relationRow.count : currentTab.value;

    // 表格由“下一页”按需取数，页面滚动只保留页签吸顶，不重复加载关联列表。
    if (!isPagedRelationTable(currentTab) && targetVlaue <= scrollTop && isLoadMore && !loading && isMore) {
      updatePageIndex(pageIndex + 1);
    }

    this.updateFixedTabs();
  };

  updateFixedTabs = () => {
    const { recordBase, view = {}, workflow, isSingleView, isEditRecord } = this.props;
    if (isEditRecord || !this.formWrap) return;

    const { scrollTop } = this.formWrap;
    const wrapEl = document.querySelector(`.mobileSheetRowRecord-${recordBase.recordId}`);
    const tabsEl = wrapEl?.querySelector('.tabsWrapper');
    const fixedTabsEl = wrapEl?.querySelector('.fixedTabs');
    const fixedSheetNameWrapEl = wrapEl?.querySelector('.fixedSheetNameWrap');
    const mobileFormTopEl = wrapEl?.querySelector('.mobileFormTop');

    if (fixedSheetNameWrapEl) {
      if (scrollTop >= mobileFormTopEl.clientHeight) {
        fixedSheetNameWrapEl && fixedSheetNameWrapEl.classList.add('fixedSheetNameWrapBG');
      } else {
        fixedSheetNameWrapEl && fixedSheetNameWrapEl.classList.remove('fixedSheetNameWrapBG');
      }
    }

    const fixedTopHeight = window.shareState.isPublicRecord ? 44 : 55;
    const isDetailView = this.isEmbeddedDetailView;
    const fixedTabsTop = isDetailView ? this.formWrap.getBoundingClientRect().top : undefined;
    const showFixedTabs =
      tabsEl &&
      !workflow &&
      (isDetailView
        ? tabsEl.getBoundingClientRect().top <= fixedTabsTop
        : tabsEl.offsetTop - fixedTopHeight <= scrollTop);

    if (isDetailView && this.state.fixedTabsTop !== fixedTabsTop) {
      this.setState({ fixedTabsTop });
    }

    if (showFixedTabs) {
      fixedTabsEl && fixedTabsEl.classList.remove('hide');
    } else {
      fixedTabsEl && fixedTabsEl.classList.add('hide');
    }

    if (!isDetailView && view.viewType === 6 && view.childType === 1) {
      const singleHeader = document.querySelector('.SingleViewHeader');
      fixedTabsEl && fixedTabsEl.classList.add(isSingleView && !singleHeader ? 'top0' : 'top41');
    }
  };
  renderApprove = () => {
    const {
      isEditRecord,
      externalPortalConfig,
      recordInfo,
      recordBase,
      workflow,
      formData,
      payConfig,
      updatePayConfig = () => {},
      isRecordLock,
    } = this.props;
    const { approveCount } = this.state;
    const allowApprove =
      this.isLoadApprove &&
      isOpenPermit(permitList.approveDetailsSwitch, recordInfo.switchPermit, recordBase.viewId) &&
      (md.global.Account.isPortal ? externalPortalConfig.approved : true);

    const getList = () => {
      if (workflow) {
        return [];
      }

      if (allowApprove && !isEditRecord) {
        return [
          {
            controlName: _l('审批') + (approveCount ? `(${approveCount})` : ''),
            controlId: 'approve',
            showTabLine: true,
            tabContentNode: (
              <div
                className="flexColumn h100"
                style={{
                  backgroundColor: 'var(--color-background-secondary)',
                }}
              >
                <SheetWorkflow
                  onListUpdate={this.getApproveTodoList}
                  appId={recordBase.appId}
                  isCharge={recordInfo.roleType === 2}
                  isRecordLock={isRecordLock}
                  projectId={recordInfo.projectId}
                  worksheetId={recordBase.worksheetId}
                  recordId={recordBase.recordId}
                  controls={formData}
                  hideStep={
                    (recordInfo.switchPermit || []).find(o => o.type === permitList.approveDetailsSwitch)
                      ?.displayFlowChart === 1
                  }
                />
              </div>
            ),
          },
        ];
      } else {
        return [];
      }
    };

    let list = getList();

    if (payConfig.rowDetailIsShowOrder && !_.get(window, 'shareState.isPublicRecord') && this.isLoadApprove) {
      list = [
        ...list,
        {
          controlName: _l('支付'),
          controlId: 'pay',
          tabContentNode: (
            <div
              className="flexColumn h100"
              style={{
                backgroundColor: 'var(--color-background-secondary)',
              }}
            >
              <PayLog
                projectId={recordInfo.projectId}
                worksheetId={recordBase.worksheetId}
                rowId={recordBase.recordId}
                appId={recordBase.appId}
                viewId={recordBase.viewId}
                updatePayConfig={updatePayConfig}
              />
            </div>
          ),
        },
      ];
    }

    return list;
  };

  renderHeader({ formCoverVisible } = {}) {
    const {
      getDataType,
      onClose,
      random,
      isEditRecord,
      hideHeader,
      recordInfo,
      recordBase,
      formData,
      header,
      view = {},
      updateRecordDialogOwner = () => {},
      isRecordLock,
    } = this.props;
    const { advancedSetting, formStyleImggeData, ownerAccount, allowEdit, projectId, entityName } = recordInfo;
    const { worksheetId, recordId, appId } = recordBase || {};

    const isPublicShare =
      _.get(window, 'shareState.isPublicRecord') ||
      _.get(window, 'shareState.isPublicView') ||
      _.get(window, 'shareState.isPublicPage');

    if (isEditRecord || hideHeader) return null;
    const isCoverid = _.get(advancedSetting, 'coverid') && !_.isEmpty(formStyleImggeData);

    const ownerControl = _.find(formData, c => c.controlId === 'ownerid');

    const showOwner =
      ownerControl &&
      !_.isEmpty(ownerAccount) &&
      !_.find(view.controls, controlId => controlId === 'ownerid') &&
      (controlState(ownerControl).visible || ownerControl.controlId === 'ownerid');
    const ownerEditable =
      ownerControl &&
      allowEdit &&
      controlState(ownerControl).editable &&
      recordBase.from !== RECORD_INFO_FROM.DRAFT &&
      !window.isPublicApp;

    if ((!formCoverVisible && isCoverid) || (formCoverVisible && !isCoverid)) {
      return;
    }

    const sheetInfo = (
      <Fragment>
        {getDataType === 21 ? (
          <div className="sheetName ellipsis">{_l('编辑草稿')}</div>
        ) : (
          <div
            className="sheetName bold"
            onClick={() => {
              if (location.pathname.indexOf('public') > -1 || window.isPublicApp || md.global.Account.isPortal) return;
              const url = `/mobile/recordList/${recordBase.appId}/${recordInfo.groupId}/${recordBase.worksheetId}${recordBase.viewId ? '/' + recordBase.viewId : ''}`;

              if (!window.isMingDaoApp) {
                window.open(pathCompletion(url), '_blank', 'noopener');
                return;
              }

              onClose && onClose();
              window.mobileNavigateTo && window.mobileNavigateTo(url);
            }}
          >
            <span className="ellipsis">{recordInfo.worksheetName}</span>
          </div>
        )}
        <div className="flex"></div>
        {showOwner && (
          <RecordOwner
            projectId={projectId}
            appId={appId}
            worksheetId={worksheetId}
            recordId={recordId}
            isRecordLock={isRecordLock}
            ownerEditable={ownerEditable}
            ownerAccount={ownerAccount}
            entityName={entityName}
            updateRecordDialogOwner={updateRecordDialogOwner}
          />
        )}
      </Fragment>
    );

    if (formCoverVisible && isCoverid) {
      // 渲染封面
      return (
        <div className="mobileFormTop Relative">
          <FormCover
            flag={random.toString()}
            formData={formData}
            widgetStyle={advancedSetting}
            worksheetId={recordBase.worksheetId}
            recordId={recordBase.recordId}
          />
          {!isPublicShare && (
            <div
              className={cx('flexRow sheetNameWrap fixedSheetNameWrap', {
                Absolute: view.viewType === 6 && view.childType === 1,
              })}
            >
              <div className="flexRow alignItemsCenter w100">
                {/* {refreshRecordIcon} */}
                {sheetInfo}
              </div>
            </div>
          )}
        </div>
      );
    } // 审批详情 header

    if (header) {
      return <div className="flexRow sheetNameWrap">{header}</div>;
    }

    if (isPublicShare) return null;
    return (
      <div className="flexRow sheetNameWrap">
        <div className="flexRow alignItemsCenter w100">
          {/* {getDataType !== 21 && refreshRecordIcon} */}
          {sheetInfo}
        </div>
      </div>
    );
  }

  renderCustomFields() {
    const {
      customwidget,
      random,
      resetTabToFirstFlag,
      relationActionData,
      isEditRecord,
      isDefaultEditMode,
      isRecordLock,
      recordInfo,
      recordBase,
      formData,
      getDataType,
      registerCell,
      controlProps,
      changeMobileTab,
      workflow,
      currentTab,
      isDraft,
      view,
      filledByAiMap,
    } = this.props;
    const { from } = recordBase;
    // 默认编辑只开放字段交互，页面标题、页签和 footer 仍按查看态渲染。
    const isFormEditable = (isEditRecord || isDefaultEditMode) && !this.isEditBlocked;
    // 表单含子表字段（type 34）就按草稿 ID 和编辑状态设置 key，子表被规则隐藏时也算。
    // 点编辑或取消时 key 改变，React 会重新挂载字段表单，把上一状态的子表筛选和加载结果留在旧实例。
    const draftFormKey =
      from === RECORD_INFO_FROM.DRAFT && formData.some(item => item.type === 34)
        ? `${recordBase.recordId}-${isFormEditable}`
        : undefined;
    const approveInfo = this.renderApprove();
    const NOT_LOGIN_HIDDEN_TYPES = [26, 27, 21, 48];
    const ignoreLock =
      from === RECORD_INFO_FROM.WORKFLOW ||
      from === RECORD_INFO_FROM.DRAFT ||
      location.href.indexOf('/public/workflow') > -1;
    return (
      <div
        className={cx('flex customFieldsWrapper h100', {
          edit: isEditRecord,
          overflowHidden: !isEditRecord && _.includes([29, 51], currentTab.type) && !window.isDingTalk,
        })}
        onChangeCapture={this.props.onInput}
        ref={con => (this.con = con)}
      >
        <CustomFields
          key={draftFormKey}
          ref={customwidget}
          isCharge={recordBase.isCharge}
          ignoreLock={ignoreLock}
          showError={false}
          disabled={
            this.isEditBlocked || (workflow && from !== 6 ? !recordInfo.allowEdit || isRecordLock : !isFormEditable)
          }
          renderAsRecordInfo={isDefaultEditMode}
          from={from === 21 ? from : recordBase.recordId && !isFormEditable ? 3 : 6}
          isEditing={isFormEditable}
          isDraft={isDraft || from === RECORD_INFO_FROM.DRAFT}
          flag={random.toString()}
          projectId={recordInfo.projectId}
          entityName={recordInfo.entityName}
          appId={recordBase.appId}
          worksheetId={recordBase.worksheetId}
          viewId={recordBase.viewId}
          recordId={recordBase.recordId}
          groupId={recordBase.groupId}
          rules={recordInfo.rules}
          controlProps={controlProps}
          registerCell={registerCell}
          isWorksheetQuery={recordInfo.isWorksheetQuery}
          recordCreateTime={recordInfo.createTime}
          view={view}
          data={formData.filter(item => {
            return (
              (isFormEditable
                ? true
                : recordBase.workId && recordBase.instanceId
                  ? !(item.type === 43 && !controlState(item, from).editable)
                  : item.type !== 43) &&
              !(_.get(window, 'shareState.isPublicForm') && _.includes(NOT_LOGIN_HIDDEN_TYPES, item.type))
            );
          })}
          onChange={this.props.onChange}
          onSave={this.props.onSave}
          sheetSwitchPermit={recordInfo.switchPermit}
          widgetStyle={recordInfo.advancedSetting}
          verifyAllControls={getDataType === 21}
          tabControlProp={{
            otherTabs: approveInfo,
            changeMobileTab,
            relationActionData,
            resetTabToFirstFlag,
          }}
          mobileApprovalRecordInfo={{
            instanceId: recordBase.instanceId,
            workId: recordBase.workId,
          }}
          filledByAiMap={filledByAiMap}
        />
      </div>
    );
  }

  renderRecordLock = () => {
    const { recordInfo } = this.props;
    const { ruleItems = [] } = _.find(recordInfo.rules, r => r.type === 2) || {};

    const message = _.get(ruleItems, '0.message');
    if (!message) return null;

    return (
      <LockWrap>
        <span className="textSecondary">{message}</span>
      </LockWrap>
    );
  };

  get isEditBlocked() {
    return !!(this.props.editLockRejected || this.props.editLockedUser);
  }

  render() {
    const {
      isModal,
      isEditRecord,
      isDefaultEditMode,
      recordInfo,
      recordBase,
      formData,
      workflow,
      currentTab,
      payConfig = {},
      controlProps,
      isRecordLock,
      editLockedUser,
      updatePayConfig = () => {},
    } = this.props;
    const { entityName } = recordInfo;
    const recordTitle = getTitleTextFromControls(formData);
    const isFormEditable = (isEditRecord || isDefaultEditMode) && !this.isEditBlocked;
    return (
      <Fragment>
        {this.renderHeader()}
        <div
          ref={ele => (this.formWrap = ele)}
          className={cx('flexColumn flex recordScroll', {
            detailViewRecordScroll: this.isEmbeddedDetailView,
          })}
          style={{
            overflowX: 'hidden',
            overflowY: 'auto',
            '--mobile-record-tabs-top': `${this.state.fixedTabsTop || 0}px`,
          }}
          onScroll={this.handleScroll}
        >
          <PullToRefreshWrapper disabled={isFormEditable} onRefresh={controlProps.refreshRecord}>
            <DocumentTitle
              title={
                isEditRecord
                  ? `${_l('编辑')}${entityName}`
                  : recordTitle
                    ? `${recordTitle}`
                    : `${entityName}${_l('详情')}`
              }
            />
            {this.renderHeader({
              formCoverVisible: true,
            })}
            {!isEditRecord && (
              <div
                className={cx('header', {
                  pTop10: !isModal,
                  hasRecordStatus: isRecordLock || editLockedUser || recordInfo.allowEdit === false,
                })}
              >
                <div className="title">
                  {(isRecordLock || editLockedUser || recordInfo.allowEdit === false) && (
                    <Icon
                      icon="lock"
                      className="recordTitleLock Font20 textSecondary"
                      aria-label={isRecordLock ? _l('记录已锁定') : _l('只读')}
                      onClick={isRecordLock ? this.props.updateRecordLock : undefined}
                    />
                  )}
                  <span className="recordTitleText">{this.props.recordTitle || recordTitle}</span>
                </div>
                {isRecordLock && this.renderRecordLock()}
                {editLockedUser && (
                  <div className="flexRow alignItemsCenter mTop16">
                    <Icon icon="edit" className="Font15 colorPrimary" />
                    <div className="bold colorPrimary mLeft8">{editLockedUser.fullname + _l('编辑中···')}</div>
                  </div>
                )}
              </div>
            )}
            {/* 工作流获取支付链接要显示支付入口 */}
            {(!isEditRecord || _.get(window, 'shareState.isPublicWorkflowRecord')) && (
              <RecordPay
                projectId={recordInfo.projectId}
                appId={recordInfo.appId}
                worksheetId={recordBase.worksheetId}
                viewId={recordBase.viewId}
                rowId={recordBase.recordId}
                from={recordBase.from}
                sheetSwitchPermit={recordInfo.sheetSwitchPermit}
                payConfig={payConfig}
                isRecordLock={isRecordLock}
                entityName={recordInfo.entityName}
                onUpdateSuccess={updatePayConfig}
              />
            )}

            <div className="flex">{this.renderCustomFields()}</div>
            {!_.includes([29, 51], currentTab.type) &&
              workflow &&
              workflow({
                formData,
                hideStep: this.props.hideStep,
              })}
          </PullToRefreshWrapper>
        </div>
      </Fragment>
    );
  }
};
RecordForm = connect(
  state => ({ ..._.pick(state.mobile, ['relationRow', 'loadParams']) }),
  dispatch => bindActionCreators({ ..._.pick(actions, ['updatePageIndex']) }, dispatch),
)(RecordForm);
export default RecordForm;
