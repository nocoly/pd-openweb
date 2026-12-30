import globalApi from 'src/api/global';
import { pathCompletion } from 'src/utils/platform/navigation/path';

document.title = _l('登录成功');
document.getElementById('login-success-title').textContent = document.title;
document.getElementById('learn-more').textContent = _l('了解更多');
document.getElementById('help-center-link').textContent = _l('帮助中心');
document.getElementById('close-window-tip').textContent = _l('您可以关闭此窗口了');

globalApi.getGlobalMeta().then(res => {
  try {
    const accountId = res['md.global']?.Account?.accountId;

    if (!accountId) {
      throw new Error('login failed');
    }

    console.log(res['md.global'].Account);
  } catch (err) {
    console.log(err);
    location.href = pathCompletion('/login?ReturnUrl=' + encodeURIComponent(location.href));
  }
});
