import React, { useState } from 'react';
import cx from 'classnames';
import { Icon } from 'ming-ui';
import { Button, Flex, theme } from 'ming-ui/antd-components';
import { getScopeGroups } from './constants';
import { ConsentCard, ConsentWrap, LogoWrap } from './style';

// 依次为图标、Antd 前景与浅底 token，色系接近设计稿并随主题更新。
const GROUP_ICONS = {
  identity: ['user_group', 'purple5', 'purple1'],
  app: ['widgets', 'blue5', 'blue1'],
  worksheet: ['worksheet', 'purple6', 'purple1'],
  view: ['view_eye', 'cyan7', 'cyan1'],
  chart: ['worksheet_column_chart', 'gold7', 'gold1'],
  custom_page: ['dashboard', 'purple5', 'purple1'],
  workflow: ['workflow', 'blue6', 'blue1'],
  role: ['role', 'green7', 'green1'],
  custom_action: ['custom_actions', 'orange7', 'orange1'],
  ai: ['AI_Agent', 'purple5', 'purple1'],
  other: ['lock', 'colorTextSecondary', 'colorFillSecondary'],
};

export default function Consent({ appName, appLogo, scopes, userName, authorizeLoading, onAuthorize, onCancel }) {
  const { token } = theme.useToken();
  const { groups, total } = getScopeGroups(scopes);
  const [expandedGroups, setExpandedGroups] = useState([]);
  const allExpanded = groups.length > 0 && groups.every(group => expandedGroups.includes(group.id));

  return (
    <ConsentWrap vertical align="center" justify="center">
      <ConsentCard vertical>
        <header className="consentHeader">
          {appLogo && (
            <LogoWrap>
              <img src={appLogo} alt="" />
            </LogoWrap>
          )}
          <h1>{appName ? _l('%0 请求授权', appName) : _l('应用请求授权')}</h1>
          <p>
            {_l('授权后该应用将获得')} <strong>{userName}</strong> {_l('的以下权限，您可以随时撤销')}
          </p>
        </header>
        <Flex vertical className="permissionSection">
          <Flex align="center" justify="space-between" gap={8} wrap className="permissionToolbar">
            <span>{_l('申请 %0 项权限，涉及 %1 类能力', total, groups.length)}</span>
            {groups.length > 0 && (
              <button
                type="button"
                className="expandAll"
                onClick={() => setExpandedGroups(allExpanded ? [] : groups.map(group => group.id))}
              >
                {allExpanded ? _l('收起全部明细') : _l('展开全部明细')}
              </button>
            )}
          </Flex>
          <div className="permissionList" tabIndex={0} role="region" aria-label={_l('本次申请的权限')}>
            {groups.map(group => {
              const expanded = expandedGroups.includes(group.id);
              const [icon, color, background] = GROUP_ICONS[group.id];
              return (
                <section className="permissionGroup" key={group.id}>
                  <button
                    type="button"
                    className={cx('scopeToggle', { expanded })}
                    aria-expanded={expanded}
                    aria-controls={`scope-details-${group.id}`}
                    onClick={() =>
                      setExpandedGroups(prev =>
                        prev.includes(group.id) ? prev.filter(id => id !== group.id) : [...prev, group.id],
                      )
                    }
                  >
                    <Flex component="span" align="flex-start" gap="var(--scope-gap)">
                      <Flex
                        component="span"
                        align="center"
                        justify="center"
                        className="scopeIcon"
                        style={{
                          color: token[color],
                          background: token[background],
                        }}
                      >
                        <Icon icon={icon} aria-hidden="true" />
                      </Flex>
                      <span className="scopeText">
                        <span className="scopeName">{group.name}</span>
                        <span className="scopeSummary">{group.summary}</span>
                      </span>
                      <span className="scopeCount">{_l('%0 项', group.items.length)}</span>
                      <Icon icon="arrow-down-border" className="scopeArrow" aria-hidden="true" />
                    </Flex>
                  </button>
                  <Flex
                    component="ul"
                    vertical
                    gap={8}
                    id={`scope-details-${group.id}`}
                    className="scopeDetails"
                    hidden={!expanded}
                  >
                    {group.items.map(item => (
                      <li key={item.code}>
                        <Flex align="flex-start" gap={7}>
                          <Icon icon="done" aria-hidden="true" />
                          <span>{item.label}</span>
                        </Flex>
                      </li>
                    ))}
                  </Flex>
                </section>
              );
            })}
          </div>
        </Flex>
        <footer className="consentFooter">
          <Flex vertical gap={12} className="consentActions">
            <Button type="primary" onClick={onAuthorize} loading={authorizeLoading}>
              {authorizeLoading ? _l('授权中...') : _l('同意授权')}
            </Button>
            <Button onClick={onCancel} disabled={authorizeLoading}>
              {_l('取消')}
            </Button>
          </Flex>
        </footer>
      </ConsentCard>
    </ConsentWrap>
  );
}
