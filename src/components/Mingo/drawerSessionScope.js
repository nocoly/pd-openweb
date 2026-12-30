import { getCurrentAppId } from 'src/components/Agent/buildContext';
import { getPathWithoutSubPath } from 'src/utils/platform/navigation/path';
import { getWorkspaceEnv } from 'src/utils/platform/runtime/workspaceEnv';

export function getDrawerSessionScope({ pathname, search } = window.location, env = getWorkspaceEnv()) {
  const routeAppId = getCurrentAppId(pathname);
  if (routeAppId) return routeAppId;

  const path = getPathWithoutSubPath(pathname);
  const config =
    path === '/worksheet/field/edit' || path === '/worksheet/field/edit/'
      ? { scene: 'fieldConfig', itemId: new URLSearchParams(search).get('sourceId') }
      : null;
  const formMatch = /^\/worksheet\/(?:form|formSet)\/edit\/([^/]+)/.exec(path);
  const flowMatch = /^\/workflowedit\/([^/]+)/.exec(path);
  const target =
    config ||
    (formMatch && { scene: 'formSet', itemId: formMatch[1] }) ||
    (flowMatch && { scene: 'workflowEdit', itemId: flowMatch[1] });

  if (!target?.itemId) return 'global';
  // 等配置页确认所属应用，避免误用上一页的环境或提前打开全局会话。
  if (env.scene !== target.scene || env.itemId !== target.itemId) return undefined;
  return env.appId || 'global';
}
