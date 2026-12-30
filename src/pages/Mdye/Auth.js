import globalApi from 'src/api/global';
import { pathCompletion } from 'src/utils/platform/navigation/path';

// mdye-cli 的回调服务只监听本机端口，回调地址必须是回环地址。
// config 完全来自 URL 上的 ?p=，放行任意绝对外链等于把 md_pss_id 交给攻击者指定的域名。
const LOOPBACK_HOSTNAMES = ['127.0.0.1', 'localhost', '[::1]'];

/**
 * 校验 mdye-cli 传入的回调地址，只放行本机回环地址，其余一律返回空串。
 */
function getLocalCallbackUrl(url) {
  if (typeof url !== 'string') {
    return '';
  }

  try {
    const { protocol, hostname } = new URL(url);

    return (protocol === 'http:' || protocol === 'https:') && LOOPBACK_HOSTNAMES.includes(hostname) ? url : '';
  } catch {
    return '';
  }
}

function getConfig() {
  try {
    return safeParse(atob(new URL(location.href).searchParams.get('p') || '')) || {};
  } catch (err) {
    console.log(err);
    return {};
  }
}

function goLogin() {
  location.href = pathCompletion('/login?ReturnUrl=' + encodeURIComponent(location.href));
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text) {
    element.textContent = text;
  }

  return element;
}

/**
 * 渲染授权卡片，lines 为正文段落，buttons 为底部操作按钮。
 */
function renderCard({ title, lines = [], buttons = [] }) {
  const app = document.getElementById('app');

  if (app) {
    app.style.display = 'none';
  }

  const card = createElement('div', 'cliAuthCard');
  const content = createElement('div', 'cliAuthContent');

  const emblem = createElement('div', 'cliAuthEmblem');
  emblem.setAttribute('aria-hidden', 'true');
  emblem.appendChild(createElement('i', 'MD_Icon icon-lock'));
  content.appendChild(emblem);
  content.appendChild(createElement('h1', 'cliAuthTitle', title));
  lines.forEach(line => content.appendChild(createElement('div', line.className, line.text)));
  card.appendChild(content);

  if (buttons.length) {
    const footer = createElement('div', 'cliAuthFooter');

    buttons.forEach(({ text, secondary, onClick }) => {
      const button = createElement('button', secondary ? 'cliAuthButton secondary' : 'cliAuthButton', text);

      button.type = 'button';
      button.addEventListener('click', onClick);
      footer.appendChild(button);
    });

    card.appendChild(footer);
  }

  const page = createElement('div', 'cliAuthPage');

  page.appendChild(card);
  document.body.appendChild(page);
}

function authorize(callbackUrl, httpOnly) {
  let pssId;

  try {
    pssId = httpOnly ? window.localStorage.getItem('md_pss_id') : document.cookie.match(/md_pss_id=(\w+)/)?.[1];
  } catch {
    pssId = '';
  }

  if (!pssId) {
    goLogin();
    return;
  }

  location.href = callbackUrl + '?t=' + btoa(pssId);
}

globalApi
  .getGlobalMeta()
  .then(res => {
    const globalData = res['md.global'];
    const account = globalData?.Account || {};
    const httpOnly = globalData?.Config?.HttpOnly;
    const config = getConfig();
    const callbackUrl = getLocalCallbackUrl(config.url);

    if (!account.accountId) {
      goLogin();
      return;
    }

    if (!callbackUrl) {
      renderCard({
        title: _l('无法完成授权'),
        lines: [
          {
            className: 'cliAuthDescription',
            text: _l('回调地址不是本机地址，可能是被伪造的授权链接，已阻止跳转。'),
          },
          { className: 'cliAuthUrl', text: config.url || '' },
        ],
      });
      return;
    }

    renderCard({
      title: _l('授权登录'),
      lines: [
        {
          className: 'cliAuthDescription',
          text: _l('本地开发工具将使用当前账号登录，用于调试插件。请确认本次授权由你本人发起。'),
        },
        { className: 'cliAuthAccount', text: _l('当前账号：%0', account.fullname || '') },
        { className: 'cliAuthUrl', text: callbackUrl },
      ],
      buttons: [
        { text: _l('取消'), secondary: true, onClick: () => window.close() },
        { text: _l('确认授权'), onClick: () => authorize(callbackUrl, httpOnly) },
      ],
    });
  })
  .catch(err => {
    console.log(err);
    goLogin();
  });
