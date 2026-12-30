import { useEffect, useSyncExternalStore } from 'react';
import { getWorkspaceEnv, provideWorkspaceEnv, subscribeWorkspaceEnv } from './workspaceEnv';

/**
 * 读取当前工作空间环境，环境变化时自动重渲染。
 * 非 React 代码直接调用 getWorkspaceEnv()。
 */
export function useWorkspaceEnv() {
  return useSyncExternalStore(subscribeWorkspaceEnv, getWorkspaceEnv, getWorkspaceEnv);
}

/**
 * 声明本组件所处的环境片段，卸载时自动释放。
 *
 * 片段按值比较，调用方不必额外 useMemo：环境字段都是 id / 名称这类可序列化标量，
 * 序列化开销可忽略，换来的是调用方漏写 useMemo 也不会每次 render 重建层。
 *
 * 贡献发生在 effect 中（render 期禁止写全局），因此首次 render 读不到本层。
 * 类组件不能用 Hook，直接调用 provideWorkspaceEnv 并在 componentWillUnmount 中 release。
 */
export function useProvideWorkspaceEnv(fragment) {
  const serialized = JSON.stringify(fragment || {});

  useEffect(() => {
    const handle = provideWorkspaceEnv(JSON.parse(serialized));

    return () => handle.release();
  }, [serialized]);
}
