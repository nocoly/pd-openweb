import _ from 'lodash';

/**
 * 根据记录入口与公开访问状态计算行详情请求类型。
 */
export function getRowGetType(from, { discussId } = {}) {
  let isInbox;

  if (typeof discussId !== 'undefined') {
    isInbox = from === 2 && !!discussId;
  } else {
    isInbox = from === 2 && location.search && location.search.indexOf('inboxId') > -1;
  }

  if (from == 21) {
    return 21;
  } else if (
    isInbox ||
    _.get(window, 'shareState.isPublicView') ||
    _.get(window, 'shareState.isPublicPage') ||
    _.get(window, 'shareState.isPublicWorkflowRecord') ||
    _.get(window, 'shareState.isPublicRecord') ||
    _.get(window, 'shareState.isPublicPrint')
  ) {
    return 3;
  } else {
    return 1;
  }
}

/** 子表关联选择额外提供主表入口，原有 relationWorksheetId、controlId 仍指向明细表及其关联字段。 */
export function getSubListRelationParams(control, getType) {
  const { masterWorksheetId, masterControlId } = control || {};
  return [7, 10, 27].includes(getType) && masterWorksheetId && masterControlId
    ? { masterWorksheetId, masterControlId }
    : {};
}

/** 只有登录待办的关联、级联候选查询使用流程身份，其他入口保留原来的行参数。 */
export function getRelationCandidateParams(control, getType, rowId) {
  const { instanceId, workId, recordId } = control || {};
  const master = getSubListRelationParams(control, getType);

  if (
    !instanceId ||
    !workId ||
    ![7, 10].includes(getType) ||
    window.isPublicWorksheet ||
    window.shareState?.isPublicForm ||
    window.shareState?.isPublicWorkflowRecord
  ) {
    return rowId === undefined ? master : { ...master, rowId };
  }

  // 级联展开的节点 ID 只用于 kanbanKey。子表用明细自身的记录 ID，不回退到主记录。
  const sourceId = rowId || recordId;
  const saved =
    typeof sourceId === 'string' && sourceId && !/^(temp-|default-|empty-|public-|_?FAKE_RECORD_ID)/.test(sourceId);
  return { ...master, instanceId, workId, ...(saved ? { rowId: sourceId } : {}) };
}
