import { useSessionState } from '../runtime/useSession';
import { hasData, SIDEBAR_ITEMS } from './fileRegistry';

// 侧栏数量：多数面板 parsed 是扁平数组，length 即条数；
// 自定义动作（custom-actions.json）是「按工作表分组」结构 [{ worksheet, actions: [...] }]，
// 数量需取各组 actions 之和，否则显示的是分组数而非实际动作数。
function countSidebarItems(key, parsed) {
  if (key === 'customActions') {
    return parsed.reduce((sum, group) => sum + (Array.isArray(group && group.actions) ? group.actions.length : 0), 0);
  }

  return parsed.length;
}

// 方案文件状态：文件流（file:* 事件、整套重写重置、焦点跟随与锁定）在会话的搭建面板状态里消化
// （见 builder/builderState.js），这里只派生 files / focus / 侧栏入口。
export function useFileStore(controller) {
  const { builder } = useSessionState(controller);
  const { files, focus, pathOrder } = builder;

  // 用户主动点侧栏切 tab：锁住焦点，后续流式产物不再自动跳走
  const focusByUser = controller.builderFocusByUser;

  // 侧栏按 pathOrder 排序；流式中的也展示（partial-json 早期可能空数组）
  const sidebarItems = pathOrder
    .map(path => {
      const item = SIDEBAR_ITEMS.find(it => it.file === path);
      const file = files[path];

      if (!item || !file) return null;
      if (!hasData(file) && file.status !== 'streaming') return null;
      const next = Array.isArray(file.parsed)
        ? { ...item, count: countSidebarItems(item.key, file.parsed) }
        : { ...item };

      if (file.status === 'streaming') next.streaming = true;
      return next;
    })
    .filter(Boolean);

  return { files, focus, focusByUser, sidebarItems };
}
