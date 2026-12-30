import { entryRouteUrl } from '../core/entryRouteUrl';

export function ordinarySite(detail) {
  if (detail.routesError) throw new Error(detail.routesError);
  const routes = (detail.entries || []).flatMap(({ domain, routes }) =>
    (routes || [])
      .filter(route => route.type === 'STATIC_STORE')
      .map(({ path }) => ({ domain, path, url: entryRouteUrl(domain, path, detail.url) }))
      .filter(route => route.url),
  );
  const sites = routes.filter(({ path }) => !['/__assets', '/__cauth'].includes(path));
  let address;

  if (/^https?:\/\//i.test(detail.url)) {
    try {
      address = new URL(detail.url);
    } catch {
      // 记录的地址不可用时，从已挂载的静态路由选取主站点。
    }
  }

  const site =
    (address && sites.find(item => item.url === address.origin + address.pathname)) ||
    (address && sites.find(item => item.url === address.origin + '/')) ||
    sites.find(item => item.path === '/') ||
    sites[0];
  return {
    ...site,
    status: detail.status,
    message: detail.message,
    envStatus: detail.envStatus,
    task: detail.task,
    homepageMissing: !site && routes.length > 0 && detail.status === 'running',
    lastDeploy: detail.lastDeploy,
  };
}
