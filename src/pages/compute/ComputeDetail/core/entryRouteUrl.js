export function entryRouteUrl(domain, routePath, appUrl) {
  const entry = typeof domain === 'string' && domain.replace(/\/+$/, '');
  if (!entry || typeof routePath !== 'string') return undefined;
  const scheme = /^http:\/\//i.test(appUrl) ? 'http://' : 'https://';
  return scheme + entry + '/' + routePath.replace(/^\/+/, '');
}
