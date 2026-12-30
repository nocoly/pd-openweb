import React, { Component, Fragment } from 'react';
import { matchPath, Redirect, Route, Switch, withRouter } from 'react-router-dom';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Modal, Popover } from 'ming-ui/antd-components';
import ErrorBoundary from 'ming-ui/components/ErrorBoundary';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import privateGuide from 'src/api/privateGuide';
import globalEvents from 'src/common/entries/globalEvents';
import preall from 'src/common/entries/preall';
import ChatList from 'src/pages/chat/containers/ChatList';
import ChatPanel from 'src/pages/chat/containers/ChatPanel';
import { registerChatEvents } from 'src/pages/chat/runtime/chatEvents';
import { ROUTE_CONFIG_PORTAL } from 'src/pages/Portal/config';
import PortalPageHeaderRoute from 'src/pages/Portal/PageHeader';
import { useWorkflowPushRecordModal } from 'src/pages/workflow/socket/useWorkflowPushRecordModal';
import {
  useImportErrorModal,
  useWorkflowResultModal,
} from 'src/pages/worksheet/components/socket/useWorksheetNoticeModals';
import { addSubPathOfRoute } from 'src/utils/platform/navigation/path';
import { getAppFeaturesVisible } from 'src/utils/platform/navigation/query';
import { isComputeEnabled } from 'src/utils/platform/runtime/config';
import { startCurrentProjectLayer } from 'src/utils/platform/runtime/currentProjectLayer';
import socketInit from '../../socket';
import { createRouteElements } from '../components/LazyRoute';
import { isSandboxRouteBlocked } from '../navigation/sandboxAccess';
import { ROUTE_CONFIG, withoutChatUrl } from '../routes/main';
import weixinCode from './images/weixin.png';
import PageHeaderRouter from './PageHeaderRouter';
import './MainLayout.less';

const SKIP_SOCKET_ROUTES = [ROUTE_CONFIG.oauthConfig, ROUTE_CONFIG.connectAi];

class MainLayout extends Component {
  constructor(props) {
    super(props);

    this.state = {
      isSupport: true,
      supportTime: '',
    };

    window.reactRouterHistory = props.history;
    this.createRouteElements = createRouteElements();
    // ChatList 挂载时需要现有 socket，保持入口先于子组件初始化的顺序。
    if (!window.isPublicApp && !SKIP_SOCKET_ROUTES.some(route => matchPath(props.location.pathname, route))) {
      this.cleanupWorksheetNotices = socketInit({
        openWorkflowPushRecordModal: this.props.openWorkflowPushRecordModal,
        openImportErrorModal: this.props.openImportErrorModal,
        openWorkflowResultModal: this.props.openWorkflowResultModal,
        enableBackgroundJobs: true,
      });
    }
  }

  componentDidMount() {
    // 全局注入事件
    globalEvents();
    this.unregisterChatEvents = registerChatEvents();
    // 工作空间环境的组织基础层：组织是独立维度，工作台、应用列表等没有应用的位置也要有值。
    // 放在这里而不是 RootRouter 模块顶层：账号与组织列表由外层 preall 同步拉取，
    // 渲染时才就绪（本方法下方读 md.global.Account.projects 同理），模块顶层启动会拿到空列表。
    startCurrentProjectLayer();

    if (
      (_.get(md, ['global', 'Account', 'projects']) || []).filter(item => item.licenseType === 1).length === 0 &&
      (window.platformENV.isOverseas || window.platformENV.isLocal)
    ) {
      if (!localStorage.getItem('supportTime')) {
        privateGuide.getSupportInfo().then(result => {
          if (!result.isSupport && result.supportTime) {
            this.setState({ isSupport: result.isSupport, supportTime: result.supportTime });
          }
        });
      }
    } else {
      localStorage.removeItem('supportTime');
    }
  }

  componentWillUnmount() {
    this.unregisterChatEvents?.();
    this.cleanupWorksheetNotices?.();
  }

  /**
   * 验证升级
   */
  checkUpgrade() {
    const { isSupport, supportTime } = this.state;

    if (isSupport || localStorage.getItem('supportTime')) return null;

    return (
      <Modal
        title={<span className="Red Bold">{_l('升级受限提醒')}</span>}
        width={630}
        closable={false}
        open
        mask={{ closable: true }}
        keyboard
        cancelButtonProps={{ style: { display: 'none' } }}
        okText={_l('我已知晓')}
        onOk={() => {
          this.setState({ isSupport: true });
          localStorage.setItem('supportTime', supportTime);
        }}
      >
        <div className="LineHeight25">
          <span className="Gray_9e">
            {_l(
              '由于当前系统绑定的密钥技术支持时间已到期（%0 到期），无法升级到 %1 版本（发布时间早于到期时间的版本可升级），现已自动降为免费版，',
              supportTime,
              md.global.Config.Version,
            )}
          </span>
          {md.global.Account.superAdmin ? (
            <Fragment>
              <span className="Gray_9e">{_l('您可以')}</span>
              <Popover arrow={true} content={<img style={{ width: 300 }} src={weixinCode} />} placement="bottom">
                <span
                  style={{
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    color: '#47B14B',
                    padding: '2px 10px',
                  }}
                >
                  <Icon icon="weixin" className="mRight2" />
                  {_l('提交工单')}
                </span>
              </Popover>
              <span className="Gray_9e">{_l('咨询并延长技术支持或查看')}</span>
              <a href="https://docs-pd.mingdao.com/version" target="_blank" className="mLeft3">
                {_l('其他可升级的版本')}
              </a>
            </Fragment>
          ) : (
            <span className="Gray_9e">{_l('请尽快联系系统管理员')}</span>
          )}
        </div>
      </Modal>
    );
  }

  render() {
    const { pathname } = this.props.location;

    if (isSandboxRouteBlocked(pathname) || (!isComputeEnabled() && matchPath(pathname, ROUTE_CONFIG.compute))) {
      return <Redirect to={addSubPathOfRoute('/dashboard')} />;
    }

    const { rp, ch } = getAppFeaturesVisible();

    if (md.global.Account.isPortal) {
      return (
        <div id="wrapper" className="flexColumn">
          <div className="flexColumn flex" id="containerWrapper">
            <PortalPageHeaderRoute />
            <section id="container">
              <Switch>{this.createRouteElements(ROUTE_CONFIG_PORTAL)}</Switch>
            </section>
          </div>
        </div>
      );
    }

    return (
      <div id="wrapper" className="flexRow">
        <div className="flexColumn flex" id="containerWrapper">
          <PageHeaderRouter />
          <section id="container">
            <Switch>
              {this.createRouteElements(ROUTE_CONFIG)}
              <Route
                path="*"
                render={() => {
                  location.href = md.global.Config.PlatformUrl + '404';
                  return null;
                }}
              />
            </Switch>
          </section>
        </div>
        <section id="chatPanel">{rp && <ChatPanel />}</section>

        {this.checkUpgrade()}

        {ch && (
          <section id="chat">
            <Switch>
              <Route path={withoutChatUrl} component={null} />
              {!window.isPublicApp && rp && <Route path="*" render={props => <ChatList {...props} />} />}
            </Switch>
          </section>
        )}
      </div>
    );
  }
}

const MainLayoutWithOpeners = withOpeners(MainLayout, {
  openImportErrorModal: useImportErrorModal,
  openWorkflowResultModal: useWorkflowResultModal,
  openWorkflowPushRecordModal: useWorkflowPushRecordModal,
});

export default preall(ErrorBoundary.wrap(withRouter(MainLayoutWithOpeners), true));
