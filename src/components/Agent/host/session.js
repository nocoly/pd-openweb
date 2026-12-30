// 宿主会话：宿主页面持有一个会话（可不挂面板），读状态、读卡片、发消息、引用对象、提供上下文、登记动作。
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useSessionController } from '../runtime/useSession';
import { resolveScene } from '../scenes';

// 宿主可用的会话接口（对控制器的收窄视图）
export function createHostSession(controller, { scene, runtime, scopeKey }) {
  return {
    scene,
    scopeKey,
    // 交给 <MingoPanel session> 的实例参数：带上挂载位，面板接上同一会话
    runtime: { ...runtime, scopeKey },
    getState: controller.getState,
    subscribe: controller.subscribe,
    isRunning: controller.isRunning,
    send: (text, attachments, mentions) => controller.submitPrompt(text, attachments, mentions),
    stop: controller.stop,
    newConversation: controller.newConversation,
    // 引用对象 { type, id, name, ... }：随下一条消息并入请求 context 的 mentions
    quote: controller.quote,
    removeQuote: controller.removeQuote,
    // 宿主上下文：随之后每条消息并入请求 context（传 null 清除）
    setContext: controller.setHostContext,
    getBlocks: controller.getBlocks,
    // 回传卡片结果 / 停止可停止的卡片
    respond: controller.respond,
    stopBlock: controller.stopBlock,
    registerAction: controller.registerAction,
    executeAction: controller.executeAction,
  };
}

// 取用（必要时创建）宿主会话。scene 默认 embedded；scopeKey 相同的宿主与面板共用同一会话
export function useMingoSession({ scene = 'embedded', runtime, scopeKey, isSingleMingoPlan = false } = {}) {
  const generatedKey = useId();
  const key = scopeKey || `host:${generatedKey}`;
  const instance = useMemo(() => ({ ...runtime, scopeKey: key }), [runtime, key]);
  const resolved = useMemo(() => resolveScene(scene, instance), [scene, instance]);
  const { controller } = useSessionController(key, resolved, { isSingleMingoPlan });

  useLayoutEffect(() => {
    controller.setConfig(resolved, { isSingleMingoPlan });
  }, [controller, resolved, isSingleMingoPlan]);

  return useMemo(
    () => createHostSession(controller, { scene, runtime: runtime || {}, scopeKey: key }),
    [controller, scene, runtime, key],
  );
}

// 订阅会话状态；selector 须返回稳定引用（取状态字段即可，不要在 selector 里拼新对象）
export function useMingoSessionState(session, selector) {
  const read = () => (selector ? selector(session.getState()) : session.getState());

  return useSyncExternalStore(session.subscribe, read, read);
}

// 会话里的交互卡片（代码块 / 事件 / 拦截卡）：状态不变时为同一数组
export function useMingoBlocks(session) {
  return useSyncExternalStore(session.subscribe, session.getBlocks, session.getBlocks);
}

// 登记宿主动作 { name, description, parameters, execute }：挂载期间有效，卸载注销。
// execute 总是调用最新一次渲染传入的实现，不因宿主每次渲染新建函数而重复登记
export function useMingoAction(session, action) {
  const latest = useRef(action);
  const { name, description } = action;

  useLayoutEffect(() => {
    latest.current = action;
  });

  useEffect(
    () =>
      session.registerAction({
        name,
        description,
        parameters: latest.current.parameters,
        execute: args => latest.current.execute(args),
      }),
    [session, name, description],
  );
}
