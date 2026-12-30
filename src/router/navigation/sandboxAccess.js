import { matchPath } from 'react-router-dom';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { getPathWithoutSubPath } from 'src/utils/platform/navigation/path';

const SANDBOX_DISABLED_PATHS = [
  '/search',
  '/admin',
  '/feed',
  '/feeddetail',
  '/apps/(task|taskcenter|calendar|kc|kcupload|kcshare)',
  '/print/task/:typeId',
  '/hr',
  '/compute',
  '/integration',
  '/integrationConnect',
  '/integrationApi',
  '/dataMirrorPreview',
  '/plugin',
  '/workflowplugin',
];

/** 判断当前环境是否禁止访问该主站路由，pathname 可包含部署子路径。 */
export function isSandboxRouteBlocked(pathname) {
  if (!isSandboxEnvironment()) return false;

  const routePath = getPathWithoutSubPath(pathname);
  return SANDBOX_DISABLED_PATHS.some(path => matchPath(routePath, { path }));
}
