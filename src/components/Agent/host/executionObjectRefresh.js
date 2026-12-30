import { emitter } from 'src/utils/platform/browser/dom';
import { DELIVERY_OPEN_EVENT } from '../ui/embed/deliveryRefresh';

export const EXECUTION_REFRESH_EVENT = 'MINGO_EXECUTION_REFRESH';

export function subscribeExecutionRefresh({ appId, objectId }, refresh) {
  const listener = target => {
    if (target.action === 'delete') return;
    if (!['worksheet', 'view', 'custom_page', 'chatbot', 'worksheet_chart'].includes(target.type)) return;
    const id = ['view', 'worksheet_chart'].includes(target.type) ? target.worksheetId : target.id;
    if (target.appId === appId && id === objectId) refresh();
  };

  emitter.on(EXECUTION_REFRESH_EVENT, listener);
  emitter.on(DELIVERY_OPEN_EVENT, listener);
  return () => {
    emitter.off(EXECUTION_REFRESH_EVENT, listener);
    emitter.off(DELIVERY_OPEN_EVENT, listener);
  };
}
