import homeAppAjax from 'src/api/homeApp';
import { getTranslateInfo } from 'src/utils/services/app';

const ITEM_TYPES = { 0: 'worksheet', 1: 'custom_page', 3: 'chatbot' };

// 只使用当前用户可见的导航项，不读取字段、角色或工作流详情。
export function getAppItems(appInfo) {
  const appId = appInfo?.id || appInfo?.appId;
  const result = [];

  const visit = sections => {
    (Array.isArray(sections) ? sections : []).forEach(section => {
      if (!section || typeof section !== 'object') return;
      (Array.isArray(section.workSheetInfo) ? section.workSheetInfo : []).forEach(item => {
        if (!item || typeof item !== 'object') return;
        const type = ITEM_TYPES[item.type];
        if (!type || !item.workSheetId) return;
        const id = item.workSheetId;
        result.push({
          id,
          appId,
          type,
          name: getTranslateInfo(appId, null, id)?.name || item.workSheetName || '',
          iconUrl: item.iconUrl,
          iconColor: item.iconColor,
          remark: typeof item.remark === 'string' ? item.remark.replace(/<[^>]*>/g, '').slice(0, 300) : '',
          groupName: section.name || section.appSectionName || '',
        });
      });
      visit(section.childSections);
    });
  };

  visit(appInfo?.sections);
  return result;
}

export function fetchAppItems(appId, { abortController } = {}) {
  return homeAppAjax.getApp({ appId, getSection: true }, { silent: true, abortController }).then(getAppItems);
}
