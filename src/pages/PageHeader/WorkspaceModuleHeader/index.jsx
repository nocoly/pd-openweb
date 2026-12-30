import React, { Component } from 'react';
import { string } from 'prop-types';
import styled from 'styled-components';
import { Tooltip } from 'ming-ui/antd-components';
import { navigateTo } from 'src/router/navigation/navigateTo';
import { getPathWithoutSubPath } from 'src/utils/platform/navigation/path';
import CommonUserHandle from '../components/CommonUserHandle';
import SwitchProject from '../components/SwitchProject';
import '../NativeHeader/index.less';

const HomeEntry = styled.div`
  display: inline-block;
  width: 28px;
  height: 28px;
  border-radius: 14px;
  border: 1px solid var(--color-border-secondary);
  margin: 0 12px 0 16px;
  color: var(--color-text-tertiary);
  text-align: center;
  line-height: 29px;
  cursor: pointer;
  &:hover {
    border-color: var(--color-border-primary);
    color: var(--color-primary);
  }
`;
const Wrap = styled.div`
  .commonUserHandleWrap {
    float: right;
  }
  .nativeModuleLogo {
    width: auto !important;
    font-weight: 600;
    padding-right: 8px;
    padding-left: 0px !important;
  }
`;
export default class WorkspaceModuleHeader extends Component {
  static propTypes = {
    path: string,
  };
  static defaultProps = {
    path: 'integration',
  };
  render() {
    const { path = '' } = this.props;
    const titles = { '/compute': _l('Compute'), '/plugin': _l('插件') };
    const modulePath = getPathWithoutSubPath(path);
    const title = titles[modulePath] || _l('集成');
    return (
      <Wrap className="nativeHeaderWrap flexRow">
        <div className="flex flexRow alignItemsCenter">
          <div className="nativeModuleLogo">
            <Tooltip title={_l('工作台')}>
              <HomeEntry onClick={() => navigateTo('/dashboard')}>
                <i className="icon-home_page Font18"></i>
              </HomeEntry>
            </Tooltip>
            <div className="nativeTitle">{title}</div>
          </div>
          <SwitchProject readProjectFromQuery={modulePath !== '/compute'} />
        </div>
        <CommonUserHandle type={'integration'} />
      </Wrap>
    );
  }
}
