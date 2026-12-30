import { get, isEmpty } from 'lodash';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { getCurrentView } from './util';

export function shouldWaitForMobileHierarchyQuery(sheet, view = getCurrentView(sheet)) {
  return (
    browserIsMobile() &&
    String(view.viewType) === '2' &&
    String(view.childType) !== '2' &&
    get(view, 'advancedSetting.clicksearch') === '1' &&
    isEmpty(sheet.quickFilter)
  );
}
