const APPROVE_ACTION_BUTTON_DESC_KEYS = {
  pass: 4,
  overrule: 5,
  return: 17,
};

export function getCurrentFlowNodeIds({ status, currentWorkIds, currentWork, currentWorkItem, works }) {
  if (status !== 1) return [];

  if (Array.isArray(currentWorkIds)) {
    const pendingWorks = new Set(currentWorkIds);
    const nodeIds = [...(works || []), currentWork]
      .filter(work => work?.workId && pendingWorks.has(work.workId))
      .map(work => work.flowNode?.id)
      .filter(Boolean);

    return [...new Set(nodeIds)];
  }

  const nodeId = currentWork?.flowNode?.id;
  return nodeId && [3, 4].includes(currentWorkItem?.type) && !currentWorkItem.operationTime && !currentWorkItem.logIds
    ? [nodeId]
    : [];
}

export function getApproveActionTypeList(action, auth = {}) {
  return action === 'pass' ? auth.passTypeList || [] : auth.overruleTypeList || [];
}

export function hasApproveActionButtonDesc(action, btnDescMap = {}) {
  const descKey = APPROVE_ACTION_BUTTON_DESC_KEYS[action];

  return !!String(btnDescMap[descKey] || '').trim();
}

export function canDirectSubmitApproveAction({
  action,
  auth = {},
  encrypt = false,
  btnDescMap = {},
  backFlowNodeCount = 0,
} = {}) {
  if (
    !APPROVE_ACTION_BUTTON_DESC_KEYS[action] ||
    encrypt ||
    hasApproveActionButtonDesc(action, btnDescMap) ||
    (action === 'return' && backFlowNodeCount > 1)
  ) {
    return false;
  }

  const typeList = getApproveActionTypeList(action, auth);

  return typeList.length === 1 && typeList[0] === 101;
}

export function getOperationLogActionText(action, btnMap, operationLogAction, translateInfo) {
  btnMap = btnMap || {};
  operationLogAction = operationLogAction || {};
  translateInfo = translateInfo || {};

  return translateInfo[`btnmap_${action}`] || btnMap[action] || operationLogAction[action] || '';
}
