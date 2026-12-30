import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Flex } from 'ming-ui/antd-components';

const Nav = styled.nav`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  flex: 0 0 ${({ $collapsed }) => ($collapsed ? 64 : 200)}px;
  background-color: var(--color-background-primary);
  border-inline-end: 1px solid var(--color-border-secondary);
  box-shadow: none;
`;

const MenuList = styled(Flex)`
  overflow-y: auto;
  padding: 12px 10px 12px 0;
`;

const ToggleButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
  width: 100%;
  height: 44px;
  padding: 0 16px;
  border: 0;
  border-top: 1px solid var(--color-border-secondary);
  font: inherit;
  color: var(--color-text-secondary);
  background: transparent;
  cursor: pointer;
  &[aria-expanded='false'] {
    justify-content: center;
  }
  &:hover {
    color: var(--color-text-primary);
    background: var(--color-background-hover);
  }
  &:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: -2px;
  }
`;

const MenuLink = styled(NavLink)`
  display: flex;
  align-items: center;
  justify-content: ${({ $collapsed }) => ($collapsed ? 'center' : 'flex-start')};
  gap: 10px;
  flex-shrink: 0;
  height: 44px;
  padding-inline: ${({ $collapsed }) => ($collapsed ? '10px 0' : '18px 14px')};
  border-radius: 0 22px 22px 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-primary);
  &:hover {
    background: var(--color-background-hover);
  }
  > :first-child {
    color: var(--color-text-secondary);
  }
  &:hover > :first-child,
  &[aria-current='page'] > :first-child {
    color: var(--color-primary);
  }
  &[aria-current='page'] {
    background: var(--color-primary-transparent);
    color: var(--color-primary);
  }
`;

const Sidebar = ({ items, label, storageKey, search, state }) => {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === 'collapsed';
    } catch {
      return false;
    }
  });
  const toggleLabel = collapsed ? _l('展开导航') : _l('收起导航');

  function toggleSidebar() {
    setCollapsed(!collapsed);
    safeLocalStorageSetItem(storageKey, collapsed ? '' : 'collapsed');
  }

  return (
    <Nav $collapsed={collapsed} aria-label={label}>
      <MenuList vertical gap={4}>
        {items.map(({ path, icon, label, exact = true }) => (
          <MenuLink
            key={path}
            exact={exact}
            to={{ pathname: path, search, state }}
            $collapsed={collapsed}
            aria-label={label}
            title={collapsed ? label : undefined}
          >
            <Icon icon={icon} className="Font18" aria-hidden="true" />
            {!collapsed && label}
          </MenuLink>
        ))}
      </MenuList>
      <ToggleButton type="button" aria-expanded={!collapsed} aria-label={toggleLabel} onClick={toggleSidebar}>
        <Icon icon={collapsed ? 'menu_right' : 'menu_left'} className="Font18" aria-hidden="true" />
      </ToggleButton>
    </Nav>
  );
};

export default Sidebar;
