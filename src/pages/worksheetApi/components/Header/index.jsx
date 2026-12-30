import React, { Fragment, memo } from 'react';
import DocumentTitle from 'react-document-title';
import { generate } from '@ant-design/colors';
import styled from 'styled-components';
import { SvgIcon } from 'ming-ui';
import CreateByMingDaoYun from 'src/components/CreateByMingDaoYun';
import PublicAppLangDropdown from 'src/components/PublicAppLangDropdown';
import { navigateTo } from 'src/router/navigation/navigateTo';
import { browserIsMobile } from 'src/utils/platform/browser/device';

const HeaderWrap = styled.header`
  position: relative;
  display: flex;
  justify-content: ${props => (props.$isAuthorization ? 'flex-start' : 'space-between')};
  padding: 0 30px;
  font-size: 17px;
  height: 50px;
  background: var(--color-background-primary);
  align-items: center;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
  z-index: 1;
  line-height: 50px;

  .appIconWrapIcon {
    display: inline-block;
    border-radius: 4px;
    color: #fff;
    margin-right: 10px;
    width: 30px;
    height: 30px;
    line-height: 30px;
    text-align: center;
  }

  .appName {
    display: block;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .appInfo {
    display: flex;
    min-width: 0;
    align-items: center;
    white-space: nowrap;

    flex: 1;

    > :not(.appName) {
      flex-shrink: 0;
    }
  }

  .flexNone {
    flex: none;
  }
`;

const isMobile = browserIsMobile();

const getIconColor = ({ iconColor, navColor }) => {
  const color = iconColor || 'var(--color-primary)';
  const lightColor = iconColor ? generate(iconColor)[0] : 'var(--color-primary-transparent)';
  const light = [lightColor, '#ffffff', '#f5f6f7'].includes(navColor);
  const black = '#1b2025' === navColor;
  const backgroundColor = light ? lightColor : navColor || color;
  const fillColor = black || light ? color : '#fff';
  return { backgroundColor, fillColor };
};

const CommonHeader = props => {
  const { data, dataApp, appId, isSharePage } = props;
  const { backgroundColor, fillColor } = getIconColor(dataApp);

  return (
    <HeaderWrap className="flexRow">
      <div className="appInfo">
        {data && (
          <Fragment>
            <span
              className="appIconWrapIcon"
              style={{ backgroundColor }}
              onClick={() => {
                navigateTo(`/app/${appId}`);
              }}
            >
              <SvgIcon url={dataApp.iconUrl} fill={fillColor} size={24} addClassName="mTop3" />
            </span>
            <span
              className="appName Hand bold mRight5"
              title={dataApp.name}
              onClick={() => {
                navigateTo(`/app/${appId}`);
              }}
            >
              {dataApp.name}
            </span>
            <span>{_l('API说明')}</span>
          </Fragment>
        )}
      </div>
      {isMobile && isSharePage ? (
        <CreateByMingDaoYun className="flexNone" />
      ) : (
        isSharePage && <PublicAppLangDropdown appId={appId} projectId={dataApp.projectId} />
      )}
    </HeaderWrap>
  );
};

const AuthorizationHeader = props => {
  const { share } = props;
  const { appIconColor, appNavColor } = share.data;
  const { backgroundColor, fillColor } = getIconColor({ iconColor: appIconColor, navColor: appNavColor });
  return (
    <HeaderWrap $isAuthorization={true}>
      {share.data && (
        <React.Fragment>
          <span className="appIconWrapIcon" style={{ backgroundColor }}>
            <SvgIcon url={share.data.appIcon} fill={fillColor} size={24} addClassName="mTop3" />
          </span>
          <span className="appName Hand bold mRight5">{share.data.appName}</span>
          {share.data.appName && <DocumentTitle title={`${share.data.appName}-${_l('API说明')}`} />}
        </React.Fragment>
      )}
      {_l('API说明')}
    </HeaderWrap>
  );
};

const Header = props => {
  const { isAuthorization = false, ...rest } = props;
  const Component = isAuthorization ? AuthorizationHeader : CommonHeader;

  return <Component {...rest} />;
};

export default memo(Header);
