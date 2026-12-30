import React, { Component } from 'react';
import { List } from 'antd-mobile';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { navigateToLogin } from 'src/router/navigation/navigateTo';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { logoutAccount } from 'src/utils/services/auth/logout';
import { getCurrentProject } from 'src/utils/services/project';
import TabBar from '../components/TabBar';
import MobileMyStatus from '../MobileMyStatus';

class MyHome extends Component {
  logout = () =>
    logoutAccount({
      isMobile: true,
      onDefaultRedirect: () => navigateToLogin({ needReturnUrl: false }),
    });

  render() {
    const isSandbox = isSandboxEnvironment();
    const projectObj = getCurrentProject(
      localStorage.getItem('currentProjectId') || (md.global.Account.projects[0] || {}).projectId,
    );
    const currentProject = !_.isEmpty(projectObj) ? projectObj : { projectId: 'external', companyName: _l('外部协作') };

    return (
      <div className="MyHome flexColumn h100">
        <div className="flex flexColumn bgPrimary">
          <div className="header">
            <div className="flexColumn flex pRight20 overflowHidden">
              <span className="name overflow_ellipsis mBottom5 Bold">{md.global.Account.fullname}</span>
              <span className="profession overflow_ellipsis">{md.global.Account.profession}</span>
            </div>
            <div>
              <img className="avatarMiddle" src={md.global.Account.avatar} />
            </div>
          </div>
          {!isSandbox && <MobileMyStatus />}
          <List className="body flex mTop20">
            {!isSandbox && (
              <List.Item
                arrowIcon={<Icon icon="arrow-right-border" className="Font18 textTertiary" />}
                prefix={
                  <div className="businessWrapper valignWrapper flexRow">
                    <Icon icon="business" className="Font16" />
                  </div>
                }
                extra={
                  <div className="Font15 textTertiary ellipsis" style={{ maxWidth: 180 }}>
                    {currentProject.companyName}
                  </div>
                }
                onClick={() => {
                  this.props.history.push(pathCompletion(`/mobile/enterprise`, { hasDomain: false }));
                }}
              >
                {_l('切换组织')}
              </List.Item>
            )}
            <List.Item
              arrowIcon={<Icon icon="arrow-right-border" className="Font18 textTertiary" />}
              prefix={
                <div className="preferenceWrapper valignWrapper flexRow">
                  <Icon icon="person" className="Font16" />
                </div>
              }
              onClick={() => {
                this.props.history.push(pathCompletion('/mobile/preferences', { hasDomain: false }));
              }}
            >
              {_l('个人偏好设置')}
            </List.Item>
            {!isSandbox && (
              <List.Item
                arrowIcon={<Icon icon="arrow-right-border" className="Font18 textTertiary" />}
                prefix={<Icon icon="help_center" className="Font30" />}
                onClick={() => {
                  window.location.href = pathCompletion('/public/mingo/help');
                }}
              >
                {_l('智能帮助')}
              </List.Item>
            )}
          </List>
          <a className="logOutBtn" onClick={this.logout} rel="external">
            {_l('退出登录')}
          </a>
        </div>
        <TabBar action="myHome" />
      </div>
    );
  }
}

export default MyHome;
