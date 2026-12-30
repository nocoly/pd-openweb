import React, { Component, Fragment, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import cx from 'classnames';
import copy from 'copy-to-clipboard';
import _ from 'lodash';
import { Icon, LoadDiv, ScrollView } from 'ming-ui';
import { Avatar, Input, Modal, Tooltip } from 'ming-ui/antd-components';
import appManagementAjax from 'src/api/appManagement';
import homeApp from 'src/api/homeApp';
import ajaxRequest from 'src/api/worksheet';
import integrationAjax from 'src/pages/integration/api/syncTask';
import processAjax from 'src/pages/workflow/api/process';
import { SHARE_STATE, ShareState, VerificationPass } from 'worksheet/components/ShareState';
import preall from 'src/common/entries/preall';
import AntdThemeProvider from 'src/common/providers/theme/AntdThemeProvider';
import RestrictAccessStatus from 'src/components/restrictAccessStatus';
import AliasDialog from 'src/pages/FormSet/components/AliasDialog';
import { VIEW_DISPLAY_TYPE, VIEW_TYPE_ICON } from 'src/utils/domain/worksheet/constants';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { getTranslateInfo, setFavicon, shareGetAppLangDetail } from 'src/utils/services/app';
import { getCurrentProject } from 'src/utils/services/project';
import { formatProjectDate } from 'src/utils/services/projectDate';
import ApiDocLinks from './components/ApiDocLinks';
import FiltersGenerate from './components/FiltersGenerate';
import Header from './components/Header';
import Mcp from './components/Mcp';
import MoreOption from './components/MoreOption';
import SecretKey from './components/SecretKey';
import WorkAliasDialog from './components/WorkAliasDialog';
import { DATA_PIPELINE_MENUS, MENU_LIST, SIDEBAR_LIST } from './core/applicationConfig';
import { convertControl, isDeveloperPermission } from './core/utils';
import './index.less';

const isMobile = browserIsMobile();
const WHITE_LIST_TEXTAREA_STYLE = { minHeight: 150, maxHeight: 400 };

class WorksheetApi extends Component {
  constructor(props) {
    super(props);
    this.state = {
      data: [],
      selectId: props.isSharePage ? 'worksheetCreateForm' : 'authorizationInstr',
      dataApp: {},
      loading: true,
      showMoreOption: false,
      appKey: '',
      authorizes: [],
      addSecretKey: false,
      errorCode: 0, // 1：工作表不存在 2：应用过期
      aliasDialog: { visible: false, type: 'control' },
      templateControls: [],
      sheetSwitchPermit: [],
      appInfo: {},
      whiteListDialog: false,

      showWorksheetAliasDialog: false,
      // 新增 / 编辑选项集参数列表
      addOptionsParams: [],

      // 获取选项集参数列表
      getOptionsParams: [],

      // 封装业务流程
      selectWorkflowId: '',
      pbcList: [],
      workflowInfo: {},
      dataPipelineList: undefined,
      expandIds: [],
      webhookList: [],
      visibleAppKeys: [],
      visibleSigns: [],
      // 工作流别名相关
      workflowAliasDialog: false,
      workflowAlias: '',
    };
    this.canScroll = true;
    this.contentScrollRef = React.createRef();
  }

  componentDidMount() {
    this.getAppInfo();
  }

  get MENU_LIST() {
    return MENU_LIST;
  }

  get hideMcp() {
    return _.includes(_.get(md, 'global.Config.DisableModules') || [], 'mcp');
  }

  get hideDataPipeline() {
    return _.get(md, 'global.SysSettings.hideDataPipeline') || !_.get(md, 'global.Config.EnableDataPipeline');
  }

  get isDeveloperMode() {
    return isDeveloperPermission(_.get(this.state, 'dataApp.permissionType'));
  }

  getAppInfo() {
    const { isSharePage, shareData = {} } = this.props;
    const appId = this.getId();

    this.setState({
      loading: true,
    });

    const promiseList = isSharePage
      ? [
          // 获取应用下所有工作表信息
          homeApp.getWorksheetsByAppId({
            appId,
            type: 0,
          }),
          homeApp.getApiInfo({ appId }),

          // 获取选项集参数接口
          ajaxRequest.addOrUpdateOptionSetApiInfo(),
          ajaxRequest.optionSetListApiInfo(),
          processAjax.getProcessListApi({ relationId: appId }),
        ]
      : [
          // 获取应用下所有工作表信息
          homeApp.getWorksheetsByAppId({
            appId,
            type: 0,
          }),
          homeApp.getApiInfo({ appId }),
          // 获取选项集参数接口
          ajaxRequest.addOrUpdateOptionSetApiInfo(),
          ajaxRequest.optionSetListApiInfo(),
          processAjax.getProcessListApi({ relationId: appId }),
          // 获取应用详细信息
          homeApp.getApp(
            {
              appId,
              getLang: true,
            },
            {
              silent: true,
            },
          ),
        ];

    Promise.all(promiseList).then(async res => {
      let resArr = isSharePage ? res.concat([undefined]) : res;
      const [
        worksheetList = [],
        appInfo = {},
        addOptionsParams = [],
        getOptionsParams = [],
        processList = [],
        dataApp = {},
      ] = resArr;
      let authorizes = [];

      if (isSharePage) {
        dataApp.iconUrl = shareData.appIcon;
        dataApp.id = shareData.appId;
        dataApp.iconColor = shareData.appIconColor;
        dataApp.name = shareData.appName;
        dataApp.projectId = shareData.projectId;
        dataApp.navColor = shareData.appNavColor;
      } else if (!isDeveloperPermission(dataApp.permissionType)) {
        authorizes = await appManagementAjax.getAuthorizes({ appId });
      }

      const { langInfo, id: dataAppId, projectId } = dataApp;

      if (isSharePage && dataAppId && projectId) {
        await shareGetAppLangDetail({ appId: dataAppId, projectId });
      } else if (langInfo && langInfo.appLangId && langInfo.version !== window[`langVersion-${dataAppId}`]) {
        const lang = await appManagementAjax.getAppLangDetail({
          projectId,
          appId: dataAppId,
          appLangId: langInfo.appLangId,
        });
        window[`langData-${dataAppId}`] = lang.items;
        window[`langVersion-${dataAppId}`] = langInfo.version;
      }

      dataApp.name = getTranslateInfo(dataAppId, null, dataAppId).name || dataApp.name;

      worksheetList.forEach(item => {
        item.workSheetName = getTranslateInfo(dataAppId, null, item.workSheetId).name || item.workSheetName;
      });

      setFavicon(dataApp.iconUrl, dataApp.iconColor);

      for (const item of addOptionsParams.requestParams || []) {
        item.required = item.isRequired ? _l('是') : _l('否');
        item.type = item.dataType;
        item.desc = item.description;
      }

      for (const item of getOptionsParams.requestParams || []) {
        item.required = item.isRequired ? _l('是') : _l('否');
        item.type = item.dataType;
        item.desc = item.description;
      }

      if (dataApp.appStatus === 20) {
        this.setState({ errorCode: 2 });
      }
      // else if (worksheetList.length <= 0) {
      //   this.setState({ errorCode: 1 });
      // }
      else {
        this.setState(
          {
            dataApp,
            worksheetList,
            authorizes,
            appInfo,
            addOptionsParams,
            getOptionsParams,
            pbcList: processList.filter(l => l.startAppType !== 7),
            webhookList: processList.filter(l => l.startAppType === 7),
            selectId:
              !isSharePage && isDeveloperPermission(dataApp.permissionType) && !this.hideMcp
                ? 'mcpServer'
                : this.state.selectId,
          },
          () => {
            document.title = dataApp.name + ' - ' + _l('API说明');
            if (worksheetList.length > 0) {
              this.getWorksheetApiInfo(worksheetList[0].workSheetId);
            } else {
              this.setState({ loading: false });
            }
          },
        );
      }
    });
  }

  getAuthorizes = () => {
    if (this.isDeveloperMode) return;

    appManagementAjax.getAuthorizes({ appId: this.getId() }).then(authorizes => {
      this.setState({ authorizes });
    });
  };

  // 获取工作表信息
  getWorksheetApiInfo = worksheetId => {
    const { selectId } = this.state;
    Promise.all([
      // 获取工作表信息
      ajaxRequest.getWorksheetApiInfo({
        worksheetId,
        appId: this.getId(),
      }),

      // 获取工作表信息
      ajaxRequest.getWorksheetInfo({
        worksheetId,
        getTemplate: true,
      }),
    ])
      .then(result => {
        let [data = [], list = {}] = result;
        const isDataPipeline = selectId.includes('dataPipeline');

        if (list.alias) {
          data = data.map(o => {
            return { ...o, alias: list.alias };
          });
        }

        if (!isDataPipeline) {
          this.MENU_LIST.forEach(item => {
            if (item.id === 'List') {
              item.data.forEach(obj => {
                if (obj.name === 'viewId') {
                  obj.desc = data[0].views.map(o => {
                    return {
                      [o.name]: o.viewId,
                    };
                  });
                }
              });
            }
          });
        }

        this.setState(
          {
            [isDataPipeline ? 'dataPipelineData' : 'data']: data,
            templateControls: list.template.controls || [],
            sheetSwitchPermit: list.switches,
            loading: false,
            alias: list.alias,
          },
          () => {
            this.scrollToFixedPosition();
          },
        );
      })
      .catch(err => {
        this.setState({ loading: false, errorCode: err.errorCode });
      });
  };

  // 获取工作流信息
  getWorkflowApiInfo = processId => {
    processAjax.getProcessApiInfo({ processId, relationId: this.getId() }).then(res => {
      this.setState({ workflowInfo: { ...res, processId } }, () => {
        this.scrollToFixedPosition();
      });
    });
  };

  getDataPipelineWorksheet = () => {
    const { appInfo } = this.state;

    if (this.hideDataPipeline) return;

    this.setState({ dataPipelineLoading: true });

    integrationAjax
      .list(
        {
          projectId: _.get(appInfo, 'apiResponse.projectId'),
          appId: _.get(appInfo, 'apiResponse.appId'),
          status: 'RUNNING',
          pageSize: 1000,
          pageNo: 0,
          taskType: 1,
        },
        { isAggTable: true },
      )
      .then(res => {
        this.setState({ dataPipelineList: res.content, dataPipelineLoading: false });
      });
  };

  getId() {
    const { isSharePage } = this.props;

    if (isSharePage) {
      return this.props.appId;
    }

    const ids = window.location.pathname.replace(/.*\/worksheetapi\//g, '').split('/');
    return ids[0];
  }

  /**
   * 滚动到固定位置
   */
  scrollToFixedPosition(id) {
    const selectId = (id || this.state.selectId).replace('dataPipeline', '');

    if (!$(`#${selectId}-content`)[0]) return;

    setTimeout(() => {
      this.canScroll = true;
      if (this.contentScrollRef.current) {
        this.contentScrollRef.current.scrollToElement($(`#${selectId}-content`)[0]);
      }
    }, 0);
  }

  /**
   * 设置selectId并滚动(三级工作表需获取数据)
   */
  setSelectId({ selectId, worksheetId, workflowId, expandIds }) {
    this.canScroll = false;
    this.setState(
      { selectId, selectWorkflowId: workflowId, workflowInfo: {}, expandIds: expandIds || this.state.expandIds },
      () => {
        if (worksheetId) {
          this.getWorksheetApiInfo(worksheetId);
          return;
        }

        if (workflowId) {
          this.getWorkflowApiInfo(workflowId);
          return;
        }

        if (selectId === 'dataPipeline' && !this.state.dataPipelineList) {
          this.getDataPipelineWorksheet();
          return;
        }

        this.scrollToFixedPosition();
      },
    );
  }

  /**
   * 渲染二三级工作表
   */
  renderSideItem(props) {
    const { worksheetList = [], selectId, dataPipelineList = [], expandIds = [] } = this.state;
    const type = _.get(props, 'type') || 'worksheetCreateForm';
    const list =
      type === 'dataPipeline' ? this.MENU_LIST.filter(l => DATA_PIPELINE_MENUS.includes(l.id)) : this.MENU_LIST;

    return (type === 'dataPipeline' ? dataPipelineList : worksheetList).map(item => {
      const worksheetId = item.workSheetId || item.worksheetId;
      const isSelect = (expandIds[1] || '').includes(worksheetId);
      const prefix = type === 'dataPipeline' ? type : '';

      return (
        <div key={worksheetId} className="worksheetApiMenu">
          <div
            className="worksheetApiMenuItem overflow_ellipsis"
            onClick={() => {
              let id = prefix + worksheetId + this.MENU_LIST[0].id;
              isSelect
                ? this.setState({ expandIds: [expandIds[0]] })
                : this.setSelectId({
                    selectId: id,
                    worksheetId: worksheetId,
                    expandIds: [expandIds[0], id],
                  });
            }}
          >
            <i className={cx('mRight5 textTertiary', isSelect ? 'icon-arrow-down' : 'icon-arrow-right-tip')} />
            {item.workSheetName || item.name}
          </div>
          {isSelect
            ? list.map(o => {
                const id = `${prefix}${worksheetId}${o.id}`;
                return (
                  <div
                    key={worksheetId + o.id}
                    className={cx('worksheetApiMenuItem pLeft58 overflow_ellipsis', {
                      active: selectId === id,
                    })}
                    onClick={() => this.setSelectId({ selectId: id })}
                  >
                    {o.title}
                  </div>
                );
              })
            : null}
        </div>
      );
    });
  }

  /**
   * 渲染工作表侧栏
   */
  renderWorksheetSide() {
    const { expandIds = [] } = this.state;
    const isOpen = expandIds[0] === 'worksheetCreateForm';

    return (
      <div className="worksheetApiMenu">
        <div
          className="worksheetApiMenuTitle"
          onClick={() => {
            isOpen
              ? this.setState({ expandIds: [] })
              : this.setSelectId({
                  selectId: 'worksheetCreateForm',
                  expandIds: ['worksheetCreateForm'],
                });
          }}
        >
          <i className={cx('mRight5 textTertiary', isOpen ? 'icon-arrow-down' : 'icon-arrow-right-tip')} />
          {_l('工作表')}
        </div>
        {isOpen && <Fragment>{this.renderSideItem()}</Fragment>}
      </div>
    );
  }

  // 渲染聚合表侧栏
  renderDataPipelineSide() {
    const { expandIds = [], dataPipelineLoading } = this.state;
    const isOpen = expandIds[0] === 'dataPipeline';

    if (this.hideDataPipeline) return null;

    return (
      <div className="worksheetApiMenu">
        <div
          className="worksheetApiMenuTitle"
          onClick={() =>
            isOpen
              ? this.setState({ expandIds: [] })
              : this.setSelectId({ selectId: 'dataPipeline', expandIds: ['dataPipeline'] })
          }
        >
          <i className={cx('mRight5 textTertiary', isOpen ? 'icon-arrow-down' : 'icon-arrow-right-tip')} />
          {_l('聚合表')}
        </div>
        {dataPipelineLoading && <LoadDiv />}
        {isOpen && this.renderSideItem({ type: 'dataPipeline' })}
      </div>
    );
  }

  /**
   * 渲染封装业务流程、webhook侧栏
   */

  /**
   * 渲染工作流侧栏
   */

  /**
   * 渲染应用角色、筛选侧栏(应用角色为1、筛选为2)
   */

  /**
   * 渲染内容
   */
  renderContent(item, i, type = 'worksheet') {
    const menuList =
      type === 'dataPipeline' ? this.MENU_LIST.filter(l => DATA_PIPELINE_MENUS.includes(l.id)) : this.MENU_LIST;

    return (
      <Fragment key={i + type}>
        {menuList.map((o, i) => {
          const index = _.findIndex(this.MENU_LIST, l => l.id === o.id);
          return (
            <div
              className="flexRow worksheetApiLi"
              key={i + type}
              id={item.worksheetId + this.MENU_LIST[index].id + '-content'}
            >
              {this.renderComparisonTable(item, i, type)}
            </div>
          );
        })}
      </Fragment>
    );
  }

  /**
   * 渲染应用信息
   */

  /**
   * 渲染工作表信息(工作表结构)
   */

  /**
   * 渲染新建工作表
   */

  /**
   * 渲染工作流信息
   */

  /**
   * 渲染应用角色
   */

  /**
   * 拼接url
   */

  onCopy(text) {
    copy(text, { format: 'text/plain' });
    alert(_l('已复制'));
  }

  /**
   * 渲染附录内容
   */

  /**
   * 对照表
   */
  renderComparisonTable(item, i, type) {
    const { isSharePage } = this.props;
    const {
      aliasDialog = {},
      templateControls = [],
      showWorksheetAliasDialog,
      alias,
      dialogType,
      dataApp,
      sheetSwitchPermit,
    } = this.state;
    const isFieldTable = i === 0;
    const data = item[this.MENU_LIST[i].type === 'control' ? 'controls' : 'views'];

    return (
      <Fragment>
        <div className="flex worksheetApiContent1">
          {isFieldTable && (
            <React.Fragment>
              <div className="flexRow alignItemsCenter">
                <div className="Font22 bold flex">{item.name}</div>
                {!isSharePage && (
                  <FiltersGenerate
                    controls={templateControls}
                    projectId={dataApp.projectId}
                    appId={this.getId()}
                    sheetSwitchPermit={sheetSwitchPermit}
                  />
                )}
              </div>
              <div className="Font14 bold mTop20 mBottom40">
                <span className="mRight20 textSecondary">{_l('工作表ID：') + item.worksheetId}</span>
                <span className="textSecondary">{_l('工作表别名：') + (alias || '')}</span>
                {!isSharePage && (
                  <span
                    className="Hand Font13 mLeft20"
                    style={{ color: 'var(--color-primary)' }}
                    onClick={() => this.setState({ showWorksheetAliasDialog: true, dialogType: type })}
                  >
                    {_l('设置')}
                  </span>
                )}
              </div>
            </React.Fragment>
          )}

          <div className="Font17 bold">
            {this.MENU_LIST[i].title}
            {!isSharePage && (
              <span
                className="Right Hand Font13"
                style={{ color: 'var(--color-primary)' }}
                onClick={() => {
                  this.setState({ aliasDialog: { visible: true, type: this.MENU_LIST[i].type }, dialogType: type });
                }}
              >
                {this.MENU_LIST[i].btnText}
              </span>
            )}
          </div>
          <div className="flexRow worksheetApiLine flexRowHeight bold mTop25">
            {this.MENU_LIST[i].fields.map(field => (
              <div key={field.key} className={field.className}>
                {field.text}
              </div>
            ))}
          </div>
          {(isFieldTable ? item.controls : item.views).map((o, index) => {
            return (
              <div key={`${o.controlId || o.viewId}-${index}`} className="flexRow worksheetApiLine flexRowHeight">
                {this.MENU_LIST[i].fields.map(field => {
                  let type = null;
                  let options = [];

                  if (field.key === 'controlType' || field.key === 'desc') {
                    const control = _.find(templateControls, numberType => numberType.controlId === o.controlId) || {};
                    type = control.type;
                    if ([9, 10, 11].includes(type)) {
                      options = (control.options || [])?.map(({ key, value }) => ({ key, value }));
                    }
                  }

                  return (
                    <div key={`data-${field.key}`} className={field.className}>
                      {['controlId', 'viewId'].includes(field.key) && (
                        <Fragment>
                          <div>{o[field.key]}</div>
                          {o.alias && <div>({o.alias})</div>}
                        </Fragment>
                      )}

                      {field.key === 'controlType' &&
                        `${o.type.replace(/（/g, '(').replace(/）/g, ')')}(${type} | ${convertControl(type)})`}

                      {field.key === 'viewType' &&
                        (_.find(VIEW_TYPE_ICON, { id: VIEW_DISPLAY_TYPE[o.type] }) || {}).text}

                      {field.key === 'desc' && (
                        <div className="descBox">
                          <div>{o.desc}</div>
                          {options?.length > 0 && <pre className="descPre">{JSON.stringify(options, null, 2)}</pre>}
                        </div>
                      )}

                      {!['controlId', 'viewId', 'controlType', 'viewType', 'desc'].includes(field.key) && o[field.key]}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        {aliasDialog.visible && aliasDialog.type === this.MENU_LIST[i].type && dialogType === type && (
          <AliasDialog
            type={this.MENU_LIST[i].type}
            data={data}
            controlTypeList={data}
            worksheetId={item.worksheetId}
            appId={this.getId()}
            onClose={isUpdate => {
              this.setState({ aliasDialog: { visible: false }, dialogType: undefined });
              isUpdate && this.getWorksheetApiInfo(item.worksheetId);
            }}
          />
        )}
        {showWorksheetAliasDialog && dialogType === type && isFieldTable && (
          <WorkAliasDialog
            onClose={() => this.setState({ showWorksheetAliasDialog: false, dialogType: undefined })}
            alias={alias}
            appId={this.getId()}
            worksheetId={item.worksheetId}
            updateAlias={alias => {
              this.setState({
                alias,
                data: this.state.data.map(o => ({ ...o, alias: alias })),
                showWorksheetAliasDialog: false,
                dialogType: undefined,
              });
            }}
          />
        )}
      </Fragment>
    );
  }

  /**
   * 授权管理
   */
  renderAuthorizationManagement = () => {
    const { authorizes = [], addSecretKey, visibleAppKeys, visibleSigns, dataApp } = this.state;

    const renderIconRow = (visibleState, text) => {
      const visible = this.state[visibleState].includes(text);

      return (
        <div className="flexRow alignItemsCenter mTop4">
          <Tooltip title={visible ? _l('隐藏') : _l('显示')}>
            <Icon
              icon={visible ? 'visibility_off' : 'eye_off'}
              className="Font16 pointer textSecondary hoverColorPrimaryDark"
              onClick={() => {
                this.setState({
                  [visibleState]: visible
                    ? this.state[visibleState].filter(item => item !== text)
                    : this.state[visibleState].concat(text),
                });
              }}
            />
          </Tooltip>
          <Tooltip title={_l('复制')}>
            <Icon
              icon="copy"
              className="Font16 pointer textSecondary hoverColorPrimaryDark mLeft8"
              onClick={() => this.onCopy(text)}
            />
          </Tooltip>
        </div>
      );
    };

    return (
      <Fragment>
        <div className="worksheetApiContent1">
          <div className="Font22 bold">{_l('授权管理')}</div>
          <div className="mTop24">
            {_l('查看更多')}
            <a
              className="InlineBlock mLeft5 Font13 colorPrimary hoverColorPrimaryDark"
              href={`${md.global.Config.OpenApiDocUrl.replace(/\/+$/, '')}/docs?version=v2&auth=org&lang=${encodeURIComponent(window.getCurrentLang())}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {_l('企业授权接口')}
            </a>
          </div>
          {authorizes.length > 0 && (
            <div className="flexRow worksheetApiLine flexRowHeight bold mTop25">
              <div className="w14">{_l('名称')}</div>
              <div className="mLeft10 w12">AppKey</div>
              <div className="mLeft10 w26">Sign</div>
              <div className="mLeft10 w18">{_l('授权类型')}</div>
              <div className="mLeft10 w22">{_l('创建者')}</div>
              <div className="mLeft10 w8">{_l('操作')}</div>
            </div>
          )}
          {authorizes.map(o => {
            return (
              <div key={o.appKey} className="flexRow worksheetApiLine flexRowHeight pTop8 pBottom8">
                <div className="w14">{o.name}</div>
                <div className="mLeft10 w12">
                  {visibleAppKeys.includes(o.appKey) && <div>{o.appKey}</div>}
                  <div className="textTertiary">{o.remark}</div>
                  {renderIconRow('visibleAppKeys', o.appKey)}
                </div>
                <div className="mLeft10 w26">
                  {visibleSigns.includes(o.sign) && <div>{o.sign}</div>}
                  {renderIconRow('visibleSigns', o.sign)}
                </div>
                <div className="mLeft10 w18">
                  <div>
                    {o.status === 2
                      ? _l('授权已关闭')
                      : o.type === 1
                        ? _l('本应用全部接口')
                        : o.type === 2
                          ? _l('本应用只读接口')
                          : _l('自定义')}
                  </div>
                  {o.status !== 2 && o.viewNull && <div>{_l('空视图参数不返回数据')}</div>}
                </div>
                <div className="mLeft10 w22">
                  <div className="flexRow alignItemsCenter">
                    <Avatar src={_.get(o, 'creater.avatar')} size={20} className="flex-shrink-0" />
                    <div className="mLeft4">{_.get(o, 'creater.fullname')}</div>
                  </div>
                  <div className="mTop4">
                    {getCurrentProject(dataApp.projectId).dateFormat
                      ? formatProjectDate(o.createTime, dataApp.projectId, 'HH:mm:ss')
                      : o.createTime}
                  </div>
                </div>
                <div className="mLeft10 w8 Relative">
                  <Icon
                    icon="more_horiz"
                    className="Font18 Hand Relative"
                    onClick={() => {
                      this.setState({ showMoreOption: true, appKey: o.appKey });
                    }}
                  />
                  {this.moreOption(o)}
                </div>
              </div>
            );
          })}
          <span
            className="addSecretKey Font14 Hand LineHeight28 mTop20 InlineBlock"
            onClick={() => this.setState({ addSecretKey: true })}
          >
            <Icon icon="add" className="Font18 mRight8" />
            {_l('新建授权密钥')}
          </span>
          {addSecretKey && (
            <SecretKey
              appId={this.getId()}
              getAuthorizes={this.getAuthorizes}
              onClose={() => this.setState({ addSecretKey: false })}
            />
          )}
        </div>
      </Fragment>
    );
  };

  moreOption = data => {
    const { showMoreOption, appKey = '' } = this.state;

    if (!showMoreOption || appKey !== data.appKey) {
      return;
    }

    return (
      <MoreOption
        getAuthorizes={() => this.getAuthorizes()}
        showMoreOption={this.state.showMoreOption}
        appId={this.getId()}
        data={data}
        setFn={showMoreOption => {
          this.setState({
            showMoreOption: showMoreOption,
          });
        }}
        onClickAwayExceptions={['.hap-modal-wrap', '.tencent-captcha__transform']}
        onClickAway={() => this.setState({ showMoreOption: false })}
      />
    );
  };

  /**
   * IP 白名单
   */
  renderWhiteList = () => {
    const { dataApp, whiteListDialog } = this.state;

    return (
      <Fragment>
        <div className="worksheetApiContent1">
          <div className="Font22 bold">{_l('IP 白名单')}</div>
          <div className="mTop24">
            {_l('在 IP 白名单内的 IP 来源地址才能发起请求。未设置则所有 IP 来源都可发起请求。')}
          </div>
          {(dataApp.openApiWhiteList || []).map((ip, index) => {
            return (
              <div className={index === 0 ? 'mTop20' : ''} key={index}>
                {ip}
              </div>
            );
          })}
          <div className="mTop20">
            <span
              className="addSecretKey Font14 Hand"
              onClick={() => {
                this.whiteListValue = (dataApp.openApiWhiteList || []).join('\n');
                this.setState({ whiteListDialog: true });
              }}
            >
              {_l('修改')}
            </span>
          </div>
        </div>

        {whiteListDialog && (
          <Modal
            className="addSheetFieldDialog"
            title={_l('IP 白名单')}
            open
            mask={{ closable: true }}
            keyboard
            width={480}
            onOk={() => {
              const whiteList = _.uniq(
                this.whiteListValue
                  .split('\n')
                  .filter(o => o.trim())
                  .map(o => o.trim()),
              );
              let hasError = false;

              whiteList.forEach(ip => {
                if (!/^((2[0-4]\d|25[0-5]|[01]?\d\d?)\.){3}(2[0-4]\d|25[0-5]|[01]?\d\d?)$/.test(ip)) {
                  hasError = true;
                }
              });

              if (hasError) {
                alert(_l('请输入正确的 IP 地址'), 2);
              } else {
                homeApp
                  .editWhiteList({ appId: dataApp.id, projectId: dataApp.projectId, whiteIps: whiteList })
                  .then(res => {
                    if (res.data) {
                      this.setState({
                        dataApp: Object.assign({}, dataApp, { openApiWhiteList: whiteList }),
                        whiteListDialog: false,
                      });
                    } else {
                      alert(_l('修改失败'), 2);
                    }
                  });
              }
            }}
            onCancel={() => this.setState({ whiteListDialog: false })}
          >
            <Input.TextArea
              autoSize
              className="w100"
              style={WHITE_LIST_TEXTAREA_STYLE}
              defaultValue={(dataApp.openApiWhiteList || []).join('\n')}
              placeholder={_l('请填写 IP 地址，一行一个')}
              spellCheck={false}
              onChange={event => {
                this.whiteListValue = event.target.value;
              }}
            />
          </Modal>
        )}
      </Fragment>
    );
  };

  /**
   * 渲染请求内容
   */

  /**
   * 渲染通用的左内容
   */

  /**
   * 渲染通用的右内容
   */

  /**
   * 设置通用的请求参数
   */

  /**
   * scrollView滚动
   */
  scroll = _.throttle(({ scrollTop }) => {
    if (!this.canScroll) {
      return;
    }

    const heightArr = [];
    let totalHeight = 0;
    let isExist = false;

    $('.scrollViewContainer .worksheetApiLi').map((index, el) => {
      heightArr.push({
        id: $(el).attr('id').replace('-content', ''),
        h: $(el).height(),
      });
    });
    heightArr
      .filter(item => item.height > 0)
      .forEach(item => {
        totalHeight += item.h;
        if (!isExist && totalHeight - item.h * 0.3 > scrollTop) {
          isExist = true;
          this.setState({ selectId: item.id });
        }
      });
  }, 300);

  /**
   * 渲染选项集
   */

  render() {
    const { data = [], loading, selectId, dataApp, errorCode, dataPipelineData = [], authorizes } = this.state;
    const { isSharePage } = this.props;
    const appId = this.getId();
    const sidebarList = SIDEBAR_LIST.filter(item => {
      if (isSharePage && ['authorizationInstr', 'mcpServer', 'whiteList'].includes(item.key)) return false;
      if (this.hideMcp && item.key === 'mcpServer') return false;
      if (this.isDeveloperMode && item.key === 'authorizationInstr') return false;
      if (this.hideDataPipeline && item.key === 'dataPipeline') return false;
      return true;
    });

    if (errorCode === 2) {
      return (
        <div className="flexColumn h100">
          <div className="errorBox">
            <span>
              <Icon icon="info" />
            </span>
            {_l('应用已过期，无法使用 API')}
          </div>
        </div>
      );
    }

    if (errorCode === 300016) {
      return <RestrictAccessStatus />;
    }

    if (loading) {
      return <LoadDiv />;
    }

    return (
      <div className="flexColumn h100">
        <Header isSharePage={isSharePage} data={data} dataApp={dataApp} appId={appId} />
        <div className="flex flexRow minHeight0 bgPrimary">
          <Fragment>
            <div className="worksheetApiSide h100">
              <ScrollView>
                {!isSharePage && <div className="worksheetApiGroupTitle">{_l('应用授权')}</div>}
                {sidebarList.map(({ key, title, render, args }, index) => {
                  return render ? (
                    <Fragment key={index}>{this[render](args)}</Fragment>
                  ) : (
                    <div
                      key={index}
                      className={cx('worksheetApiMenuTitle', { active: selectId === key })}
                      onClick={() => this.setSelectId({ selectId: key })}
                    >
                      {title}
                    </div>
                  );
                })}
                <ApiDocLinks />
              </ScrollView>
            </div>
            <div className="flex h100 minWidth0">
              <ScrollView ref={this.contentScrollRef} className="worksheetApiScroll" onScrollEnd={this.scroll}>
                {/* 应用授权 */}
                <Fragment>
                  {/* 授权管理 */}
                  {!isSharePage && !this.isDeveloperMode && (
                    <div className="flexRow worksheetApiLi" id="authorizationInstr-content">
                      {this.renderAuthorizationManagement()}
                    </div>
                  )}
                  {!isSharePage && !this.hideMcp && (
                    <Mcp authorizes={authorizes} appName={dataApp.name} canManageAuthorize={!this.isDeveloperMode} />
                  )}
                  {/* IP白名单 */}
                  {!isSharePage && (
                    <div className="flexRow worksheetApiLi" id="whiteList-content">
                      {this.renderWhiteList()}
                    </div>
                  )}
                  <div id="list-content">{data.map((item, i) => this.renderContent(item, i))}</div>
                  <div id="dataPipeline-content">
                    {dataPipelineData.map((item, i) => this.renderContent(item, i, 'dataPipeline'))}
                  </div>
                </Fragment>
              </ScrollView>
            </div>
          </Fragment>
        </div>
      </div>
    );
  }
}

const MobileUnsupported = ({ shareData = {} }) => {
  const dataApp = {
    iconUrl: shareData.appIcon,
    iconColor: shareData.appIconColor,
    name: shareData.appName,
    projectId: shareData.projectId,
    navColor: shareData.appNavColor,
  };

  return (
    <div className="flexColumn h100">
      <Header isSharePage={true} data={dataApp} dataApp={dataApp} appId={shareData.appId} />
      <div className="worksheetApiMobileUnsupported flex">
        <Icon icon="pc-mac-circle" className="textDisabled" />
        <div className="Font17 textTertiary mTop30">{_l('当前文档暂不支持在移动端查看')}</div>
        <div className="Font17 textTertiary mTop12">{_l('请前往电脑端进行查看')}</div>
      </div>
    </div>
  );
};

const Entry = () => {
  const isSharePage = location.pathname.includes('/public/');
  const pathname = location.pathname.split('/');
  const id = pathname[pathname.length - 1];
  const [loading, setLoading] = useState(true);
  const [share, setShare] = useState({});

  const getEntityShareById = useCallback(
    async data => {
      const result = await appManagementAjax.getEntityShareById({ id, sourceType: 45, ...data });
      const clientId = _.get(result, 'data.clientId');
      window.clientId = clientId;
      clientId && sessionStorage.setItem(id, clientId);
      return result;
    },
    [id],
  );

  useEffect(() => {
    if (!isSharePage) {
      preall({ type: 'function' });
      Promise.resolve().then(() => setLoading(false));
      return;
    }

    const clientId = sessionStorage.getItem(id);
    window.clientId = clientId;

    getEntityShareById({
      clientId,
      langType: getCurrentLangCode(),
    }).then(result => {
      preall({ type: 'function' }, { allowNotLogin: true, requestParams: { projectId: result.data.projectId } });
      setShare(result);
      setLoading(false);
    });
  }, [getEntityShareById, id, isSharePage]);

  const renderContent = () => {
    if ([14, 18, 19].includes(share.resultCode)) {
      return (
        <VerificationPass
          validatorPassPromise={(value, captchaResult) => {
            return new Promise(async (resolve, reject) => {
              if (value) {
                getEntityShareById({
                  password: value,
                  ...captchaResult,
                }).then(data => {
                  if (data.resultCode === 1) {
                    setShare(data);
                    resolve(data);
                  } else {
                    reject(SHARE_STATE[data.resultCode]);
                  }
                });
              } else {
                reject();
              }
            });
          }}
        />
      );
    }

    return <ShareState code={share.resultCode} />;
  };

  if (loading) {
    return (
      <div className="w100 h100 flexColumn alignItemsCenter justifyContentCenter">
        <LoadDiv />
      </div>
    );
  }

  // 登录打开
  if (!isSharePage) {
    return <WorksheetApi isSharePage={isSharePage} />;
  }

  // 分享打开
  if (share.resultCode === 1) {
    if (isMobile) {
      return <MobileUnsupported shareData={share.data} />;
    }

    return <WorksheetApi isSharePage={isSharePage} appId={share.data.appId} shareData={share.data} />;
  }

  // 密码验证
  return (
    <div className="flexColumn h100">
      <Header isAuthorization={true} share={share} />
      {renderContent()}
    </div>
  );
};

const root = createRoot(document.getElementById('app'));

root.render(
  <AntdThemeProvider>
    <Entry />
  </AntdThemeProvider>,
);
