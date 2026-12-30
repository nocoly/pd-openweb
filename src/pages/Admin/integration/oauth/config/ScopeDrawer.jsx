import React from 'react';
import { SCOPE_LIST } from 'src/pages/Admin/components/ApiScopeList/enum';
import DrawerLayout from './components/DrawerLayout';
import ApiPermissions from './tabs/ApiPermissions';

// 个人已授权应用只展示调用方已有的权限，不读取组织管理配置或密钥。
export default function ScopeDrawer({ scopeCodes = [], onClose }) {
  return (
    <DrawerLayout
      tabs={[{ label: _l('接口权限'), key: 'auth' }]}
      activeTab="auth"
      onTabChange={() => {}}
      onClose={onClose}
    >
      <ApiPermissions app={{ scopes: SCOPE_LIST, scopeCodes }} readOnly />
    </DrawerLayout>
  );
}
