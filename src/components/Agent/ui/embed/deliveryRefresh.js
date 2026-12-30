import { emitter } from 'src/utils/platform/browser/dom';

// 卡片打开已在显示的设置页时，只刷新所属对象，保留 Mingo 会话及其他页面状态。
export const DELIVERY_OPEN_EVENT = 'MINGO_DELIVERY_OPEN';

const FORM_SETTINGS = {
  business_rule: 'display',
  print_template: 'printTemplate',
  custom_action: 'customAction',
};

export function matchesDeliveryPage(item, page) {
  if (!item || !page) return false;
  if (page.worksheetId) {
    const settingType = FORM_SETTINGS[item.type];
    return !!settingType && item.worksheetId === page.worksheetId && settingType === page.settingType;
  }

  return item.type === 'role' && item.appId === page.appId && (item.roleScope || 'general') === page.roleScope;
}

export function subscribeDeliveryRefresh(page, refresh) {
  const handleOpen = item => {
    if (matchesDeliveryPage(item, page)) refresh();
  };

  emitter.on(DELIVERY_OPEN_EVENT, handleOpen);
  return () => emitter.off(DELIVERY_OPEN_EVENT, handleOpen);
}
