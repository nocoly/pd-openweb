import React from 'react';
import { Drawer } from 'ming-ui/antd-components';
import ConfigLayout from './ConfigLayout';

const DRAWER_STYLES = {
  header: { padding: '13px 24px', borderBottom: '1px solid var(--color-border-secondary)' },
  body: { padding: 0, overflow: 'hidden' },
};

// 抽屉仅提供外层容器，导航与配置内容由共用布局承载。
export default function DrawerLayout({ onClose, afterOpenChange, ...props }) {
  return (
    <Drawer
      open
      title={_l('OAuth 应用')}
      size={750}
      styles={DRAWER_STYLES}
      onClose={onClose}
      afterOpenChange={afterOpenChange}
    >
      <ConfigLayout {...props} />
    </Drawer>
  );
}
