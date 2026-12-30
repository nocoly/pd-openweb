import React, { useRef, useState } from 'react';
import cx from 'classnames';
import { Icon } from 'ming-ui';
import { Button, Flex, Tooltip } from 'ming-ui/antd-components';
import AdminTitle from 'src/pages/Admin/common/AdminTitle';
import { navigateTo } from 'src/router/navigation/navigateTo';
import IntegrationGate from './IntegrationGate';
import LegacyOAuthRedirect from './LegacyOAuthRedirect';
import OrganizationApps from './organization';
import PlatformApps from './platform';
import SelfBuiltApps from './selfBuilt';

export default function OAuthApp(props) {
  const { projectId, type } = props.match.params;

  if (type === 'public') {
    return <LegacyOAuthRedirect {...props} />;
  }

  return <OAuthAppPage key={projectId} projectId={projectId} type={type} />;
}

function OAuthAppPage({ projectId, type }) {
  const tabs = [
    { key: 'organization', label: _l('组织') },
    { key: 'platform', label: _l('平台') },
  ];
  const currentTab = type === 'platform' ? 'platform' : 'organization';
  const supportsSelfBuilt = !window.platformENV.isHap;
  const showSelfBuilt = supportsSelfBuilt && type === 'self_built';
  // 等首次集成设置查询结束再展示切换入口，避免刷新按钮出现时入口移位。
  const [isEnabled, setIsEnabled] = useState();
  const [saving, setSaving] = useState(false);
  const selfBuiltRef = useRef(null);
  const integrationRef = useRef(null);
  const refreshRef = useRef(null);

  return (
    <div className="orgManagementWrap">
      <AdminTitle prefix={_l('集成 - OAuth 应用')} />
      <div className="orgManagementHeader">
        <div className="tabBox">
          {tabs.map(item => (
            <span
              key={item.key}
              className={cx('tabItem Hand', { active: currentTab === item.key })}
              onClick={() => navigateTo(`/admin/oauth/${projectId}/${item.key}`)}
            >
              {item.label}
            </span>
          ))}
        </div>
        <div className="flex"></div>
        <Flex align="center" gap={16}>
          {supportsSelfBuilt && currentTab === 'organization' && isEnabled !== undefined && (
            <Button
              type="link"
              style={{ paddingInline: 0 }}
              icon={<Icon icon={showSelfBuilt ? 'navigate_before' : 'navigate_next'} />}
              iconPlacement={showSelfBuilt ? 'start' : 'end'}
              onClick={() => navigateTo(`/admin/oauth/${projectId}/${showSelfBuilt ? 'organization' : 'self_built'}`)}
            >
              {showSelfBuilt ? _l('返回 OAuth 应用') : _l('旧版自建应用')}
            </Button>
          )}
          {isEnabled && (
            <>
              <Tooltip title={_l('刷新')}>
                <Button
                  type="text"
                  aria-label={_l('刷新')}
                  icon={<Icon icon="task-later" className="textTertiary hoverText Font17" />}
                  onClick={() =>
                    showSelfBuilt ? selfBuiltRef.current?.getProjectApplicationList() : refreshRef.current?.()
                  }
                />
              </Tooltip>
              <Button type="primary" loading={saving} onClick={() => integrationRef.current?.handleClose()}>
                {_l('关闭集成')}
              </Button>
            </>
          )}
        </Flex>
      </div>
      <IntegrationGate
        projectId={projectId}
        ref={integrationRef}
        updateIsEnabled={setIsEnabled}
        onSavingChange={setSaving}
      >
        {showSelfBuilt ? (
          <SelfBuiltApps projectId={projectId} ref={selfBuiltRef} />
        ) : currentTab === 'organization' ? (
          <OrganizationApps projectId={projectId} refreshRef={refreshRef} />
        ) : (
          <PlatformApps projectId={projectId} refreshRef={refreshRef} />
        )}
      </IntegrationGate>
    </div>
  );
}
