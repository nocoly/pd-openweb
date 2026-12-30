import localForage from 'localforage';
import loginApi from 'src/api/login';
import RegExpValidator from 'src/utils/domain/validation/expression';
import { removePssId } from 'src/utils/platform/auth/pssId';

let logoutPending = false;

function getSsoLogoutUrl(isMobile) {
  const { Account, SysSettings } = md.global;
  if (Account?.isSSO !== true || Account.isPortal) return '';

  const value = isMobile ? SysSettings?.ssoAppLogoutUrl : SysSettings?.ssoWebLogoutUrl;
  const url = typeof value === 'string' ? value.trim() : '';
  return /^https?:\/\/[^/\\?#\s]/i.test(url) && RegExpValidator.isUrlRequest(url) ? url : '';
}

/** 主动退出内部账号。先暂存 SSO 地址，再登出并清理本地会话。 */
export async function logoutAccount({ isMobile = false, beforeLogout, onDefaultRedirect }) {
  if (logoutPending) return;

  const ssoLogoutUrl = getSsoLogoutUrl(isMobile);
  let cacheTimer;
  logoutPending = true;

  try {
    window.currentLeave = true;
    beforeLogout?.();
    const data = await loginApi.loginOut();
    if (!data) return;

    const cacheCleared = localForage.clear().then(
      () => true,
      () => false,
    );
    removePssId();
    window.localStorage.removeItem('LoginCheckList'); // 清除记住的账号和密码

    // 仅自定义跳转等待缓存清理，失败或超时沿用原登录落点。
    if (ssoLogoutUrl) {
      const timeout = new Promise(resolve => {
        cacheTimer = setTimeout(() => resolve(false), 3000);
      });

      if (await Promise.race([cacheCleared, timeout])) {
        window.location.href = ssoLogoutUrl;
        return;
      }
    }

    onDefaultRedirect(data);
  } finally {
    clearTimeout(cacheTimer);
    logoutPending = false;
  }
}
