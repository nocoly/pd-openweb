import React from 'react';
import { withRouter } from 'react-router-dom';
import { Icon } from 'ming-ui';
import { TabBar } from 'ming-ui/antd-mobile-components';
import 'mobile/MyHome/index.less';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import './index.less';

const ROUTES = {
  appHome: '/mobile/dashboard',
  myHome: '/mobile/myHome',
};

function AppTabBar({ action, history }) {
  const navigateTo = key => history.push(pathCompletion(ROUTES[key], { hasDomain: false }));

  return (
    <TabBar className="appTabBar" activeKey={action}>
      <TabBar.Item
        key="appHome"
        icon={<Icon icon="home" />}
        title={_l('工作台')}
        onClick={() => navigateTo('appHome')}
      />
      <TabBar.Item key="myHome" icon={<Icon icon="person" />} title={_l('我')} onClick={() => navigateTo('myHome')} />
    </TabBar>
  );
}

export default withRouter(AppTabBar);
