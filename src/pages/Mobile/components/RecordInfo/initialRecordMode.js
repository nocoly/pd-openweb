export const RECORD_OPEN_MODE = {
  VIEW: 'view',
  EDIT: 'edit',
};

// 打开模式用于区分默认编辑和默认查看；默认编辑保留查看态页面结构，仅开放表单字段编辑。
export const DEFAULT_RECORD_OPEN_MODE = RECORD_OPEN_MODE.VIEW;

export const INITIAL_RECORD_MODE_REASON = {
  DEFAULT_EDIT: 'defaultEdit',
  PREFERENCE_VIEW: 'preferenceView',
  NO_EDIT_PERMISSION: 'noEditPermission',
  RECORD_LOCKED: 'recordLocked',
  EDIT_LOCKED: 'editLocked',
  WORKFLOW: 'workflow',
  PUBLIC_SHARE: 'publicShare',
  PUBLIC_PREVIEW: 'publicPreview',
  DRAFT: 'draft',
};

const createResult = (mode, reason, shouldApply = true) => ({
  mode,
  reason,
  shouldApply,
});

// 显式编辑入口沿用调用方状态；同一记录的刷新或保存回载不重复解析默认模式。
export const shouldResolveInitialRecordMode = ({ recordId, appliedRecordId, isExplicitEdit = false }) =>
  Boolean(recordId) && !isExplicitEdit && appliedRecordId !== recordId;

/**
 * 决定移动端记录首次打开时是否应用默认模式。
 *
 * shouldApply=false 表示该入口有独立的模式生命周期，调用方应保持原有状态，
 * 例如草稿、公开分享和公开预览。
 */
export const resolveInitialRecordMode = ({
  preferredMode = DEFAULT_RECORD_OPEN_MODE,
  allowEdit = false,
  editable = false,
  isRecordLocked = false,
  editLockedUser,
  isPublicShare = false,
  isPublicApp = false,
  isDraft = false,
  isWorkflow = false,
} = {}) => {
  if (isDraft) {
    return createResult(RECORD_OPEN_MODE.VIEW, INITIAL_RECORD_MODE_REASON.DRAFT, false);
  }

  if (isPublicShare) {
    return createResult(RECORD_OPEN_MODE.VIEW, INITIAL_RECORD_MODE_REASON.PUBLIC_SHARE, false);
  }

  if (isPublicApp) {
    return createResult(RECORD_OPEN_MODE.VIEW, INITIAL_RECORD_MODE_REASON.PUBLIC_PREVIEW, false);
  }

  // 流程记录有独立的字段编辑和提交生命周期，不应用普通记录的默认打开模式。
  if (isWorkflow) {
    return createResult(RECORD_OPEN_MODE.VIEW, INITIAL_RECORD_MODE_REASON.WORKFLOW, false);
  }

  if (preferredMode !== RECORD_OPEN_MODE.EDIT) {
    return createResult(RECORD_OPEN_MODE.VIEW, INITIAL_RECORD_MODE_REASON.PREFERENCE_VIEW);
  }

  if (!allowEdit && !editable) {
    return createResult(RECORD_OPEN_MODE.VIEW, INITIAL_RECORD_MODE_REASON.NO_EDIT_PERMISSION);
  }

  if (isRecordLocked) {
    return createResult(RECORD_OPEN_MODE.VIEW, INITIAL_RECORD_MODE_REASON.RECORD_LOCKED);
  }

  if (editLockedUser) {
    return createResult(RECORD_OPEN_MODE.VIEW, INITIAL_RECORD_MODE_REASON.EDIT_LOCKED);
  }

  return createResult(RECORD_OPEN_MODE.EDIT, INITIAL_RECORD_MODE_REASON.DEFAULT_EDIT);
};
