import React, { Component, createRef, Fragment } from 'react';
import { flushSync } from 'react-dom';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import { ActionSheet, Button } from 'antd-mobile';
import cx from 'classnames';
import _ from 'lodash';
import { LoadDiv } from 'ming-ui';
import { WaterMark } from 'ming-ui/antd-components';
import { MobileConfirmPopup } from 'ming-ui/antd-mobile-components';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import externalPortalApi from 'src/api/externalPortal';
import paymentAjax from 'src/api/payment';
import worksheetApi from 'src/api/worksheet';
import ChatCount from 'mobile/components/ChatCount';
import { getRecordOpenPreference } from 'mobile/recordOpenPreference';
import * as actions from 'mobile/RelationRow/redux/actions';
import RelationAction from 'mobile/RelationRow/RelationAction';
import MobileRecordRecoverConfirm from 'worksheet/common/newRecord/MobileNewRecord/components/RecordRecoverConfirm';
import { handleSubmitDraft, loadRecord, updateRecord } from 'worksheet/common/recordInfo/crtl';
import { updateRecordLockStatus } from 'worksheet/common/recordInfo/crtl';
import RecordEditLock from 'worksheet/common/recordInfo/RecordEditLock';
import { checkRuleLocked } from 'src/components/Form/core/formUtils';
import RestrictAccessStatus from 'src/components/restrictAccessStatus';
import ShareCardConfig from 'src/components/ShareCardConfig';
import { SHARECARDTYPS } from 'src/components/ShareCardConfig/config';
import { renderText as renderCellText } from 'src/utils/domain/control/display';
import { permitList } from 'src/utils/domain/control/formEnum';
import { isOpenPermit } from 'src/utils/domain/permission/worksheet';
import { VersionProductType } from 'src/utils/domain/shared/productFeatures';
import { RECORD_INFO_FROM } from 'src/utils/domain/worksheet/constants';
import { getRecordTempValue } from 'src/utils/domain/worksheet/record';
import { emitter } from 'src/utils/platform/browser/dom';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { isPublicLink } from 'src/utils/platform/runtime/shareState';
import { getColorValue } from 'src/utils/platform/theme/color';
import { getTranslateInfo } from 'src/utils/services/app';
import { KVGet, removeTempRecordValueFromLocal, saveTempRecordValueToLocal } from 'src/utils/services/cache/record';
import { addBehaviorLog, compatibleMDJS, getFeatureStatus } from 'src/utils/services/project';
import { replaceControlsTranslateInfo } from 'src/utils/services/translation/app';
import { getRowGetType } from 'src/utils/services/worksheet/access';
import { RECORD_OPEN_MODE, resolveInitialRecordMode, shouldResolveInitialRecordMode } from './initialRecordMode';
import RecordFooter from './RecordFooter';
import RecordForm from './RecordForm';
import { Abnormal, Loading } from './RecordState';
import { isPagedRelationTable } from './relationTable';
import './RecordInfo.less';

const imgAndVideoReg = /(swf|avi|flv|mpg|rm|mov|wav|asf|3gp|mkv|rmvb|mp4|gif|png|jpg|jpeg|webp|svg|psd|bmp|tif|tiff)/i;

// 暂定门槛，待 App 最终确认支持导航栏背景色的版本后调整。
const NAVIGATION_COLOR_MIN_VERSION = '17.5.0';

function supportsNavigationColors(versionName) {
  if (typeof versionName !== 'string' || !/^\d+\.\d+\.\d+$/.test(versionName)) return false;
  const version = versionName.split('.').map(Number);
  const minimum = NAVIGATION_COLOR_MIN_VERSION.split('.').map(Number);
  if (!version.every(Number.isSafeInteger)) return false;
  for (let i = 0; i < minimum.length; i++) {
    if (version[i] !== minimum[i]) return version[i] > minimum[i];
  }

  return true;
}

