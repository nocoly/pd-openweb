import React from 'react';
import { Icon } from 'ming-ui';
import { Flex, Tooltip } from 'ming-ui/antd-components';
import projectSettingController from 'src/api/projectSetting';
import structureController from 'src/api/structure';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import Config from '../../config';
import { moveStructure } from './actions';

export function setStructureForAll(params) {
  return projectSettingController
    .setStructureForAll({
      projectId: Config.projectId,
      ...params,
    })
    .then(
      res => {
        return res;
      },
      _requestError => {
        alertIfNotUnauthorized(_requestError, _l('操作失败'), 2);
      },
    );
}

export function setStructureSelfEdit(params) {
  return projectSettingController
    .setStructureSelfEdit({
      projectId: Config.projectId,
      ...params,
    })
    .then(
      res => {
        return res;
      },
      _requestError2 => {
        alertIfNotUnauthorized(_requestError2, _l('操作失败'), 2);
      },
    );
}

export function selectUser({ accountId, unique, isSetParent, callback, openDialogSelectUser }) {
  openDialogSelectUser({
    fromAdmin: true,
    SelectUserSettings: {
      projectId: Config.projectId,
      filterAll: true,
      filterFriend: true,
      filterOthers: true,
      filterOtherProject: true,
      filterResigned: true,
      hideResignedTab: true,
      unique: !!unique,
      showTabs: ['structureUsers'],
      extraTabs: [
        {
          id: 'structureUsers',
          name: _l('所有人'),
          type: 4,
          page: true,
          actions: {
            getUsers: function (args) {
              args = $.extend({}, args, {
                accountId,
                projectId: Config.projectId,
                isSetParent,
              });
              return structureController.getAllowChooseUsers(args);
            },
          },
        },
      ],
      callback: function (accounts) {
        if (typeof callback === 'function') {
          callback(accounts);
        }
      },
    },
  });
}

// 单人和批量移动共用选人配置，由当前树或批量操作栏提供弹层上下文。
export function selectMoveTarget(accountIds, openDialogSelectUser, dispatch, onSelect) {
  return openDialogSelectUser({
    fromAdmin: true,
    listTitle: (
      <Flex align="center" gap={6}>
        {_l('选择新上级')}
        <Tooltip title={_l('被移动成员及其全部下属将一起移动')} placement="top" trigger={['hover', 'focus']}>
          <Icon icon="info_outline" className="Font14 textTertiary" tabIndex={0} />
        </Tooltip>
      </Flex>
    ),
    SelectUserSettings: {
      projectId: Config.projectId,
      filterAll: true,
      filterFriend: true,
      filterOthers: true,
      filterOtherProject: true,
      filterResigned: false,
      hideResignedTab: true,
      filterAccountIds: accountIds,
      unique: true,
      showTabs: ['structureUsers'],
      extraTabs: [
        {
          id: 'structureUsers',
          name: _l('移动至'),
          type: 4,
          page: true,
          fixedOptions: [{ accountId: '', fullname: _l('汇报关系顶层（无上级）') }],
          actions: {
            getUsers: ({ keywords, pageIndex, pageSize }) =>
              structureController.getMoveStructureTargetCandidates({
                projectId: Config.projectId,
                accountIds,
                keywords,
                pageIndex,
                pageSize,
              }),
          },
        },
      ],
      callback: users => {
        const targetParentId = users[0].accountId;
        return onSelect ? onSelect(targetParentId) : dispatch(moveStructure({ accountIds, targetParentId }));
      },
    },
  });
}
