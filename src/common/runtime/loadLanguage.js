import moment from 'moment';
import langConfig from 'src/utils/platform/i18n/langConfig';
import { getPathWithoutSubPath } from 'src/utils/platform/navigation/path';

const skipPages = [
  '/auth/workwx',
  '/auth/chatTools',
  '/auth/welink',
  '/auth/feishu',
  '/auth/microsoft',
  '/sso/dingding',
  '/sso/sso',
  '/sso/workweixin',
];

export function loadLanguage(lang) {
  if (skipPages.includes(getPathWithoutSubPath(location.pathname))) return;

  const key = lang || getCurrentLang();
  const currentLang = langConfig.find(item => item.key === key);
  if (!currentLang) return;

  const path = /mingdao\.com|share\.mingdao\.net|theportal\.cn/.test(location.href)
    ? currentLang.path.replace('/staticfiles/lang', 'https://alifile.mingdaocloud.com/lang/HAP')
    : currentLang.path;
  const now = moment();
  const version = now.format('YYYY_MM_DD_') + Math.floor(now.hour() / 6);

  // 语言包加载失败时沿用原始文案，继续初始化页面。
  try {
    const xhrObj = new XMLHttpRequest();
    xhrObj.open('GET', `${path}?${version}`, false);
    xhrObj.send('');
    if (xhrObj.status !== 200 || !xhrObj.responseText) return;

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.text = xhrObj.responseText;
    document.head.appendChild(script);
  } catch (err) {
    console.warn('语言包加载失败', err);
  }
}