let RecordInfo = class RecordInfo extends Component {
  constructor(props) {
    super(props);
    this.state = {
      loading: true,
      submitLoading: false,
      recordLockPending: false,
      isSettingTempData: false,
      refreshBtnNeedLoading: false,
      formChanged: false,
      nativeNavigationStatus: 'idle',
      cancelConfirmation: null,
      random: '',
      isEditRecord: props.isEditRecord || false,
      // 记录打开偏好与实时编辑状态分开保存：默认查看下手动编辑仍沿用原有交互。
      recordOpenMode: null,
      preferredRecordOpenMode: null,
      abnormal: false,
      recordInfo: {},
      recordBase: {},
      tempFormData: [],
      externalPortalConfig: {},
      recordId: props.recordId,
      currentTab: {},
      resetTabToFirstFlag: 0,
      restoreVisible: false,
      payConfig: {},
      // 支付相关
      currentRecordIndex: 0,
      //  当前记录在列表中第几条
      isRecordLock: false,
      // 记录是否锁定
      editLockedUser: null,
      editLockRejected: false,
      landPageWorksheetInfo: {},
    };
    this.submitType = '';
    this.refreshEvents = {};
    this.cellObjs = {};
    this.submitPending = false;
    this.debounceRefresh = _.debounce(this.refreshEvent, 1000);
    this.draftType = 'save'; // save: 保存  submit: 提交,

    this.chatCountRef = createRef();
  }

  get isPublicShare() {
    return (
      _.get(window, 'shareState.isPublicRecord') ||
      _.get(window, 'shareState.isPublicView') ||
      _.get(window, 'shareState.isPublicPage') ||
      _.get(window, 'shareState.isPublicQuery') ||
      _.get(window, 'shareState.isPublicPrint')
    );
  }

  get discussId() {
    const url = new URL(location.href);
    const discussId = url.searchParams.get('inboxId');

    if (!this.props.isModal && discussId) {
      return discussId;
    }

    return undefined;
  }

  get isDefaultEditMode() {
    return this.state.recordOpenMode === RECORD_OPEN_MODE.EDIT;
  }

  get showUnsavedChangesBar() {
    const { formChanged, isEditRecord } = this.state;

    // 默认编辑保持查看态页面结构，仅开放表单字段编辑；手动编辑继续使用原编辑页和底部按钮。
    return this.isDefaultEditMode && !isEditRecord && formChanged;
  }

  get showH5UnsavedChangesBar() {
    // App 从首次修改渲染起就隐藏横幅，仅接管失败时回退，避免等待原生回调期间闪动。
    return this.showUnsavedChangesBar && (!window.isMingDaoApp || this.state.nativeNavigationStatus === 'failed');
  }

  customwidget = React.createRef();

  syncNativeNavigation = () => {
    const { loading, abnormal, recordId } = this.state;

    if (!window.isMingDaoApp || !this.showUnsavedChangesBar || loading || abnormal) {
      this.releaseNativeNavigation();
      return;
    }

    if (this.nativeNavigation?.recordId === recordId) return;
    this.releaseNativeNavigation();

    const session = { sessionId: _.uniqueId('mobile-record-edit-'), recordId };
    this.nativeNavigation = session;
    const isCurrentSession = () => !this.unmounted && this.nativeNavigation === session && !session.failed;

    const fail = () => {
      if (!isCurrentSession()) return;
      // 接管失败保留 H5 操作入口，同一轮修改不反复重试。
      session.failed = true;
      this.setState({ nativeNavigationStatus: 'failed' });
    };

    const takeOver = (supportsColors = false) => {
      if (!isCurrentSession() || session.takeOverStarted) return;
      session.takeOverStarted = true;
      window.clearTimeout(session.versionTimeout);
      try {
        // 原生导航沿用 H5 已修改横幅的当前主题主色，桥接需传实际色值。
        const backgroundColor = supportsColors ? getColorValue('var(--color-primary)').trim() : '';
        const textColors = backgroundColor ? { color: '#ffffff', colorInDark: '#ffffff' } : {};
        compatibleMDJS(
          'takeOverNavigationBarItems',
          {
            sessionId: session.sessionId,
            nav: {
              ...(backgroundColor ? { backgroundColor, backgroundColorInDark: backgroundColor } : {}),
              back: { visible: false },
              left: {
                mode: 'button',
                text: _l('取消'),
                ...textColors,
              },
              title: { mode: 'text', text: _l('已修改'), ...textColors },
              right: [{ mode: 'button', text: _l('更新'), ...textColors }],
            },
            onAction: event => {
              if (
                !isCurrentSession() ||
                !this.showUnsavedChangesBar ||
                this.submitPending ||
                this.state.submitLoading
              ) {
                return;
              }

              if (event.slot === 'right' && event.index === 0 && event.action === 'tap') {
                // 原生按钮不会触发 WebView 输入框失焦，先同步控件值及表单状态再收集提交字段。
                flushSync(() => document.activeElement?.blur?.());
                this.setState({ cancelConfirmation: null });
                this.handleSaveRecord();
              } else if (event.slot === 'left' && event.action === 'tap') {
                this.handleConfirmCancel();
              }
            },
            success: () => {
              if (isCurrentSession()) this.setState({ nativeNavigationStatus: 'active' });
            },
            fail,
          },
          fail,
        );
      } catch {
        fail();
      }
    };

    // 老包可能不回调；查询失败/超时只放弃配色，保留原生取消和更新操作。
    session.versionTimeout = window.setTimeout(() => takeOver(), 1500);
    try {
      compatibleMDJS(
        'getAppVersion',
        {
          success: res => takeOver(supportsNavigationColors(res?.versionName)),
          fail: () => takeOver(),
        },
        () => takeOver(),
      );
    } catch {
      takeOver();
    }
  };

  releaseNativeNavigation = () => {
    const session = this.nativeNavigation;
    if (!session) return;

    this.nativeNavigation = null;
    window.clearTimeout(session.versionTimeout);
    compatibleMDJS('handOverNavigationBarItems', { sessionId: session.sessionId });
    if (!this.unmounted && this.state.nativeNavigationStatus !== 'idle') {
      this.setState({ nativeNavigationStatus: 'idle' });
    }
  };

  handleConfirmCancel = () => {
    if (this.unmounted || this.submitPending || this.state.submitLoading) return;

    if (!this.state.formChanged) {
      this.handleCancelSave();
    } else if (this.state.cancelConfirmation?.recordId !== this.state.recordId || !this.state.cancelConfirmation) {
      this.setState({ cancelConfirmation: { recordId: this.state.recordId } });
    }
  };

  renderCancelConfirm() {
    const confirmation = this.state.cancelConfirmation;
    if (!confirmation || confirmation.recordId !== this.state.recordId || !this.state.formChanged) return null;

    const handleAction = save => {
      if (
        this.unmounted ||
        this.state.cancelConfirmation !== confirmation ||
        this.state.recordId !== confirmation.recordId ||
        !this.state.formChanged ||
        this.submitPending ||
        this.state.submitLoading
      ) {
        return;
      }

      this.setState({ cancelConfirmation: null });
      if (save) {
        this.handleSaveRecord();
      } else {
        this.handleCancelSave();
      }
    };

    return (
      <MobileConfirmPopup
        visible
        title={_l('是否保存修改的记录 ?')}
        cancelText={_l('放弃')}
        confirmText={_l('保存')}
        onCancel={() => handleAction(false)}
        onConfirm={() => handleAction(true)}
      />
    );
  }

  componentDidMount() {
    emitter.addListener('MOBILE_RELOAD_RECORD_INFO', this.debounceRefresh);
    this.loadRecord();
    this.getPayConfig();

    if (this.props.isLandPage) {
      worksheetApi
        .getWorksheetInfo({
          worksheetId: this.props.worksheetId,
        })
        .then(res => {
          this.setState({
            landPageWorksheetInfo: res,
          });
        });
    }
  }

  componentDidUpdate(prevProps) {
    this.syncNativeNavigation();
    const { relationRow, relationLoading, relationBase } = this.props;
    const { currentTab, recordId, cancelConfirmation, formChanged, loading, abnormal } = this.state;

    if (cancelConfirmation && (cancelConfirmation.recordId !== recordId || !formChanged || loading || abnormal)) {
      this.setState({ cancelConfirmation: null });
    }

    if (relationBase?.rowId !== recordId || relationBase?.controlId !== currentTab.controlId) return;

    // 加载期间不回填 reset 的临时 0；结束时即使数量未再次变化也要同步。
    const relationRowChanged =
      !relationLoading && (!_.isEqual(relationRow, prevProps.relationRow) || prevProps.relationLoading);

    if (this.customwidget && this.customwidget.current && currentTab.type === 29 && relationRowChanged) {
      const { dataFormat } = this.customwidget.current;

      // 异步列表数量不能覆盖表单中尚未保存的关联增删数据。
      if (dataFormat && _.includes(dataFormat.getUpdateControlIds(), currentTab.controlId)) return;

      const relationCount = !_.isNaN(relationRow.count) ? relationRow.count : currentTab.value;

      if (!_.isNaN(relationRow.count) && dataFormat) {
        // 数量回填不是用户编辑，不应将关联字段加入保存名单。
        dataFormat.setControlItemValue(currentTab.controlId, relationRow.count);
        this.customwidget.current.updateRenderData();
      }

      const snapshotUpdate = {};
      const { isEditRecord, tempFormData, recordInfo } = this.state;

      if (!isEditRecord && !this.isDefaultEditMode && !_.isNaN(relationRow.count)) {
        // 查看态的关联操作已保存到服务端，同步进入编辑及取消编辑所用的数量基线。
        const syncCount = controls =>
          controls.map(control =>
            control.controlId === currentTab.controlId && control.value !== relationCount
              ? { ...control, value: relationCount }
              : control,
          );
        if (Array.isArray(tempFormData)) snapshotUpdate.tempFormData = syncCount(tempFormData);
        if (Array.isArray(recordInfo?.formData)) {
          snapshotUpdate.recordInfo = { ...recordInfo, formData: syncCount(recordInfo.formData) };
        }
      }

      this.setState({
        ...snapshotUpdate,
        currentTab: { ...currentTab, value: relationCount },
      });
    }
  }

  componentWillUnmount() {
    this.unmounted = true;
    this.releaseNativeNavigation();
    this.recordEditLock?.destroy();
    emitter.removeListener('MOBILE_RELOAD_RECORD_INFO', this.debounceRefresh);
  }

  loadRelationActionData = tab => {
    const { recordBase, tempFormData, isEditRecord } = this.state;

    if (!tab || tab.type !== 29 || isEditRecord) return;

    const { appId, from, instanceId, recordId: rowId, viewId, workId, worksheetId } = recordBase;
    const requestId = _.uniqueId('mobileRelationLoad_');

    const base = {
      ...(instanceId && workId
        ? { controlId: tab.controlId, instanceId, requestId, rowId, workId, worksheetId }
        : { appId, controlId: tab.controlId, requestId, rowId, viewId, worksheetId }),
      // 从关联表格打开的记录：页签里的关联列表取数带上那条主记录
      relationMaster: this.props.relationMaster,
    };

    this.props.reset();
    if (this.isDefaultEditMode && isPagedRelationTable(tab)) {
      // 默认编辑不显示查看态批量操作，由表格自行加载；使旧页签请求失效并隔离其回填。
      this.props.updateBase({ ...base, controlId: undefined });
      return;
    }

    this.props.updateBase(base);
    this.props.loadRow({ ...tab, formData: tempFormData }, from === 3 ? 1 : from);
  };

  getIsEditLockOpen = recordInfo => {
    const { from, instanceId, workId } = this.props;
    if (from === RECORD_INFO_FROM.WORKFLOW && instanceId && workId) return false;

    const featureType = getFeatureStatus(recordInfo.projectId, VersionProductType.editProtect);
    const rowEditLock = safeParse(_.get(recordInfo, 'advancedSetting.roweditlock')) || {};
    return (
      featureType === '1' &&
      from !== RECORD_INFO_FROM.DRAFT &&
      !_.get(window, 'shareState.isPublicForm') &&
      recordInfo.allowEdit &&
      rowEditLock.isopen === '1'
    );
  };
  refreshEvent = ({ worksheetId, recordId }) => {
    if (worksheetId === this.props.worksheetId && recordId === this.props.recordId) {
      this.refreshRecord();
    }
  }; // 获取支付信息

  getPayConfig = () => {
    const { worksheetId, viewId, enablePayment, from } = this.props;
    const { recordId } = this.state;
    if (!((enablePayment || location.search.includes('payshare=true')) && from !== 21)) return;
    paymentAjax
      .checkPayOrderForRowDetail({
        worksheetId,
        rowId: recordId,
        viewId,
        isOtherPayment: location.search.includes('payshare=true'),
      })
      .then(res => {
        this.setState({
          payConfig: res,
          random: Date.now(),
        });
      });
  };
  loadRecord = async ({ needReLoadSheetSwitch = true, exitEdit = false } = {}, cb = _.noop) => {
    const {
      from,
      view = {},
      controls,
      appId,
      viewId,
      worksheetId,
      relationWorksheetId,
      instanceId,
      workId,
      isWorksheetQuery,
      disableOpenRecordFromRelateRecord,
      currentSheetRows,
      isCharge,
      isRelateRecord,
      relationMaster,
    } = this.props;
    const { recordId } = this.state;
    let { switchPermit } = this.state;

    try {
      const data = await loadRecord({
        appId,
        viewId,
        worksheetId,
        instanceId,
        workId,
        recordId,
        getType:
          !isRelateRecord &&
          getRowGetType(from, {
            discussId: !!this.discussId,
          }),
        getRules: true,
        controls,
        relationWorksheetId,
        relationMaster,
        discussId: this.discussId,
      });

      if (needReLoadSheetSwitch) {
        switchPermit = await worksheetApi.getSwitchPermit({
          worksheetId,
        });
      }

      data.worksheetName = getTranslateInfo(appId, null, worksheetId).name || data.worksheetName; // 设置隐藏字段的 hidden 属性

      data.formData = replaceControlsTranslateInfo(appId, worksheetId, data.formData)
        .filter(c => c.controlId !== 'daid')
        .map(c => {
          if (disableOpenRecordFromRelateRecord) {
            try {
              c.advancedSetting.allowlink = '0';
            } catch (err) {
              console.error(err);
            }
          }

          return {
            ...c,
            hidden: c.hidden || (view.controls || _.get(data, 'view.controls') || []).includes(c.controlId),
          };
        }); // 封面配置

      const { coverid } = data.advancedSetting;
      const formStyleControl = _.find(data.formData, i => i.controlId === coverid) || {};
      const recordInfo = {
        ...data,
        switchPermit,
        isWorksheetQuery: isWorksheetQuery || _.isUndefined(isWorksheetQuery),
        formStyleImggeData: coverid
          ? JSON.parse(formStyleControl.value || '[]').filter(i => imgAndVideoReg.test(i.ext))
          : [],
        rulesLocked: checkRuleLocked(data.rules, data.formData, recordId),
      };

      if (_.get(window, 'shareState.shareId') || window.shareAuthor) {
        recordInfo.allowEdit = false;
        recordInfo.allowDelete = false;
      }

      const isEditLockOpen = this.getIsEditLockOpen(recordInfo);

      if (isEditLockOpen) {
        if (this.recordEditLock) {
          this.recordEditLock.destroy();
          this.recordEditLock.checkAndLock.cancel();
        }

        this.recordEditLock = new RecordEditLock({
          worksheetId,
          recordId,
          openFunctionWrap: this.props.openFunctionWrap,
          rowEditLock: safeParse(_.get(recordInfo, 'advancedSetting.roweditlock')) || {},
          updateLockedUser: this.handleEditLockUpdate,
          onLockCallBack: this.handleEditLockRejected,
          onRefreshRecord: this.handleEditLockRefresh,
        });
      } else if (this.recordEditLock) {
        // 切换记录后不能复用上一条记录的编辑锁，否则会错误地阻止新记录进入编辑态。
        this.recordEditLock.destroy();
        this.recordEditLock.checkAndLock.cancel();
        this.recordEditLock = null;
      }

      let editLockedUser = this.recordEditLock?.lockedUser;
      let initialRecordMode;
      let preferredRecordOpenMode = null;

      // 默认模式在记录权限和编辑锁确定后计算；业务规则只读由表单控制，不覆盖个人打开模式。
      // 每条记录只消费一次初始模式；保存、刷新会再次 loadRecord，但不应因此重新进入编辑态。
      if (
        shouldResolveInitialRecordMode({
          recordId,
          appliedRecordId: this.initialModeAppliedRecordId,
          isExplicitEdit: this.props.isEditRecord,
        })
      ) {
        const initialRecordModeOptions = {
          allowEdit: recordInfo.allowEdit,
          editable: this.props.editable,
          isRecordLocked: data.isLock,
          editLockedUser,
          isPublicShare:
            this.isPublicShare ||
            _.get(window, 'shareState.isPublicForm') ||
            _.get(window, 'shareState.isPublicWorkflowRecord'),
          isPublicApp: window.isPublicApp,
          isDraft: this.props.isDraft || from === RECORD_INFO_FROM.DRAFT,
          isWorkflow: Boolean(this.props.workflow),
        };
        initialRecordMode = resolveInitialRecordMode(initialRecordModeOptions);
        // 独立入口不请求账号偏好；普通记录读取失败时仍可按默认查看打开。
        if (initialRecordMode.shouldApply) {
          const preferredMode = await getRecordOpenPreference().catch(() => RECORD_OPEN_MODE.VIEW);
          if (this.unmounted || recordId !== this.state.recordId) return;

          preferredRecordOpenMode = preferredMode;

          editLockedUser = this.recordEditLock?.lockedUser;
          initialRecordMode = resolveInitialRecordMode({
            ...initialRecordModeOptions,
            preferredMode,
            editLockedUser,
          });
        }

        this.initialModeAppliedRecordId = recordId;
      }

      // 默认编辑复用原表单编辑、校验和保存能力，但不进入会隐藏标题及切换 footer 的旧编辑页。
      const shouldEnableDefaultEdit =
        initialRecordMode?.shouldApply && initialRecordMode.mode === RECORD_OPEN_MODE.EDIT;
      let recordOpenModeUpdate = {};

      if (initialRecordMode) {
        recordOpenModeUpdate = {
          recordOpenMode: initialRecordMode.shouldApply ? initialRecordMode.mode : null,
          preferredRecordOpenMode,
        };
      } else if (this.props.isEditRecord) {
        // 外部显式编辑不是用户的“默认编辑”偏好，不能启用顶部保存条。
        recordOpenModeUpdate = { recordOpenMode: null, preferredRecordOpenMode: null };
      }

      this.setState(
        {
          editLockedUser,
          random: Date.now(),
          editLockRejected: !!this.recordEditLock && !this.recordEditLock.canEdit,
          recordInfo,
          recordBase: {
            from,
            appId: _.isUndefined(appId) ? recordInfo.appId : appId,
            worksheetId,
            viewId,
            instanceId,
            workId,
            recordId,
            isCharge,
          },
          currentRecordIndex: _.findIndex(currentSheetRows, record => {
            return record && record.rowid === recordId;
          }),
          tempFormData: data.formData,
          loading: false,
          refreshBtnNeedLoading: false,
          switchPermit,
          isRecordLock: data.isLock,
          ...(initialRecordMode?.shouldApply || exitEdit
            ? {
                isEditRecord: false,
              }
            : {}),
          ...recordOpenModeUpdate,
        },
        (...args) => {
          if (shouldEnableDefaultEdit && !this.state.editLockRejected) {
            // 默认编辑保留查看态导航，并恢复这条记录上次未保存的本地内容。
            this.loadTempValue(recordInfo.updateTime);
          }

          cb(...args);
          this.getPortalConfigSet();

          if (_.isFunction(this.props.updateRow) && !data.isViewData && _.isFunction(this.props.onClose)) {
            const rowData = safeParse(data.rowData);
            this.props.updateRow({
              recordId,
              rowData: _.omit(rowData, ['allowedit', 'allowdelete']),
              isViewData: rowData.isviewdata,
            });
            this.props.onClose();
          }

          if (window.isWeiXin) {
            ShareCardConfig({
              title: renderCellText((data.formData || []).find(o => o.attribute === 1)),
              projectId: recordInfo?.projectId,
              controls: data.formData,
              worksheetId,
              type: SHARECARDTYPS.RECORD,
            });
          }
        },
      );
    } catch (err) {
      console.error(err);

      if (err && err.resultCode === 4) {
        if (!this.props.isLandPage && _.isFunction(this.props.onClose)) {
          this.props.onClose();
          return;
        }
      }

      this.setState({
        recordInfo: err,
        abnormal: true,
        loading: false,
        refreshBtnNeedLoading: false,
      });
    }
  };
  recordLockPending = false;

  updateRecordLock = () => {
    if (this.recordLockPending) return;

    const { recordInfo, recordId } = this.state;

    if (recordInfo?.roleType === 2 && !isPublicLink()) {
      this.recordLockPending = true;
      this.setState({ recordLockPending: true });
      updateRecordLockStatus(
        {
          ..._.pick(this.props, ['appId', 'viewId', 'worksheetId']),
          recordId,
          updateType: this.state.isRecordLock ? 42 : 41,
        },
        async (err, resdata) => {
          try {
            if (this.unmounted || recordId !== this.state.recordId || !resdata) return;

            const preferredMode =
              !resdata.sys_lock && this.state.recordOpenMode && !this.props.isEditRecord
                ? await getRecordOpenPreference().catch(() => RECORD_OPEN_MODE.VIEW)
                : RECORD_OPEN_MODE.VIEW;
            if (this.unmounted || recordId !== this.state.recordId) return;

            const { recordInfo: currentRecordInfo, editLockedUser, recordOpenMode } = this.state;
            // 独立入口保持原模式；普通记录一次更新锁定状态与编辑模式，不重载详情。
            this.setState({
              isRecordLock: resdata.sys_lock,
              ...(!resdata.sys_lock && recordOpenMode && !this.props.isEditRecord
                ? { preferredRecordOpenMode: preferredMode }
                : {}),
              recordOpenMode:
                recordOpenMode && !this.props.isEditRecord
                  ? resolveInitialRecordMode({
                      preferredMode,
                      allowEdit: currentRecordInfo.allowEdit,
                      editable: this.props.editable,
                      isRecordLocked: resdata.sys_lock,
                      editLockedUser,
                    }).mode
                  : recordOpenMode,
            });
            const entityName = recordInfo.entityName || _l('记录');
            alert(resdata.sys_lock ? _l('%0锁定成功', entityName) : _l('%0已解锁', entityName));
          } finally {
            this.recordLockPending = false;
            if (!this.unmounted) this.setState({ recordLockPending: false });
          }
        },
      );
    }
  };
  refreshRecord = (options = {}) => {
    if (
      (!options?.ignoreEditMode &&
        (this.state.isEditRecord ||
          (this.isDefaultEditMode && !this.state.editLockRejected && !this.state.editLockedUser))) ||
      this.state.refreshBtnNeedLoading
    ) {
      return;
    }

    const isPublicForm = _.get(window, 'shareState.isPublicForm') && window.shareState.shareId;

    if (
      this.state.recordOpenMode &&
      !this.props.isEditRecord &&
      (this.state.isRecordLock || this.state.editLockedUser || this.state.editLockRejected)
    ) {
      // 锁定后的刷新按最新权限、锁和个人偏好恢复模式，避免解锁后停留在临时查看态。
      this.initialModeAppliedRecordId = undefined;
    }

    this.setState({ refreshBtnNeedLoading: true }, () => {
      addBehaviorLog('worksheetRecord', this.props.worksheetId, { rowId: this.state.recordBase?.recordId }); // 埋点
      this.loadRecord(
        {
          needReLoadSheetSwitch: false,
        },
        () => {
          _.each(this.refreshEvents || {}, fn => {
            if (_.isFunction(fn)) {
              fn();
            }
          });
        },
      );
      this.getPayConfig();
    });
    if (_.isFunction(this.refreshEvents.loadCustomBtns) && !isPublicForm) {
      this.refreshEvents.loadCustomBtns();
    }

    if (this.chatCountRef && this.chatCountRef.current) {
      this.chatCountRef.current.getDiscussionsCount();
    }
  };
  getPortalConfigSet = async () => {
    const { appId, getDataType } = this.props;
    const { recordInfo, recordBase } = this.state;
    const { viewId } = recordBase;
    const { switchPermit } = recordInfo;
    let portalConfigSet = {};
    const { id: windowAppId, portalConfig = {} } = window?.appInfo || {};
    const isSameApp = appId === windowAppId;

    const isPublic =
      this.isPublicShare ||
      _.get(window, 'shareState.isPublicForm') ||
      _.get(window, 'shareState.isPublicWorkflowRecord');

    if (isSameApp) {
      portalConfigSet = portalConfig;
    } else if (!isPublic && getDataType !== 21) {
      const showDiscuss = isOpenPermit(permitList.recordDiscussSwitch, switchPermit, viewId);
      const showApprove = isOpenPermit(permitList.approveDetailsSwitch, switchPermit, viewId);

      if (appId && (showDiscuss || showApprove)) {
        // 非同一个应用且讨论或审批没有关闭 去获取外部门户讨论设置
        try {
          portalConfigSet = await externalPortalApi.getConfig({
            appId,
          });
        } catch (e) {
          console.log(e);
        }
      }
    }

    portalConfigSet.allowExAccountDiscuss = portalConfigSet.allowExAccountDiscuss && portalConfigSet.isEnable;
    this.setState({
      externalPortalConfig: portalConfigSet,
    });
  };
  handleFormChange = (data, ids = []) => {
    const { recordBase } = this.state;

    if (this.state.editLockRejected || this.state.editLockedUser) return;

    if (this.recordEditLock && !this.recordEditLock.checkAndLock()) {
      return;
    }

    this.setState({
      formChanged: true,
    });
    const { viewId, recordId } = recordBase;

    if (viewId) {
      const tempRecordValue = getRecordTempValue(data, undefined, {
        updateControlIds: ids,
      });
      saveTempRecordValueToLocal(
        'recordInfo',
        viewId + '-' + recordId,
        JSON.stringify({
          create_at: Date.now(),
          value: tempRecordValue,
        }),
      );
    }
  };
  handleFormInput = event => {
    if (this.state.editLockRejected || this.state.editLockedUser) return;
    if (!this.isDefaultEditMode || this.state.isEditRecord || this.state.formChanged) return;

    const target = event.target;

    if (
      !target.matches?.('input, textarea') ||
      !target.closest?.('.customMobileFormContainer') ||
      // 关联记录、新建弹窗的 Portal 输入仍会沿 React 树经过外层记录。
      // 按最近的字段容器确认归属，避免误标外层为已修改并接管 App 导航。
      // 公共区和页签区共用此容器，不能只匹配其中一个表单区域。
      target.closest('.customFieldsWrapper') !== event.currentTarget ||
      target.type === 'search'
    ) {
      return;
    }

    // 输入控件可能要到失焦才提交表单值；先展示未保存状态，提交仍由控件现有逻辑完成。
    this.setState({ formChanged: true });
  };
  loadTempValue = updateTime => {
    const { recordBase, tempFormData, formChanged } = this.state;
    const { recordId, viewId } = recordBase;
    if (!viewId) return;
    let tempData;

    const handleFillValue = () => {
      if (tempData && !formChanged) {
        const savedData = safeParse(tempData);
        if (_.isEmpty(savedData)) return;
        this.setState({
          isSettingTempData: true,
        });
        const { create_at, value } = savedData;
        const tempRecordCreateTime = new Date(create_at);
        const recordUpdateTime = new Date(updateTime);

        if (tempRecordCreateTime > recordUpdateTime) {
          const newTempData = tempFormData.map(c =>
            typeof value[c.controlId] !== 'undefined' && !((c.type === 29 && c.enumDefault !== 1) || c.type === 34)
              ? {
                  ...c,
                  value:
                    c.type === 34
                      ? {
                          // action: 'clearAndSet',con
                          rows: value[c.controlId],
                        }
                      : value[c.controlId],
                }
              : c,
          );

          if (
            _.isEmpty(
              newTempData.filter(
                c =>
                  typeof value[c.controlId] !== 'undefined' &&
                  !((c.type === 29 && c.enumDefault !== 1) || c.type === 34),
              ),
            )
          ) {
            this.setState({
              isSettingTempData: false,
            });
            return;
          }

          this.setState(
            {
              formChanged: true,
              isSettingTempData: false,
              restoreVisible: tempRecordCreateTime,
              tempFormData: tempFormData.map(c =>
                typeof value[c.controlId] !== 'undefined' && !((c.type === 29 && c.enumDefault !== 1) || c.type === 34)
                  ? {
                      ...c,
                      value:
                        c.type === 34
                          ? {
                              rows: value[c.controlId],
                            }
                          : value[c.controlId],
                    }
                  : c,
              ),
              random: Date.now(),
            },
            () => {},
          );
          setTimeout(() => {
            if (this.customwidget.current && this.customwidget.current.dataFormat) {
              this.customwidget.current.dataFormat.controlIds = tempFormData
                .filter(c => value[c.controlId] && !((c.type === 29 && c.enumDefault !== 1) || c.type === 34))
                .map(c => c.controlId);
            }
          }, 300);
        } else {
          this.setState({
            isSettingTempData: false,
          });
        }
      }
    };

    if (window.isWxWork) {
      KVGet(`${md.global.Account.accountId}${viewId}-${recordId}-recordInfo`).then(data => {
        tempData = data;
        handleFillValue();
      });
    } else {
      tempData = localStorage.getItem(`recordInfo_${viewId}-${recordId}`);
      handleFillValue();
    }
  };
  handleSubmit = ({
    callback,
    noSave,
    ignoreError,
    ignoreAlert = false,
    silent = false,
    ignoreDialog = false,
  } = {}) => {
    if (this.submitPending) return;

    if (window.isPublicApp) {
      alert(_l('预览模式下，不能操作'), 3);
      return;
    }

    this.submitPending = true;
    this.submitOptions = {
      callback,
      noSave,
      ignoreError,
    };
    this.setState({
      submitLoading: true,
    });
    this.customwidget.current.submitFormData({
      ignoreAlert,
      silent,
      ignoreDialog,
    });
  }; // 保存记录后终止子表内请求

  abortChildTable = () => {
    Object.keys(this.cellObjs).forEach(key => {
      if (_.get(this, `cellObjs.${key}.cell.updateAbortController`)) {
        this.cellObjs[key].cell.updateAbortController();
      }
    });
  };
  handleEditLockUpdate = async userInfo => {
    const lock = this.recordEditLock;
    const { recordId, recordOpenMode, editLockRejected, editLockedUser } = this.state;
    const updateId = (this.editLockUpdateId || 0) + 1;
    this.editLockUpdateId = updateId;
    const shouldRestoreMode =
      lock.canEdit && !userInfo && (editLockRejected || editLockedUser) && recordOpenMode && !this.props.isEditRecord;
    const preferredMode = shouldRestoreMode
      ? await getRecordOpenPreference().catch(() => RECORD_OPEN_MODE.VIEW)
      : RECORD_OPEN_MODE.VIEW;

    if (
      this.unmounted ||
      recordId !== this.state.recordId ||
      lock !== this.recordEditLock ||
      updateId !== this.editLockUpdateId
    ) {
      return;
    }

    const { recordInfo, isRecordLock } = this.state;
    this.setState({
      editLockedUser: userInfo,
      editLockRejected: !lock.canEdit,
      ...(shouldRestoreMode && lock.canEdit && this.state.recordOpenMode && !this.props.isEditRecord
        ? {
            preferredRecordOpenMode: preferredMode,
            recordOpenMode: resolveInitialRecordMode({
              preferredMode,
              allowEdit: recordInfo.allowEdit,
              editable: this.props.editable,
              isRecordLocked: isRecordLock,
              editLockedUser: userInfo,
            }).mode,
          }
        : {}),
    });
  };
  handleEditLockRejected = () => {
    this.setState({
      editLockRejected: true,
      ...(this.state.recordOpenMode ? { recordOpenMode: RECORD_OPEN_MODE.VIEW } : {}),
    });
    this.handleCancelSave();
  };
  handleEditLockRefresh = () => {
    this.handleCancelSave(() => {
      // 超时后主动获取最新记录，需要重新判断锁、权限和偏好，不能沿用临时查看态。
      this.initialModeAppliedRecordId = undefined;
      this.refreshRecord({ ignoreEditMode: true });
    });
  };
  handleCancelSave = (cb = () => {}) => {
    const { updateEditStatus = () => {} } = this.props;
    const { currentTab, recordBase, recordInfo } = this.state;
    const shouldResetTab = currentTab.type === 29;
    this.recordEditLock?.cancelEditLock();
    removeTempRecordValueFromLocal('recordInfo', recordBase.viewId + '-' + recordBase.recordId);
    updateEditStatus(false);
    this.customwidget.current.dataFormat.callStore('cancelChange');
    this.abortChildTable();
    this.setState(
      {
        cancelConfirmation: null,
        formChanged: false,
        // 与表单恢复合并，避免释放原生导航时额外渲染，让关联控件用旧值重置。
        nativeNavigationStatus: 'idle',
        isEditRecord: false,
        tempFormData: recordInfo.formData || [],
        restoreVisible: false,
        random: Date.now(),
        resetTabToFirstFlag: shouldResetTab ? Date.now() : this.state.resetTabToFirstFlag,
      },
      () => {
        if (shouldResetTab) {
          this.props.updateActionParams({ isEdit: false, selectedRecordIds: [] });
        }

        _.isFunction(cb) && cb();
      },
    );
  };
  handleTriggerSave = ({ draftType } = {}) => {
    if (this.state.editLockRejected || this.state.editLockedUser) return;
    if (this.submitPending) return;

    if (
      $('.customFormFileBox').find('.uploadingProcessCircle').length ||
      $('.customFormFileBox').find('.fileUpdateLoading').length
    ) {
      alert(_l('附件正在上传，请稍后'), 3);
      return;
    }

    this.submitPending = true;
    this.draftType = draftType;
    this.setState({
      cancelConfirmation: null,
      submitLoading: true,
    });
    const isDraftSave = draftType === 'save';
    this.submitOptions = {
      ignoreError: isDraftSave,
    };
    this.customwidget.current.submitFormData({
      ignoreAlert: isDraftSave,
      ignoreError: isDraftSave,
      ignoreDialog: isDraftSave,
    });
  };
  finishSubmit = () => {
    this.submitPending = false;
    this.setState({
      submitLoading: false,
    });
  };
  handleSave = (error, { data, updateControlIds, isQuickUpdateCheck }) => {
    const {
      allowEmptySubmit,
      isRelateRecord,
      updateEditStatus = () => {},
      onClose = () => {},
      updateRow = () => {},
    } = this.props;
    const { callback = () => {}, noSave, ignoreError } = this.submitOptions || {};
    const { recordInfo, recordBase, tempFormData, currentTab } = this.state;
    const isPublicForm = _.get(window, 'shareState.isPublicForm') && window.shareState.shareId;

    if (error && !ignoreError) {
      callback({
        error: true,
      });
      this.finishSubmit();
      return;
    }

    let hasError;

    if (hasError && !ignoreError) {
      alert(_l('请正确填写%0', recordInfo.entityName), 3);
      callback({
        error: true,
      });
      this.finishSubmit();
      return;
    }

    if (noSave) {
      this.finishSubmit();
      callback();
      return;
    }

    const {
      from,
      instanceId,
      workId,
      relationMaster,
      updateSuccess,
      workflow,
      updateDraftList,
      addNewRecord,
      updateRelateRecord,
    } = this.props;
    this.abortChildTable();
    const isDraft = from === RECORD_INFO_FROM.DRAFT;

    if (isDraft && this.draftType === 'submit') {
      // 提交草稿（转为正常记录）
      handleSubmitDraft(
        {
          formData: data,
          appId: recordBase.appId,
          worksheetId: recordBase.worksheetId,
          viewId: recordBase.viewId,
          recordId: recordBase.recordId,
          rules: _.get(this.props, 'worksheetInfo.rules'),
          triggerUniqueError: badData => {
            if (this.customwidget.current && _.isFunction(this.customwidget.current.uniqueErrorUpdate)) {
              this.customwidget.current.uniqueErrorUpdate(badData);
            }
          },
          onSubmitEnd: () => {
            this.finishSubmit();
            onClose();
          },
          onSubmitSuccess: rowData => {
            // 更新草稿列表
            if (_.isFunction(updateDraftList)) {
              updateDraftList(recordBase.recordId);
            } else if (location.pathname.includes('mobile/record')) {
              // 新开页提交成功后刷新成正常记录
              location.href = pathCompletion(
                `/mobile/record/${recordBase.appId}/${recordBase.worksheetId}/${rowData.rowid}`,
              );
            } // 更新记录列表

            if (_.isFunction(addNewRecord)) {
              addNewRecord(rowData);
            }
          },
        },
        err => {
          setTimeout(this.finishSubmit, 600);

          if (err) {
            callback({
              error: err,
            });
          }
        },
      );
      return;
    }

    const isDefaultEditMode = this.isDefaultEditMode;

    const alertSaveError = () => {
      if (isDefaultEditMode) {
        alert(_l('保存失败'), 2);
      }
    };

    updateRecord(
      {
        appId: recordBase.appId,
        worksheetId: recordBase.worksheetId,
        viewId: recordBase.viewId,
        recordId: recordBase.recordId,
        getType:
          isDraft || isRelateRecord
            ? undefined
            : getRowGetType(from, {
                discussId: !!this.discussId,
              }),
        projectId: recordInfo.projectId,
        instanceId,
        workId,
        relationMaster,
        data,
        updateControlIds,
        updateSuccess,
        isDraft,
        allowEmptySubmit,
        draftType: this.draftType,
        setSubListUniqueError: alertSaveError,
        setServiceError: alertSaveError,
        setRuleError: alertSaveError,
        triggerUniqueError: badData => {
          if (this.customwidget.current && _.isFunction(this.customwidget.current.uniqueErrorUpdate)) {
            this.customwidget.current.uniqueErrorUpdate(badData);
          }
        },
        alertLockError: () => {
          alert(_l('记录已锁定，无法保存'), 3);
        },
      },
      (err, resdata, logId) => {
        if (!err) {
          if (isDefaultEditMode) {
            alert(_l('保存成功'));
          }

          const formData = tempFormData.map(c =>
            _.assign({}, c, {
              value: resdata[c.controlId],
            }),
          );
          updateRow({
            recordId: recordBase.recordId,
            rowData: _.omit(resdata, ['allowedit', 'allowdelete']),
            isViewData: resdata.isviewdata,
          });
          updateEditStatus(false);
          updateRelateRecord && updateRelateRecord(formData); // 更新草稿列表

          if (_.isFunction(updateDraftList)) {
            updateDraftList(
              recordBase.recordId,
              Object.assign(recordInfo, {
                formData,
              }),
            );
          }

          // 与桌面端一致，保存成功后重置子表 store（加载/赋值标记、变更集）；
          // 否则子表不会重新加载行，原始行停留在首次加载，后续清空赋值的删除名单会漏删保存后新建的子记录
          if (_.get(this, 'customwidget.current.dataFormat.callStore')) {
            this.customwidget.current.dataFormat.callStore('reset');
          }

          this.setState(
            {
              formChanged: false,
              // 普通记录由 loadRecord 回填时统一刷新，避免同一次保存重复加载关联列表。
              ...(workflow ? { isEditRecord: false, random: Date.now() } : {}),
              recordInfo: Object.assign(recordInfo, {
                formData,
              }),
              tempFormData: formData,
            },
            () => {
              if (this.unmounted) return;

              const refreshRelationActions = () => {
                // 编辑态进入关联标签时会清空批量操作数据，回填后再恢复操作状态。
                if (currentTab.type === 29) {
                  this.loadRelationActionData(currentTab);
                }
              };

              if (workflow) {
                refreshRelationActions();
                this.finishSubmit();
              } else {
                // 回填期间保留保存遮罩，避免尚未重置的关联增删状态参与下一轮编辑。
                this.loadRecord({ exitEdit: true }, refreshRelationActions).finally(() => {
                  if (!this.unmounted) this.finishSubmit();
                });
              }
            },
          );
          this.recordEditLock?.cancelEditLock();

          if (_.isFunction(callback)) {
            callback({
              logId,
            });
          }

          if (!workflow) {
            this.getPayConfig();
          }

          this.refreshSubList(data, updateControlIds);

          if (_.isFunction(this.refreshEvents.loadCustomBtns) && !isPublicForm) {
            this.refreshEvents.loadCustomBtns();
          }

          if (!isQuickUpdateCheck && !resdata.isviewdata && _.isFunction(onClose)) {
            onClose();
          }
        } else {
          this.finishSubmit();
          callback({
            error: err,
          });
        }
      },
    );
  };
  handleSaveRecord = () => {
    if (window.isPublicApp) {
      alert(_l('预览模式下，不能操作'), 3);
      return;
    }

    this.handleTriggerSave(
      this.props.getDataType === 21
        ? {
            draftType: 'save',
          }
        : undefined,
    );
  };
  refreshSubList = (tempFormData, updateControlIds) => {
    tempFormData
      .filter(c => _.find(updateControlIds, id => c.controlId === id))
      .forEach(c => {
        if (_.isFunction(this.refreshEvents[c.controlId])) {
          this.refreshEvents[c.controlId]({
            noLoading: true,
          });
        }
      });
  };

  renderRecordBtns() {
    const {
      worksheetInfo = {},
      updateEditStatus = () => {},
      isDraft,
      from,
      instanceId,
      workId,
      isLandPage,
      appDetail,
    } = this.props;
    const {
      formChanged,
      isEditRecord,
      recordInfo,
      recordBase,
      isRecordLock,
      editLockedUser,
      tempFormData,
      landPageWorksheetInfo,
    } = this.state;
    return (
      <RecordFooter
        {...this.props}
        editLockRejected={this.state.editLockRejected}
        hideEditButtonOnLock={this.state.preferredRecordOpenMode === RECORD_OPEN_MODE.EDIT}
        isDraft={isDraft || from === RECORD_INFO_FROM.DRAFT}
        formChanged={formChanged}
        isEditRecord={isEditRecord}
        isDefaultEditMode={this.isDefaultEditMode}
        isPublicShare={this.isPublicShare}
        recordBase={recordBase}
        editLockedUser={editLockedUser}
        recordInfo={recordInfo}
        workId={workId}
        instanceId={instanceId}
        formData={tempFormData}
        worksheetInfo={isLandPage ? landPageWorksheetInfo : worksheetInfo}
        appDetail={appDetail}
        loadRecord={() => {
          this.loadRecord();
          this.getPayConfig();
        }}
        handleDeleteSuccess={this.handleDeleteSuccess}
        isRecordLock={isRecordLock}
        updateRecordLock={this.updateRecordLock}
        addRefreshEvents={(key, fn) => {
          this.refreshEvents[key] = fn;
        }}
        onEditRecord={() => {
          const eventData = this.customwidget?.current?.dataFormat?.getDataSource?.() || [];

          // 切换编辑态会重建表单，只保留事件权限，不能带入查看态的 disabled/defaultState。
          const mergeEventPermissions = (fields, runtimeFields) => {
            if (!Array.isArray(fields) || !runtimeFields?.length) return fields;
            const runtimeMap = _.keyBy(runtimeFields, 'controlId');
            return fields.map(field => {
              const runtimeField = runtimeMap[field.controlId];
              if (!runtimeField) return field;

              return {
                ...field,
                ..._.pick(runtimeField, ['eventPermissions']),
                ...(field.relationControls && {
                  relationControls: mergeEventPermissions(field.relationControls, runtimeField.relationControls),
                }),
              };
            });
          };

          updateEditStatus(true);
          this.setState(
            {
              isEditRecord: true,
              tempFormData: mergeEventPermissions(tempFormData, eventData),
              // 取消编辑时恢复字段值，同时保留进入编辑前已生效的事件权限。
              recordInfo: { ...recordInfo, formData: mergeEventPermissions(recordInfo.formData, eventData) },
              random: Date.now(),
            },
            () => {
              this.loadTempValue(recordInfo.updateTime);
            },
          );
        }}
        onSubmitRecord={() => {
          if (window.isPublicApp) {
            alert(_l('预览模式下，不能操作'), 3);
            return;
          }

          const doubleConfirm = safeParse(_.get(worksheetInfo, 'advancedSetting.doubleconfirm'));

          if (_.get(worksheetInfo, 'advancedSetting.enableconfirm') === '1') {
            // 提交二次确认
            let actionHandler = ActionSheet.show({
              actions: [],
              extra: (
                <div className="flexColumn w100">
                  <div className="Font17 textPrimary bold pTop10 mBottom10 TxtLeft breakAll">
                    {doubleConfirm.confirmMsg}
                  </div>
                  <div className="textTertiary breakAll">{doubleConfirm.confirmContent}</div>
                  <div className="valignWrapper flexRow confirm mTop15">
                    <Button
                      className="flex mLeft6 mRight6 Font13 bold textSecondary flex ellipsis"
                      onClick={() => {
                        actionHandler.close();
                      }}
                    >
                      {doubleConfirm.cancelName}
                    </Button>
                    <Button
                      className="flex mLeft6 mRight6 Font13 bold flex ellipsis"
                      color="primary"
                      onClick={() => {
                        this.handleTriggerSave({
                          draftType: 'submit',
                        });
                        actionHandler.close();
                      }}
                    >
                      {doubleConfirm.sureName}
                    </Button>
                  </div>
                </div>
              ),
            });
          } else {
            this.handleTriggerSave({
              draftType: 'submit',
            });
          }
        }}
        onCancelSave={this.handleConfirmCancel}
        onSaveRecord={this.handleSaveRecord}
        onUpdate={(changedValue, record) => {
          let newValue = { ...changedValue };

          if (_.filter(tempFormData, c => c.type === 34 && changedValue[c.controlId]).length) {
            newValue = _.omit(record, ['allowedit', 'allowdelete']);
          }

          const newFormData = tempFormData.map(c =>
            _.assign({}, c, {
              value: !_.isUndefined(newValue[c.controlId]) ? newValue[c.controlId] : c.value,
            }),
          );
          Object.keys(changedValue).forEach(key => {
            if (_.isFunction(this.refreshEvents[key])) {
              this.refreshEvents[key]();
            }
          });
          this.setState({
            tempFormData: newFormData,
          });
        }}
      />
    );
  }

  renderFooter() {
    const { footer, isDraft } = this.props;
    const {
      recordInfo = {},
      recordBase,
      currentTab,
      isEditRecord,
      tempFormData,
      editLockedUser,
      isRecordLock,
    } = this.state;

    if (this.showUnsavedChangesBar) {
      return null;
    }

    if (_.isFunction(this.props.renderFooter)) {
      return (
        <div className="flexRow alignItemsCenter bgPrimary pAll10 footer">
          {this.props.renderFooter({
            onSubmit: this.handleSubmit,
          })}
        </div>
      );
    }

    if (footer && !recordBase.viewId) {
      return React.cloneElement(footer, {
        onSubmit: this.handleSubmit,
        handleClickFlow: () =>
          this.setState({
            random: Date.now(),
          }),
      });
    }

    if (this.isPublicShare || (currentTab.type === 51 && !isEditRecord) || ['approve', 'pay'].includes(currentTab.id)) {
      return null;
    }

    if (currentTab.type === 29 && !isEditRecord) {
      return !isRecordLock && !editLockedUser && !this.isDefaultEditMode ? (
        <RelationAction
          isDraft={recordBase.from === RECORD_INFO_FROM.DRAFT || isDraft}
          controlId={currentTab.id}
          getDataType={this.props.getDataType}
          formData={tempFormData}
          rulesLocked={recordInfo.rulesLocked}
          isRecordLock={isRecordLock}
        />
      ) : null;
    }

    return this.renderRecordBtns();
  }

  renderUnsavedChangesBar() {
    if (!this.showH5UnsavedChangesBar) return null;

    return (
      <div className="unsavedChangesBar flexRow alignItemsCenter">
        <span className="Font18 bold">{_l('已修改')}</span>
        <div className="unsavedChangesActions flexRow alignItemsCenter">
          <button
            type="button"
            className="unsavedChangesCancelButton Font13 bold"
            disabled={this.state.submitLoading}
            onClick={this.handleConfirmCancel}
          >
            {_l('取消')}
          </button>
          <div
            className="unsavedChangesSaveButton Font13 bold flexRow alignItemsCenter justifyContentCenter"
            role="button"
            tabIndex={this.state.submitLoading ? -1 : 0}
            aria-disabled={this.state.submitLoading}
            onClick={() => !this.state.submitLoading && this.handleSaveRecord()}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                if (!this.state.submitLoading) this.handleSaveRecord();
              }
            }}
          >
            {_l('保存')}
          </div>
        </div>
      </div>
    );
  }

  renderChatCount() {
    // 有未保存修改时隐藏记录切换和讨论入口，避免离开当前记录或打开其他操作。
    if (this.showUnsavedChangesBar) return null;

    const { isEditRecord, currentTab, externalPortalConfig, recordBase, recordInfo, tempFormData } = this.state;
    const {
      getDataType,
      isModal,
      isSubList,
      chartEntryStyle = {},
      canLoadSwitchRecord,
      workId,
      instanceId,
    } = this.props;
    const { allowExAccountDiscuss, exAccountDiscussEnum } = externalPortalConfig;
    const { appId, worksheetId, viewId, recordId } = recordBase;
    const { switchPermit } = recordInfo;
    const discussVisible = isOpenPermit(permitList.recordDiscussSwitch, switchPermit, viewId);
    const logVisible = isOpenPermit(permitList.recordLogSwitch, switchPermit, viewId);

    const isPublicShare =
      this.isPublicShare ||
      _.get(window, 'shareState.isPublicForm') ||
      _.get(window, 'shareState.isPublicWorkflowRecord');

    const open =
      (!isPublicShare && !md.global.Account.isPortal && (discussVisible || logVisible)) ||
      (md.global.Account.isPortal && allowExAccountDiscuss && discussVisible);
    const showChatMessage = (!getDataType || getDataType !== 21) && open && !isEditRecord && !isSubList;
    const showSwitchRecordEntry = canLoadSwitchRecord && !_.includes(['approve', 'pay'], currentTab.id);

    if (showChatMessage || showSwitchRecordEntry) {
      return (
        <div
          className="extraAction flexRow"
          style={{
            bottom: _.includes(['approve', 'pay'], currentTab.id) && !workId ? 13 : undefined,
            ...chartEntryStyle,
          }}
        >
          {showSwitchRecordEntry && this.renderSwitchRecord()}
          {showChatMessage && (
            <div className="chatMessageContainer mLeft10">
              <ChatCount
                ref={this.chatCountRef}
                allowExAccountDiscuss={allowExAccountDiscuss}
                exAccountDiscussEnum={exAccountDiscussEnum}
                formData={tempFormData}
                recordDiscussSwitch={isOpenPermit(permitList.recordDiscussSwitch, switchPermit, viewId)}
                recordLogSwitch={isOpenPermit(permitList.recordLogSwitch, switchPermit, viewId)}
                worksheetId={worksheetId}
                rowId={recordId}
                viewId={viewId}
                appId={appId}
                autoOpenDiscuss={!isModal && location.search.includes('viewDiscuss')}
                originalData={recordInfo.formData}
                projectId={recordInfo.projectId}
                workId={workId}
                instanceId={instanceId}
              />
            </div>
          )}
        </div>
      );
    }
  }

  loadSwitchRecord = props => {
    const { currentSheetRows = [], loadNextPageRecords = () => {}, loadedRecordsOver } = props || this.props;
    const { recordId, loading, isNextRecord } = this.state;
    if (loading || _.isEmpty(currentSheetRows)) return;

    const index = _.findIndex(currentSheetRows, record => {
      return record && record.rowid === recordId;
    });

    const newIndex = isNextRecord ? index + 1 : index - 1;

    if (!currentSheetRows[newIndex]) {
      if (!loadedRecordsOver && currentSheetRows.length >= 20) {
        loadNextPageRecords();
      } else {
        this.setState({
          currentRecordIndex: index,
        });
      }

      return;
    }

    const newRecordId = currentSheetRows[newIndex].rowid;

    addBehaviorLog('worksheetRecord', this.props.worksheetId, { rowId: newRecordId }); // 埋点

    this.setState(
      {
        recordId: newRecordId,
        loading: true,
        currentRecordIndex: _.findIndex(currentSheetRows, record => {
          return record && record.rowid === newRecordId;
        }),
      },
      () => {
        this.loadRecord();
        this.getPayConfig();
      },
    );
  };
  handleDeleteSuccess = rowid => {
    const { isModal, onClose = () => {}, deleteRow, deleteCallback = () => {} } = this.props;

    if (isModal) {
      const { currentSheetRows = [], changeMobileSheetRows = () => {} } = this.props;
      changeMobileSheetRows(currentSheetRows.filter(r => r.rowid !== rowid));
      if (deleteRow) deleteRow(rowid);
      deleteCallback(rowid);
      onClose();
    } else {
      this.loadRecord(); //兼容商家小票返回商家
    }
  };
  updateRecordOwner = newOwner => {
    const { recordInfo } = this.state;
    this.setState({
      recordInfo: { ...recordInfo, ownerAccount: newOwner },
    });
  };
  renderSwitchRecord = () => {
    const { getDataType, isSubList, currentSheetRows = [], loadedRecordsOver } = this.props;
    const { isEditRecord, currentTab, currentRecordIndex } = this.state;
    if (
      getDataType === 21 ||
      isEditRecord ||
      isSubList ||
      _.isEmpty(currentSheetRows) ||
      _.includes(['approve', 'pay'], currentTab.id) ||
      _.includes([29, 51], currentTab.type)
    )
      return null;
    const needLoad = !loadedRecordsOver && currentSheetRows.length >= 20;
    const hidePre = (!needLoad && !currentSheetRows[currentRecordIndex - 1]) || currentRecordIndex === 0;
    const hideNext = !needLoad && !currentSheetRows[currentRecordIndex + 1];
    return (
      <Fragment>
        {!hidePre && (
          <div
            className="switchRecordEntryWrap"
            onClick={() =>
              this.setState(
                {
                  isNextRecord: false,
                },
                this.loadSwitchRecord,
              )
            }
          >
            <i className="icon icon-arrow-up-border Font20 LineHeight40" />
          </div>
        )}
        {!hideNext && (
          <div
            className="switchRecordEntryWrap mLeft10"
            onClick={() =>
              this.setState(
                {
                  isNextRecord: true,
                },
                this.loadSwitchRecord,
              )
            }
          >
            <i className="icon icon-arrow-down-border Font20 LineHeight42" />
          </div>
        )}
      </Fragment>
    );
  };

  render() {
    const {
      className,
      isModal,
      getDataType,
      onClose,
      renderAbnormal,
      header,
      workflow,
      view,
      worksheetInfo,
      isDraft,
      filledByAiMap,
      recordTitle,
      isCharge,
      isSingleView,
      actionParams,
      relationRows,
      relationRow,
      relationBase = {},
      updateActionParams,
    } = this.props;
    const {
      random,
      isEditRecord,
      loading,
      isSettingTempData,
      submitLoading,
      recordLockPending,
      refreshBtnNeedLoading,
      abnormal,
      restoreVisible,
      recordInfo,
      recordBase,
      tempFormData,
      currentTab,
      externalPortalConfig,
      payConfig,
      isRecordLock,
      editLockedUser,
      resetTabToFirstFlag,
    } = this.state;

    if (loading || isSettingTempData) {
      return <Loading />;
    }

    if (abnormal) {
      if (recordInfo.errorCode === 300016) {
        return <RestrictAccessStatus />;
      } else if (renderAbnormal && recordInfo.resultCode === 7) {
        return renderAbnormal(recordInfo);
      } else {
        const { resultCode, entityName } = recordInfo;

        const name = entityName || _l('记录');

        const errorMsg = resultCode === 7 ? _l('无权限查看%0', name) : _l('%0已被删除或分享已关闭', name);
        return <Abnormal errorMsg={errorMsg} onClose={onClose} />;
      }
    }

    const useWaterMark = !isModal && recordInfo.projectId;
    const Wrap = useWaterMark ? WaterMark : React.Fragment;
    const hideStep =
      (recordInfo.switchPermit || []).find(o => o.type === permitList.approveDetailsSwitch)?.displayFlowChart === 1;
    return (
      <Wrap
        {...(useWaterMark
          ? {
              projectId: recordInfo.projectId,
            }
          : {})}
      >
        <div
          className={cx(
            'recordInfoForm mobileSheetRowRecord flexColumn h100',
            `mobileSheetRowRecord-${recordBase.recordId}`,
            className,
          )}
        >
          {(submitLoading || recordLockPending) && (
            <div className="loadingMask">
              <LoadDiv />
            </div>
          )}
          {this.renderUnsavedChangesBar()}
          {this.renderCancelConfirm()}
          <RecordForm
            editLockRejected={this.state.editLockRejected}
            view={view}
            isSingleView={isSingleView}
            customwidget={this.customwidget}
            isPublicShare={this.isPublicShare}
            random={random}
            resetTabToFirstFlag={resetTabToFirstFlag}
            relationActionData={{
              editBlocked: isRecordLock || !!editLockedUser || this.state.editLockRejected,
              actionParams,
              count: relationRow.count,
              controlId: relationBase.controlId,
              rows: relationRows,
              updateActionParams,
            }}
            isEditRecord={isEditRecord}
            isDefaultEditMode={this.isDefaultEditMode}
            hideHeader={this.showH5UnsavedChangesBar}
            isModal={isModal}
            notModal={this.props.notModal}
            refreshBtnNeedLoading={refreshBtnNeedLoading}
            recordBase={recordBase}
            editLockedUser={editLockedUser}
            registerCell={({ item, cell }) =>
              (this.cellObjs[item.controlId] = {
                item,
                cell,
              })
            }
            controlProps={{
              discussId: this.discussId,
              isCharge,
              // 从关联表格打开的记录：记录内关联表格取数带上那条主记录
              relationMaster: this.props.relationMaster,
              apiQueryMasterData: this.props.apiQueryMasterData,
              addRefreshEvents: (id, fn) => {
                this.refreshEvents[id] = fn;
              },
              refreshRecord: this.refreshRecord,
              updateRelationControls: (controlId, newControls) => {
                if (!this.customwidget.current || !this.customwidget.current.dataFormat) return;
                this.customwidget.current.dataFormat.data = this.customwidget.current.dataFormat.data.map(item => {
                  if (item.type === 34 && item.controlId === controlId) {
                    return { ...item, relationControls: newControls };
                  } else {
                    return item;
                  }
                });
                this.customwidget.current.getFilterDataByRule();
              },
            }}
            changeMobileTab={tab => {
              this.props.updateActionParams({
                isEdit: false,
                selectedRecordIds: [],
              });

              if (isEditRecord) {
                this.props.updateRelationRows([], 0);
              }

              this.loadRelationActionData(tab);

              this.setState({
                currentTab: {
                  id: tab.controlId,
                  ...tab,
                },
              });
            }}
            externalPortalConfig={externalPortalConfig}
            recordInfo={recordInfo}
            formData={tempFormData}
            getDataType={getDataType}
            currentTab={currentTab}
            header={header}
            workflow={workflow}
            hideStep={hideStep}
            payConfig={payConfig}
            worksheetInfo={worksheetInfo}
            isDraft={recordBase.from === RECORD_INFO_FROM.DRAFT || isDraft}
            onChange={this.handleFormChange}
            onInput={this.handleFormInput}
            onSave={this.handleSave}
            updateRecordDialogOwner={this.updateRecordOwner}
            updatePayConfig={this.getPayConfig}
            onClose={onClose}
            isRecordLock={isRecordLock}
            updateRecordLock={this.updateRecordLock}
            filledByAiMap={filledByAiMap}
            recordTitle={recordTitle}
          />
          {this.renderFooter()}
          {this.renderChatCount()}
          {(isEditRecord || this.isDefaultEditMode) && (
            <MobileRecordRecoverConfirm
              visible={restoreVisible}
              title={
                restoreVisible
                  ? _l('已恢复到上次中断内容（%0）', window.createTimeSpan(new Date(restoreVisible)))
                  : _l('已恢复到上次中断内容')
              }
              updateText={_l('确认')}
              cancelText={_l('取消')}
              onUpdate={() => {
                if (!this.recordEditLock || this.recordEditLock?.checkAndLock()) {
                  removeTempRecordValueFromLocal('recordInfo', recordBase.viewId + '-' + recordBase.recordId);
                  this.setState({
                    restoreVisible: false,
                  });
                }
              }}
              onCancel={() => {
                removeTempRecordValueFromLocal('recordInfo', recordBase.viewId + '-' + recordBase.recordId);
                this.setState({
                  formChanged: false,
                  restoreVisible: false,
                  tempFormData: recordInfo.formData || [],
                  random: Date.now(),
                });
              }}
            />
          )}
        </div>
      </Wrap>
    );
  }
};
RecordInfo = connect(
  state => ({
    ..._.pick(state.mobile, ['actionParams', 'relationRow', 'relationRows']),
    relationLoading: _.get(state.mobile, 'loadParams.loading', false),
    relationBase: state.mobile.base,
  }),
  dispatch =>
    bindActionCreators(
      { ..._.pick(actions, ['loadRow', 'reset', 'updateActionParams', 'updateBase', 'updateRelationRows']) },
      dispatch,
    ),
)(RecordInfo);
export default withOpeners(RecordInfo);
