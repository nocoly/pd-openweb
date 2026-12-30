import React, { useCallback, useMemo } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import PropTypes from 'prop-types';
import { Icon, UserHead, UserName } from 'ming-ui';
import { Tooltip } from 'ming-ui/antd-components';
import { UserSelectPopover } from 'ming-ui/functions/quickSelectUser';
import { permitList } from 'src/utils/domain/control/formEnum';
import { controlState } from 'src/utils/domain/control/state';
import { isOpenPermit } from 'src/utils/domain/permission/worksheet';
import { RECORD_INFO_FROM } from 'src/utils/domain/worksheet/constants';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { isPublicLink } from 'src/utils/platform/runtime/shareState';
import { dateConvertToUserZone } from 'src/utils/platform/runtime/timeZone';
import { getTranslateInfo } from 'src/utils/services/app';
import { formatProjectTimeSpan } from 'src/utils/services/projectDate';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { updateRecordOwner } from '../crtl';

/**
 * 记录详情中是否展示工作表名称，表单头部入口与滚动后的吸顶标题栏共用，避免一处隐藏、一处仍露出。
 * - 外部分享（各类公开链接）不展示
 * - 审批记录的 roleType 为 0 时，以严格鉴权的工作表权限补充判断
 */
export const getWorksheetNameVisible = (roleType, hasWorksheetAccess = false) =>
  !isPublicLink() && (roleType !== 0 || hasWorksheetAccess === true);

