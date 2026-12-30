import { navigateTo } from 'src/router/navigation/navigateTo';
import { emitter } from 'src/utils/platform/browser/dom';
import { getPathWithoutSubPath, pathCompletion } from 'src/utils/platform/navigation/path';
import { getCurrentAppId } from '../buildContext';
import { subscribeExecutionObjects } from '../runtime/executionFollow';
import { getDeliveryHref } from '../ui/embed/deliveryItem';
import { resolveDeliveryNavigation } from '../ui/embed/deliveryNavigation';
import { DELIVERY_OPEN_EVENT } from '../ui/embed/deliveryRefresh';
import { EXECUTION_REFRESH_EVENT } from './executionObjectRefresh';

// 异步解析期间用户已切换页面或有更新的执行对象时，不用旧结果把用户拉回去。
export function createExecutionNavigator({ resolve, navigate, currentApp, currentPath, refreshNavigation, refresh }) {
  let sequence = 0;
  let disposed = false;

  const handle = async ({ phase, target }) => {
    const appId = currentApp();
    if (!appId || (target.appId && target.appId !== appId)) return;
    const path = currentPath();
    const ticket = ++sequence;

    try {
      // 删除结果不可再反查对象。先刷新导航，只退出当前已经删除的表或分组。
      if (target.action === 'delete') {
        if (phase !== 'finish') return;
        await refreshNavigation();
        if (disposed || currentApp() !== appId) return;
        const [, , , groupId, objectId] = getPathWithoutSubPath(currentPath()).split('/');
        const deletedGroup = target.type === 'app_section' && target.id === groupId;

        if (!deletedGroup) refresh({ ...target, appId, groupId });
        if (deletedGroup || (target.type !== 'app_section' && target.id === objectId)) {
          navigate(pathCompletion(`/app/${appId}${deletedGroup ? '' : `/${groupId}`}`));
        }

        return;
      }

      const href = await resolve(getDeliveryHref({ ...target, appId: target.appId || appId, canOpen: true }), target);
      const [, , resolvedApp, groupId] = getPathWithoutSubPath(new URL(href, window.location.origin).pathname).split(
        '/',
      );
      if (disposed || currentApp() !== appId || resolvedApp !== appId) return;
      if (phase === 'start' && (ticket !== sequence || currentPath() !== path)) return;
      await refreshNavigation();
      if (disposed || currentApp() !== appId) return;
      if (ticket === sequence && currentPath() === path) navigate(href);
      // 刷新所有已完成对象，仅最新目标负责切换；其它对象不会把当前页拉回去。
      if (phase !== 'start') refresh({ ...target, appId, groupId });
    } catch {
      // 对象创建尚未完成、已删除或无权限时，不干扰运行中的会话。
    }
  };

  return {
    handle,
    dispose: () => {
      disposed = true;
      sequence += 1;
    },
  };
}

export function subscribeExecutionNavigation() {
  const navigator = createExecutionNavigator({
    resolve: resolveDeliveryNavigation,
    navigate: navigateTo,
    currentApp: getCurrentAppId,
    currentPath: () => window.location.pathname,
    refreshNavigation: () => window.updateAppGroups?.(),
    refresh: target => {
      emitter.emit(EXECUTION_REFRESH_EVENT, target);
      if (target.type === 'role') emitter.emit(DELIVERY_OPEN_EVENT, target);
    },
  });
  const unsubscribe = subscribeExecutionObjects(navigator.handle);

  return () => {
    unsubscribe();
    navigator.dispose();
  };
}
