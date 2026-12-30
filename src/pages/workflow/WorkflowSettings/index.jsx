import React, { Component, Fragment } from 'react';
import { connect } from 'react-redux';
import DocumentTitle from 'react-document-title';
import _ from 'lodash';
import { Tooltip } from 'ming-ui/antd-components';
import LoadDiv from 'ming-ui/components/LoadDiv';
import processVersion from '../api/processVersion';
import { PreviewAttachmentsProvider } from 'src/components/previewAttachments/previewAttachments';
import { getPathWithoutSubPath, pathCompletion } from 'src/utils/platform/navigation/path';
import { provideWorkspaceEnv } from 'src/utils/platform/runtime/workspaceEnv';
import { getTranslateInfo } from 'src/utils/services/app';
import { clearSource, getFlowInfo, getProcessById } from '../redux/actions';
import EditFlow from './EditFlow';
import { RELATION_TYPE } from './enum';
import Header from './Header';
import History from './History';
import ProcessConfig from './ProcessConfig';
import WorkflowInfo from './WorkflowInfo';

class WorkflowSettings extends Component {
  active = false;

  constructor(props) {
    super(props);
    this.state = {
      tabIndex: 1,
      noAuth: false,
      infoVisible: false,
    };
  }

  componentDidMount() {
    this.active = true;
    this.checkIsAppAdmin();
    // 挂载时 redux 里可能已有流程信息（此时不会再触发 didUpdate），先同步一次
    this.syncWorkspaceEnv();
    $('html').addClass('AppAdminWorkflowEdit');

    if (this.props.match.params.type) {
      this.setState({ tabIndex: parseInt(this.props.match.params.type) });
    }
  }

  componentDidUpdate(prevProps) {
    // 只在真正进入环境的字段变化时同步，避免每次 props 更新都走一遍：
    // 所属应用、流程 id，以及流程名（页内改名后环境里的应用项名要跟着更新）
    const { flowInfo } = this.props;
    const prevFlowInfo = prevProps.flowInfo;
    const unchanged =
      this.getRelatedAppId(flowInfo) === this.getRelatedAppId(prevFlowInfo) &&
      _.get(flowInfo, 'id') === _.get(prevFlowInfo, 'id') &&
      _.get(flowInfo, 'companyId') === _.get(prevFlowInfo, 'companyId') &&
      _.get(flowInfo, 'name') === _.get(prevFlowInfo, 'name');

    if (unchanged) return;

    this.syncWorkspaceEnv();
  }

  componentWillUnmount() {
    this.active = false;
    this.releaseWorkspaceEnv();
    this.props.dispatch(clearSource());
    $('html').removeClass('AppAdminWorkflowEdit');
  }

  // 仅当流程归属于应用时才有 appId；归属网络、API 包等其他类型的流程不属于任何应用
  getRelatedAppId(flowInfo) {
    return _.get(flowInfo, 'relationType') === RELATION_TYPE.APP ? _.get(flowInfo, 'relationId') || '' : '';
  }

  // 工作流编辑页 URL 上只有 flowId，所属应用要从流程信息反查。
  // flowInfo 不含应用名，只能取多语言包里的译名（由 workflow redux 的 getAppLangDetail 加载）；
  // 非多语言应用取不到，留空不传，该字段可选。流程名同理，取不到译名时回落到 flowInfo 上的原名。
  syncWorkspaceEnv() {
    const { flowInfo } = this.props;
    const appId = this.getRelatedAppId(flowInfo);
    const flowId = _.get(flowInfo, 'id');

    if (!appId && (!flowId || !getPathWithoutSubPath(this.props.match.path).startsWith('/workflowedit/'))) {
      this.releaseWorkspaceEnv();
      return;
    }

    // 独立编辑页上的组织级流程也要明确归属，以便 Mingo 在加载后恢复全局会话。
    const fragment = {
      projectId: _.get(flowInfo, 'companyId'),
      appId,
      appName: appId ? getTranslateInfo(appId, null, appId).name || undefined : '',
      ...(flowId
        ? {
            itemType: 'workflow',
            itemId: flowId,
            itemName: (appId && getTranslateInfo(appId, null, flowId).name) || _.get(flowInfo, 'name') || undefined,
          }
        : {}),
      scene: 'workflowEdit',
    };

    if (this.workspaceEnv) this.workspaceEnv.update(fragment);
    else this.workspaceEnv = provideWorkspaceEnv(fragment);
  }

