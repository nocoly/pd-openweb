import { sortBy } from 'lodash';

export function upsertSource(sources, source) {
  if (sources.some(item => item.id === source.id)) {
    return sources.map(item => (item.id === source.id ? source : item));
  }

  // 服务端按 sortOrder 排序，未排序的明道云和其他身份源分别使用 0 和 1。
  return sortBy([...sources, source], item => item.sortOrder ?? (item.provider === 'mingdao' ? 0 : 1));
}

export function initializationState(app) {
  const { task, authInitialized, authInitializationState, versionedAuthState } = app;

  if (
    ['auth.init', 'managed.auth.init', 'prewarm'].includes(task?.kind) &&
    (task.kind !== 'prewarm' || authInitializationState === 'initializing')
  ) {
    if (['queued', 'running'].includes(task.state)) return 'initializing';
    if (['needs_attention', 'reconciling'].includes(task.state)) return 'unconfirmed';
  }

  const binding = app.managed?.authentication;
  const versionedState = versionedAuthState || (binding?.protocol === 'compute-stage-auth-v1' && binding.state);
  if (
    !versionedAuthState &&
    versionedState === 'ready' &&
    !['preview', 'production'].every(stage => binding.bindings?.[stage]?.function && binding.bindings[stage].host)
  )
    return 'unconfirmed';
  if (versionedState === 'ready' || (authInitialized === true && authInitializationState === 'ready')) return 'ready';
  if (versionedState === 'initializing') return 'unconfirmed';
  if (authInitializationState === 'initializing') {
    const legacyUninitialized =
      authInitialized === false &&
      !task &&
      app.selfAuthVersion === 1 &&
      app.ownEnv &&
      app.envId &&
      !app.managed &&
      !app.nativeLogin &&
      !app.directLogin &&
      (!app.loginPage || app.loginPage.mode === 'self-auth-static-v1') &&
      'env' in app &&
      !app.authInitializationRevision;
    return legacyUninitialized ? 'not_initialized' : 'unconfirmed';
  }

  if (authInitialized === false && authInitializationState === 'not_initialized')
    return app.managed || app.versioned ? 'ready' : 'not_initialized';
  return 'unknown';
}

export function accessMode(app, policy) {
  if (['public', 'required'].includes(policy?.accessMode)) return policy.accessMode;
  if (app.managed || app.versioned) {
    if (['required', 'public'].includes(app.versionedAccessMode)) return app.versionedAccessMode;
    const stages = Object.values(app.managed?.stages || {}).filter(stage => stage?.revision !== 0);
    if (stages.length && stages.every(stage => stage?.releaseId && stage.accessMode === 'public')) return 'public';
    if (stages.length && stages.every(stage => stage?.releaseId && stage.accessMode === 'mingdao')) return 'required';
    return undefined;
  }

  if (policy?.providers.some(source => source.enabled === true)) return 'required';
  if (policy?.providers.every(source => source.enabled === false)) return 'public';
  return undefined;
}

function httpUrl(value) {
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url;
  } catch {
    // 未发布的网站可能还没有访问地址。
  }

  return undefined;
}

const CALLBACK_PATH = '/__cauth/callback.html';

function siteBase(url) {
  // 图标预览优先使用正式环境的回调地址，缺省时才使用站点地址。
  const path = url.pathname.replace(/\/+$/, '');
  return url.origin + (path.endsWith(CALLBACK_PATH) ? path.slice(0, -CALLBACK_PATH.length) : path);
}

export function callbackAddresses(appUrl, urls) {
  const callbacks = ['production', 'preview'].flatMap(stage => {
    const url = urls?.[stage];
    return httpUrl(url) ? [{ stage, url }] : [];
  });
  if (callbacks.length) return callbacks;
  const url = httpUrl(appUrl);
  if (url && !url.search && !url.hash) return [{ stage: '', url: siteBase(url) + CALLBACK_PATH }];
  return [];
}

export function sourceIcon(icon, siteUrl) {
  if (!icon?.startsWith('/__assets/')) return icon;
  const base = httpUrl(siteUrl);
  return base && siteBase(base) + icon;
}
