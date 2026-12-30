/**
 * 工作空间环境（Workspace Env）：描述「用户此刻在哪」。
 *
 * 三个维度逐级归属，各自独立成层：
 *   组织   projectId / projectName   —— 始终存在的基础维度
 *   应用   appId / appName           —— 归属组织，可为空（工作台、管理后台、待办等位置没有应用）
 *   应用项 itemType / itemId / …     —— 归属应用，可为空
 *
 * 「应用归属组织」体现为：应用层贡献 appId 时一并贡献该应用的 projectId，
 * 覆盖掉基础层的当前选中组织——进入应用即确定了组织，不需要调用方再自己判断该取哪个。
 *
 * 与 window.md.global 的分工：那边是启动期注入的静态配置（这个部署、这个账号是什么），
 * 这边是随路由和组件生命周期变化的当前位置。
 *
 * 分层贡献：每个页面或组件用 provideWorkspaceEnv 声明自己知道的那部分，卸载时释放。
 * 读取时按注册顺序合并，后注册的层覆盖先注册的同名字段——各层通常声明不同字段
 * （应用页声明 app、工作表组件声明 item/view），真正冲突时以最后仍活跃的层为准，
 * 正是「离开内层、回到外层」期望的语义。
 *
 * 每层持有独立 token，释放只摘掉自己那层，不存在「后挂载的层被先卸载的层误清」的时序问题。
 *
 * 字段约定（各层按自己知道的部分声明，不必给全）：
 *   projectId, projectName
 *   appId, appName
 *   itemType   'worksheet' | 'customPage' | 'chatbot'（对应运行时 wsType 0 / 1 / 3）
 *              | 'workflow'（工作流编辑页，独立路由，不在 wsType 体系内）
 *              | 'role'（用户管理页当前选中的角色，常规与外部门户角色都用它）
 *   itemId, itemName
 *   viewId, viewName, rowId
 *   scene      'app' | 'workflowEdit' | 'fieldConfig' | 'formSet' | 'admin' | 'share'
 *
 * 非 React 代码直接调用 getWorkspaceEnv()；React 组件用 useWorkspaceEnv / useProvideWorkspaceEnv
 * （见 ./useWorkspaceEnv）。注意时序：贡献发生在 effect 中（render 期禁止写全局），
 * 首次 render 读不到本层，需要首屏同步取值的场景仍应走 props。
 */

const layers = new Map();
const listeners = new Set();

let nextToken = 0;
let snapshot = {};

// 合并所有活跃层。值为 undefined 视为「本层不声明该字段」，不覆盖下层。
function merge() {
  const next = {};

  layers.forEach(fragment => {
    Object.keys(fragment).forEach(key => {
      if (fragment[key] !== undefined) next[key] = fragment[key];
    });
  });

  return next;
}

// 字段集合与每个字段的值都未变化时视为同一快照，用于保持引用稳定。
function isSameSnapshot(current, next) {
  const keys = Object.keys(current);

  if (keys.length !== Object.keys(next).length) return false;

  return keys.every(key => current[key] === next[key]);
}

// 快照引用稳定：内容未变时不生成新对象、不通知订阅方，
// 避免 useSyncExternalStore 的消费者收到无意义的重渲染。
function rebuild() {
  const next = merge();

  if (isSameSnapshot(snapshot, next)) return;

  snapshot = next;
  listeners.forEach(listener => listener());
}

/**
 * 贡献一层工作空间环境，返回该层的操作句柄。
 * 调用方必须在卸载时 release()，否则离开页面后该层仍会留在全局环境里。
 */
export function provideWorkspaceEnv(fragment) {
  const token = ++nextToken;

  layers.set(token, fragment || {});
  rebuild();

  return {
    // 本层数据后到或变化时更新。层已释放则静默忽略，避免卸载后的异步回调报错。
    update(nextFragment) {
      if (!layers.has(token)) return;

      layers.set(token, nextFragment || {});
      rebuild();
    },
    release() {
      if (layers.delete(token)) rebuild();
    },
  };
}

/** 当前环境快照。内容未变时返回同一引用，可直接用作 useSyncExternalStore 的 getSnapshot。 */
export function getWorkspaceEnv() {
  return snapshot;
}

/** 订阅环境变化，返回取消订阅函数。 */
export function subscribeWorkspaceEnv(listener) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}