export default function FormHeader(props) {
  const {
    isLock,
    hideFormHeader,
    recordbase,
    recordinfo,
    view = {},
    updateRecordDialogOwner,
    sheetSwitchPermit = {},
    viewId,
    maskinfo = {},
    from,
    isRecordLock,
  } = props;
  const { worksheetId, recordId, recordTitle, isSmall, editLockedUser, relationMaster, workflowRelationOwnerEditable } =
    recordbase;
  const {
    allowEdit,
    projectId,
    ownerAccount = {},
    worksheetName,
    createTime,
    updateTime,
    createAccount = {},
    editAccount = {},
    formData,
    appId,
    entityName,
    roleType,
    hasWorksheetAccess,
  } = recordinfo;
  const isPublicShare =
    _.get(window, 'shareState.isPublicRecord') ||
    _.get(window, 'shareState.isPublicView') ||
    _.get(window, 'shareState.isPublicPage');
  const { maskPermissions, handleUnMask } = maskinfo;
  const ownerControl = _.find(formData, c => c.controlId === 'ownerid');
  const showOwner =
    ownerControl &&
    !_.isEmpty(ownerAccount) &&
    !_.find(view.controls, controlId => controlId === 'ownerid') &&
    (controlState(ownerControl).visible || ownerControl.controlId === 'ownerid');
  const ownerEditable = useMemo(
    () =>
      ownerControl &&
      allowEdit &&
      workflowRelationOwnerEditable !== false &&
      controlState(ownerControl).editable &&
      !isLock &&
      !isRecordLock &&
      !recordinfo.isLock &&
      from !== RECORD_INFO_FROM.DRAFT &&
      !window.isPublicApp &&
      !editLockedUser,
    [
      allowEdit,
      editLockedUser,
      from,
      isLock,
      isRecordLock,
      ownerControl,
      recordinfo.isLock,
      workflowRelationOwnerEditable,
    ],
  );
  const handleOwnerSelect = useCallback(
    async users => {
      const accountId = _.get(users, '0.accountId');

      if (!accountId || !ownerEditable) return;

      try {
        const { account, record } = await updateRecordOwner({
          worksheetId,
          recordId,
          accountId: accountId === 'user-self' ? _.get(md, ['global', 'Account', 'accountId']) : accountId,
          relationMaster: workflowRelationOwnerEditable ? relationMaster : undefined,
        });
        updateRecordDialogOwner(account, record);
        alert(_l('修改成功'));
      } catch (err) {
        if (err && err.resultCode === 72) {
          alert(_l('%0已锁定，修改失败', entityName), 3);
          return;
        }

        console.log(err);
        alertIfNotUnauthorized(err, _l('修改失败'), 2);
      }
    },
    [
      entityName,
      ownerEditable,
      recordId,
      relationMaster,
      updateRecordDialogOwner,
      workflowRelationOwnerEditable,
      worksheetId,
    ],
  );
  const ownerContent = (
    <span className={cx('ownerBlock', { disabled: !ownerEditable, Hand: ownerEditable })}>
      <span className="InlineBlock">
        <UserHead
          className="cursorDefault"
          size={24}
          user={{
            accountId: ownerAccount.accountId,
            userHead: ownerAccount.avatar,
          }}
          appId={appId}
          projectId={projectId}
          headClick={() => {}}
        />
      </span>
      <span className="textPrimary mLeft4">{ownerAccount.fullname}</span>
      {(workflowRelationOwnerEditable === undefined || ownerEditable) && (
        <i className="icon icon-arrow-down Hand Font12 textSecondary mLeft4"></i>
      )}
    </span>
  );

  let isOpenLogs = true;

  if (!isOpenPermit(permitList.recordLogSwitch, sheetSwitchPermit, viewId)) {
    isOpenLogs = false;
  }

  const showWorksheetEntry = getWorksheetNameVisible(roleType, hasWorksheetAccess);
  const canOpenWorksheet = !window.isPublicApp && !md.global.Account.isPortal;
  const showLastLog = !!createTime && isOpenLogs;

  return (
    <div className={cx('recordInfoFormHeader textTertiary', { isSmall })}>
      {!isPublicShare && !hideFormHeader && (showWorksheetEntry || showLastLog || showOwner) && (
        <div className={cx('worksheetNameCon mTop12', { noWorksheetEntry: !showWorksheetEntry })}>
          {showWorksheetEntry &&
            (canOpenWorksheet ? (
              <a
                className="worksheetName textTertiary InlineBlock"
                target="_blank"
                href={pathCompletion(`/worksheet/${worksheetId}`)}
              >
                {getTranslateInfo(appId, null, worksheetId).name || worksheetName}
              </a>
            ) : (
              <span className="worksheetName textTertiary InlineBlock">
                {getTranslateInfo(appId, null, worksheetId).name || worksheetName}
              </span>
            ))}
          <div className="right">
            {showLastLog && (
              <span className="lastLog InlineBlock Font12 textTertiary">
                {formatProjectTimeSpan(
                  dateConvertToUserZone(createTime === updateTime ? createTime : updateTime),
                  projectId,
                )}
                &nbsp;
                <span
                  className="userName ellipsis"
                  title={createTime === updateTime ? createAccount.fullname : editAccount.fullname}
                >
                  {createTime === updateTime ? createAccount.fullname : editAccount.fullname}
                </span>
                <span className="mRight3">{createTime === updateTime ? _l('创建') : _l('更新了')}</span>
              </span>
            )}
            {showOwner && (
              <span className={cx('owner Font12 textTertiary', { noBorder: !isOpenLogs })}>
                {_l('拥有者')}：
                {ownerEditable ? (
                  <UserSelectPopover
                    sourceId={recordId}
                    projectId={projectId}
                    showMoreInvite={false}
                    isTask={false}
                    tabType={3}
                    appId={appId}
                    includeUndefinedAndMySelf
                    selectedAccountIds={[ownerAccount.accountId]}
                    offset={{ top: 16, left: 0 }}
                    SelectUserSettings={{
                      unique: true,
                      projectId,
                      selectedAccountIds: [ownerAccount.accountId],
                      callback: handleOwnerSelect,
                    }}
                    onSelect={handleOwnerSelect}
                  >
                    {ownerContent}
                  </UserSelectPopover>
                ) : (
                  ownerContent
                )}
              </span>
            )}
          </div>
        </div>
      )}
      <div className="recordTitle flex">
        <span className={cx({ maskHoverTheme: maskPermissions })}>
          {recordTitle}
          {maskPermissions && (
            <i
              className="icon icon-eye_off Hand Font20 textDisabled mLeft4"
              style={{ verticalAlign: 'middle' }}
              onClick={e => {
                if (!maskPermissions) return;
                e.stopPropagation();
                if (_.isFunction(handleUnMask)) {
                  handleUnMask();
                }
              }}
            ></i>
          )}
        </span>
      </div>

      {editLockedUser && (
        <div className="lockedUserInfo">
          <div className="lineTag" />
          <Tooltip title={_l('当前记录不允许多人同时编辑。请稍后重试')} placement="bottom">
            <Icon icon="workflow_write" className="Font16 colorPrimary mLeft5 mRight5" />
          </Tooltip>
          <UserName
            user={{ userName: editLockedUser.fullname, accountId: editLockedUser.accountId }}
            projectId={projectId}
            appId={appId}
            className="userName"
          />

          <div className="mLeft5 textSecondary">{_l('编辑中···')}</div>
        </div>
      )}
    </div>
  );
}

FormHeader.propTypes = {
  recordbase: PropTypes.shape({}),
  recordinfo: PropTypes.shape({}),
  view: PropTypes.shape({}),
  updateRecordDialogOwner: PropTypes.func,
};
