// 最小外部 store：会话状态脱离 React 组件存放，界面经 useSyncExternalStore 订阅。
export function createStore(initialState) {
  let state = initialState;
  const listeners = new Set();

  return {
    getState: () => state,
    // recipe 返回原对象表示无变化，不通知订阅方
    setState(recipe) {
      const next = recipe(state);

      if (next === state) return;
      state = next;
      listeners.forEach(listener => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