  releaseWorkspaceEnv() {
    if (!this.workspaceEnv) return;

    this.workspaceEnv.release();
    this.workspaceEnv = null;
  }

  /**
   * 检测是否是应用管理员
   */
  checkIsAppAdmin() {
    const { dispatch, match } = this.props;
    const { flowId } = match.params;
    const isCurrent = () => this.active;

    processVersion.getProcessRole({ relationId: flowId }).then(result => {
      if (!isCurrent()) return;

      if (result) {
        dispatch(getFlowInfo(flowId, isCurrent));
        dispatch(getProcessById(flowId, undefined, isCurrent));
      } else {
        this.setState({ noAuth: true });
      }
    });
  }

  /**
   * 后退
   */
  back = () => {
    if (history.length === 1) {
      location.href = pathCompletion('/dashboard');
    } else {
      history.back();
    }
  };

  render() {
    const { tabIndex, noAuth, infoVisible } = this.state;
    const { flowInfo, onBack, match } = this.props;
    const isPlugin = location.pathname.indexOf('/workflowplugin') > -1;

    const INDEX2COMPONENT = {
      1: (
        <EditFlow
          urlParams={match.params}
          isPlugin={isPlugin}
          infoVisible={infoVisible}
          changeFlowInfo={visible => this.setState({ infoVisible: visible })}
        />
      ),
      2: <History isPlugin={isPlugin} />,
      3: <ProcessConfig />,
    };

    if (_.isEmpty(flowInfo) && !noAuth) {
      return <LoadDiv className="mTop15" />;
    }

    // 无权限编辑
    if (noAuth) {
      return (
        <Fragment>
          <div className="workflowSettings flexColumn h100">
            <div className="workflowSettingsHeader flexRow">
              <Tooltip title={_l('返回')} placement="bottomRight">
                <div className="workflowReturn" onClick={this.back}>
                  <i className="icon-backspace" />
                </div>
              </Tooltip>
            </div>
            <div className="flowEmptyWrap flex">
              <div className="flowEmptyPic flowEmptyPic-lock" />
              <div className="textSecondary Font14 mTop20">{_l('您无权访问或已删除')}</div>
            </div>
          </div>
          <DocumentTitle title={_l('您无权访问或已删除')} />
        </Fragment>
      );
    }

    // 流程不存在或已删除
    if (!flowInfo.id) {
      return (
        <div className="workflowSettings flexColumn h100">
          <div className="workflowSettingsHeader flexRow">
            <Tooltip title={_l('返回')} placement="bottomRight">
              <div className="workflowReturn" onClick={this.back}>
                <i className="icon-backspace" />
              </div>
            </Tooltip>
          </div>
          <div className="flowEmptyWrap flex">
            <div className="flowEmptyPic flowEmptyPic-del" />
            <div className="textSecondary Font14 mTop20">{_l('工作流已删除')}</div>
          </div>
        </div>
      );
    }

    return (
      <div className="workflowSettings flexColumn h100">
        <DocumentTitle title={`${flowInfo.name} - ${isPlugin ? _l('工作流插件') : _l('工作流')}`} />
        <Header
          tabIndex={tabIndex}
          switchTabs={tabIndex => this.setState({ tabIndex, infoVisible: false })}
          onBack={onBack}
          isPlugin={isPlugin}
          isAIActions={flowInfo.moduleType === 1}
          openFlowInfo={() => this.setState({ infoVisible: true })}
        />
        {INDEX2COMPONENT[tabIndex]}
        {!flowInfo.parentId && (
          <WorkflowInfo
            visible={infoVisible}
            isPlugin={isPlugin}
            onClose={() => this.setState({ infoVisible: false })}
          />
        )}
      </div>
    );
  }
}

const ConnectedWorkflowSettings = connect(state => state.workflow)(WorkflowSettings);

export default function WorkflowSettingsWithPreviewAttachments(props) {
  return (
    <PreviewAttachmentsProvider>
      <ConnectedWorkflowSettings key={props.match.params.flowId} {...props} />
    </PreviewAttachmentsProvider>
  );
}
