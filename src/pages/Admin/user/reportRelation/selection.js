/**
 * 判断 rootId 分支是否包含 accountId，包含根节点自身。
 * users 是以人员 ID 为键的已加载节点集合，subordinates 保存已加载的直属下级 ID。
 * 能被选择的节点，其祖先路径一定已加载，所以判断选中节点之间的包含关系时，
 * 只需遍历现有数据，无需请求尚未展开或尚未分页加载的下级。
 */
function includesNode(users, rootId, accountId) {
  // 1. 从分支根节点开始，用栈保存待检查的节点，实现深度优先遍历。
  const pending = [rootId];
  // 记录已经展开过的节点，避免重复遍历；即使关系数据意外成环，也不会无限循环。
  const visited = new Set();

  while (pending.length) {
    // 2. 取出一个节点。命中目标即说明存在包含关系，立即结束遍历。
    const id = pending.pop();
    if (id === accountId) return true;

    // 3. 已检查过的节点不再展开；首次检查时先记录，再继续处理其下级。
    if (visited.has(id)) continue;
    visited.add(id);

    // 4. 将已加载的直属下级加入栈，后续循环逐层向下检查。
    // 节点或下级列表尚未加载时不继续展开，也不在这里发起请求。
    pending.push(...(users[id]?.subordinates || []));
  }

  // 5. 遍历完已加载的分支仍未命中，说明现有关系中没有找到目标节点。
  return false;
}

/**
 * 切换一个汇报分支的选择状态，返回互不包含的分支根节点 ID 列表。
 * selectedIds 不保存所有受影响成员；下级的勾选和禁用状态由渲染时的祖先状态继承。
 * 因此 selectedIds.length 就是选中分支数，不是受影响成员数。
 */
export function toggleBranch(users, selectedIds, accountId) {
  // 1. 当前节点本身就是已选分支根节点：再次点击则取消整个分支。
  // 之前因选中该祖先而被合并掉的下级选择不会恢复，因为列表只保留当前分支根节点。
  if (selectedIds.includes(accountId)) return selectedIds.filter(id => id !== accountId);

  // 2. 当前节点已被某个选中祖先包含：保持选择不变，不允许单独取消或重复加入下级。
  // 界面上这类节点的复选框已禁用，这里再次确保调用后仍满足分支互不包含的规则。
  if (selectedIds.some(id => includesNode(users, id, accountId))) return selectedIds;

  // 3. 选中新分支：先移除其内部已单独选中的下级分支，再加入当前根节点。
  // 例如 A 包含 B，原来选中 [B, D]，再选 A 后得到 [D, A]，只计两个分支。
  // filter 和 concat 返回新数组，不修改 Redux 中原有的 selectedIds。
  return selectedIds.filter(id => !includesNode(users, accountId, id)).concat(accountId);
}
