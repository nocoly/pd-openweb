import React, { Component, Fragment } from 'react';
import { Button } from 'ming-ui/antd-components';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import { useUpgradeVersionDialog } from 'src/components/upgradeVersion';
import AdminCommon from 'src/pages/Admin/common/common';
import Config from '../../config';
import Announce from './components/Announce';
import Stat from './components/stat';
import './index.less';

const indexConfig = [
  {
    label: _l('群发通告'),
    clickValue: _l('发通告'),
    key: 'announce',
    click: 'toggleComp',
    desc: _l('可以在组织内群发通告，支持附件、私信、Email'),
  },
  {
    label: _l('使用统计'),
    clickValue: _l('查看'),
    key: 'stat',
    click: 'toggleComp',
    desc: _l('用户排行、动态更新、文档、图片等统计信息'),
  },
];

class Orgothers extends Component {
  constructor(props) {
    super(props);
    Config.setPageTitle(_l('组织 - 其他'));
    this.state = {
      level: 'index',
    };
  }

  toggleComp = level => {
    const { openUpgradeVersionDialog: upgradeVersionDialog } = this.props;

    if (Config.project.licenseType === 0) {
      AdminCommon.freeUpdateDialog(upgradeVersionDialog);
      return;
    }

    this.setState({ level });
  };

  render() {
    const { level } = this.state;

    return (
      <div className="orgManagementWrap adminToolsBox">
        {level === 'announce' ? (
          <Announce onClose={() => this.setState({ level: 'index' })} />
        ) : level === 'stat' ? (
          <Stat onClose={() => this.setState({ level: 'index' })} />
        ) : (
          <Fragment>
            <div className="orgManagementHeader">{_l('其他')}</div>
            <div className="orgManagementContent pTop0">
              {indexConfig.map(item => {
                return (
                  <div key={item.key} className="toolItem">
                    <div className="toolItemLabel">{item.label}</div>
                    <div className="toolItemRight mLeft5">
                      <div>
                        <Button
                          className="adminLinkBtn"
                          color="primary"
                          variant="link"
                          onClick={() => this[item.click](item.key, true)}
                        >
                          {item.clickValue}
                        </Button>
                      </div>
                      <div className="toolItemDescribe">{item.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Fragment>
        )}
      </div>
    );
  }
}
export default withOpeners(Orgothers, { openUpgradeVersionDialog: useUpgradeVersionDialog });
