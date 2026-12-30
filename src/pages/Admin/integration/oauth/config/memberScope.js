const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const memberKey = member => `${member.targetType}:${member.id.toLowerCase()}`;

// 同一对象重复选中时保留原条目及添加信息，GUID 大小写不产生额外增删。
export function normalizeMemberScope(scope) {
  if (![1, 2].includes(scope.scopeType)) throw new Error('INVALID_MEMBER_SCOPE');
  const members = new Map();

  scope.members.forEach(member => {
    if (![10, 20, 30].includes(member.targetType) || typeof member.id !== 'string' || !GUID.test(member.id)) {
      throw new Error('INVALID_MEMBER_SCOPE');
    }

    const key = memberKey(member);
    if (!members.has(key)) members.set(key, member);
  });

  return { scopeType: scope.scopeType, members: [...members.values()] };
}

// 仅比较身份集合；名称、头像及添加信息由服务端维护，不进入写请求。
export function getMemberScopeChanges(original, current) {
  const before = normalizeMemberScope(original);
  const after = normalizeMemberScope(current);
  const beforeIds = new Set(before.members.map(memberKey));
  const afterIds = new Set(after.members.map(memberKey));
  const addMembers = after.members.filter(member => !beforeIds.has(memberKey(member)));
  const removeMembers = before.members.filter(member => !afterIds.has(memberKey(member)));

  if (addMembers.length > 1000 || removeMembers.length > 1000) throw new Error('MEMBER_SCOPE_LIMIT');

  return {
    scopeType: after.scopeType,
    addMembers: addMembers.map(({ targetType, id }) => ({ targetType, id })),
    removeMembers: removeMembers.map(({ targetType, id }) => ({ targetType, id })),
  };
}
