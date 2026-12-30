import homeAppAjax from 'src/api/homeApp';
import { navigateTo } from 'src/router/navigation/navigateTo';
import { emitter } from 'src/utils/platform/browser/dom';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { getWorkspaceEnv } from 'src/utils/platform/runtime/workspaceEnv';
import { getCurrentAppId } from '../../buildContext';
import { DELIVERY_OPEN_EVENT } from './deliveryRefresh';

const getWorksheetId = item =>
  ['view', 'worksheet_chart'].includes(item.type)
    ? item.worksheetId
    : ['worksheet', 'custom_page', 'chatbot'].includes(item.type)
      ? item.id
      : '';

// 应用路由必须带分组；交付协议只有对象 id，沿用 AppBuilder 的反查方式补齐。
export async function resolveDeliveryNavigation(href, item) {
  const worksheetId = getWorksheetId(item);

  if (!worksheetId) return href;
  const info = await homeAppAjax.getAppSimpleInfo({ workSheetId: worksheetId }, { silent: true });

  if (!info?.appId || !info.appSectionId) throw new Error('Delivery object is unavailable');
  const viewPath = item.type === 'view' ? `/${item.id}` : '';

  return pathCompletion(`/app/${info.appId}/${info.appSectionId}/${worksheetId}${viewPath}`);
}

export async function navigateToDelivery(href, item) {
  const target = await resolveDeliveryNavigation(href, item);

  // 同一应用的导航结构不会随 SPA 跳转重拉，新建页面必须先进入 sheetList 再打开。
  const currentAppId = getCurrentAppId() || getWorkspaceEnv().appId;

  if (
    (getWorksheetId(item) || item.type === 'app_section') &&
    item.appId === currentAppId &&
    typeof window.updateAppGroups === 'function'
  ) {
    await window.updateAppGroups();
  }

  navigateTo(target);
  emitter.emit(DELIVERY_OPEN_EVENT, item);
}

export async function openDeliveryInNewTab(href, item) {
  if (!getWorksheetId(item)) {
    window.open(href, '_blank', 'noopener,noreferrer');
    return;
  }

  // 在点击事件中同步开页，异步查询分组后再跳转，避免被浏览器当成弹出窗口拦截。
  const tab = window.open('', '_blank');

  if (!tab) throw new Error('Delivery window is blocked');
  tab.opener = null;
  try {
    tab.location.replace(await resolveDeliveryNavigation(href, item));
  } catch (error) {
    tab.close();
    throw error;
  }
}
