import { TinyColor } from '@ctrl/tinycolor';
import { browserIsMobile } from 'src/utils/platform/browser/device';

/**
 * 返回移动端跟随系统、桌面端浅色的默认主题模式。
 */
export const getDefaultThemeMode = () => {
  return browserIsMobile() ? 'system' : 'light';
};

const getThemeCookieDomain = () => {
  const hostname = window.location.hostname;

  if (
    !hostname.includes('.') ||
    hostname.endsWith('.localhost') ||
    /^[\d.]+$/.test(hostname) ||
    hostname.includes(':')
  ) {
    return undefined;
  }

  const parts = hostname.split('.');
  const probeName = `__hap_theme_domain_${Math.random().toString(36).slice(2)}`;

  // 由浏览器拒绝公共后缀，兼容co.uk、com.cn等多级后缀，避免维护一份不完整的域名表。
  for (let index = parts.length - 2; index >= 0; index--) {
    const domain = parts.slice(index).join('.');
    document.cookie = `${probeName}=1; Path=/; Domain=${domain}; SameSite=Lax`;
    const accepted = document.cookie.split(';').some(item => item.trim() === `${probeName}=1`);
    document.cookie = `${probeName}=; Max-Age=0; Path=/; Domain=${domain}; SameSite=Lax`;
    if (accepted) return domain;
  }

  return undefined;
};

/** 读取同一主域共享的主题偏好，无有效Cookie时使用端默认值。 */
export const getThemeModePreference = () => {
  try {
    const mode = document.cookie.match(/(?:^|;\s*)hap_theme_mode=(light|dark|system)(?:;|$)/)?.[1];
    return mode || getDefaultThemeMode();
  } catch {
    return getDefaultThemeMode();
  }
};

/** 长期保存主题偏好，同一主域的子域共享。 */
export const setThemeModePreference = value => {
  try {
    const domain = getThemeCookieDomain();
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `hap_theme_mode=${value}; Expires=Fri, 31 Dec 9999 23:59:59 GMT; Path=/; SameSite=Lax${secure}${
      domain ? `; Domain=${domain}` : ''
    }`;
  } catch {
    // Cookie不可用时，当前页面仍按用户选择切换主题。
  }
};

/**
 * 向页面注入应用主色、悬停色与高亮色 CSS 变量。
 */
export function setAppThemeColor(color) {
  const parsedColor = new TinyColor(color);

  if (!parsedColor.isValid) return false;

  const normalizedColor = parsedColor.toHexString();
  const style = document.getElementById('app-theme-color-style') || document.createElement('style');
  style.id = 'app-theme-color-style';
  style.textContent = `:root { --app-primary-color: ${normalizedColor}; --app-primary-hover-color: ${new TinyColor(
    normalizedColor,
  )
    .darken(5)
    .toString()};  --app-highlight-color: ${new TinyColor(normalizedColor).setAlpha(0.2).toRgbString()}}`;

  if (!style.parentNode) document.head.appendChild(style);
  return true;
}

/**
 * 根据显式设置或系统偏好切换页面及移动端主题标记。
 */
export const setBodyThemeMode = value => {
  const isMobile = browserIsMobile();

  const theme =
    value === 'light' || value === 'dark'
      ? value
      : window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';

  if (theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }

  // 设置 ant mobile 主题
  if (isMobile) {
    document.documentElement.setAttribute('data-prefers-color-scheme', theme);
  }
};
