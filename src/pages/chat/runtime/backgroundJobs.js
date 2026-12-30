import backgroundJobApi from 'src/api/backgroundJob';
import { JOB_EVENT } from '../containers/BackendJobsDrawer/constants';

// 常驻工具栏统一分流，抽屉只接收内部刷新事件，不重复监听 Socket。
export function registerBackgroundJobEvents({ socket, store, emitter, onCount }) {
  let summaryController;
  let visible = store.getState().chat.toolbarConfig.backendJobsVisible;

  const refreshSummary = () => {
    // 新请求和卸载都会中止旧 controller，旧响应即使返回也不能覆盖当前计数。
    summaryController?.abort();
    const controller = new AbortController();
    summaryController = controller;
    backgroundJobApi
      .getSummary({}, { silent: true, abortController: controller })
      .then(({ activeCount }) => {
        if (!controller.signal.aborted && Number.isInteger(activeCount) && activeCount >= 0) onCount(activeCount);
      })
      // 摘要失败时保留上次有效计数，等待下次推送或打开抽屉重试。
      .catch(() => {});
  };

  const refresh = () => {
    // 计数始终来自摘要；列表只在抽屉打开时按当前筛选和页码刷新。
    refreshSummary();
    if (store.getState().chat.toolbarConfig.backendJobsVisible) emitter.emit(JOB_EVENT.REFRESH_LIST);
  };

  const handleMessage = message => {
    if (message.eventType === 'summaryChanged') refresh();
  };

  const unsubscribe = store.subscribe(() => {
    const nextVisible = store.getState().chat.toolbarConfig.backendJobsVisible;

    if (visible !== nextVisible) {
      visible = nextVisible;
      if (visible) refreshSummary();
    }
  });

  emitter.on(JOB_EVENT.REFRESH, refresh);
  socket?.on('background_job', handleMessage);
  socket?.on('connect', refresh);
  refreshSummary();

  return () => {
    unsubscribe();
    summaryController?.abort();
    socket?.off('background_job', handleMessage);
    socket?.off('connect', refresh);
    emitter.off(JOB_EVENT.REFRESH, refresh);
  };
}
