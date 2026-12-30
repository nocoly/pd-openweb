import _ from 'lodash';
import { useProvideWorkspaceEnv } from 'src/utils/platform/runtime/useWorkspaceEnv';
import { getTranslateInfo } from 'src/utils/services/app';

// 用户管理页（/app/:appId/role）不挂应用头部，由页面自己贡献应用维度。
export function RoleAppWorkspaceEnv({ appId, appDetail = {} }) {
  useProvideWorkspaceEnv(
    appId && appDetail.id
      ? { projectId: appDetail.projectId, appId, appName: appDetail.name || undefined, scene: 'admin' }
      : null,
  );

  return null;
}

// 当前选中的角色作为应用项贡献。「全部 / 申请加入 / 外协 / 待审核」等导航项和未保存的新角色
// 不在角色列表里（或无 roleId），不贡献。
export function RoleItemWorkspaceEnv({ appId, roleId, roleList }) {
  const role = roleId ? _.find(roleList, { roleId }) : undefined;

  useProvideWorkspaceEnv(
    role
      ? {
          itemType: 'role',
          itemId: role.roleId,
          itemName: getTranslateInfo(appId, null, role.roleId).name || role.name || undefined,
        }
      : null,
  );

  return null;
}
