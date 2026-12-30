import { useEffect, useState, useSyncExternalStore } from 'react';
import { getController, releaseController, retainController } from './registry';

// 订阅会话状态：状态变化即重渲染（与原组件内 useState 的触发时机一致）
export function useSessionState(controller) {
  return useSyncExternalStore(controller.subscribe, controller.getState, controller.getState);
}

// 取用挂载位上的会话控制器：渲染期取用，挂载期间持有，卸载后由登记表释放（主动关闭的转入后台）。
// reattached：接上的是已有内容（含后台运行中）的会话
export function useSessionController(scopeKey, runtime, options) {
  const [{ controller, reattached }] = useState(() => getController(scopeKey, runtime, options));

  useEffect(() => {
    retainController(scopeKey, controller);
    return () => releaseController(scopeKey, controller);
  }, [scopeKey, controller]);

  return { controller, reattached };
}
