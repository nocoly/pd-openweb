import React, { useState } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon, ScrollView, UserHead } from 'ming-ui';
import { Button, Dropdown, Flex, Radio } from 'ming-ui/antd-components';
import { useDialogSelectDept } from 'ming-ui/functions/dialogSelectDept';
import { useDialogSelectOrgRole } from 'ming-ui/functions/dialogSelectOrgRole';
import { useDialogSelectUser } from 'ming-ui/functions/dialogSelectUser';
import { formatProjectDate } from 'src/utils/services/projectDate';
import { ScopeContent } from '../components/ConfigLayout';
import { memberKey, normalizeMemberScope } from '../memberScope';

const MemberList = styled(Flex)`
  border: 1px solid var(--color-border-primary);
  border-radius: 3px;
  .head,
  .memberRow {
    flex-shrink: 0;
    padding-inline: 12px;
  }
  .head {
    height: 36px;
    font-size: 12px;
    color: var(--color-text-tertiary);
  }
  .memberRow {
    height: 48px;
  }
  .name {
    flex: 1;
    min-width: 0;
  }
  .type {
    width: 72px;
  }
  .date {
    width: 146px;
  }
  .creator {
    width: 90px;
  }
  .action {
    width: 34px;
  }
  .type,
  .date,
  .creator,
  .action {
    flex-shrink: 0;
  }
  .scopeIcon {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    flex-shrink: 0;
    color: var(--color-white);
    background: var(--color-primary);
    &.role {
      background: var(--color-warning);
    }
  }
  .removeItem {
    color: var(--color-text-disabled);
    &:not(:disabled):hover {
      color: var(--color-primary);
    }
  }
  .noDataContent {
    line-height: 100px;
    text-align: center;
    color: var(--color-text-disabled);
  }
`;

export default function UserAccessScope({ projectId, app, onSave, saving, onHasChangesChange }) {
  const [scopeType, setScopeType] = useState(app.scopeType);
  const [members, setMembers] = useState(() => normalizeMemberScope(app).members);
  const hasChanges = scopeType !== app.scopeType || _.xorBy(members, app.members, memberKey).length > 0;
  const { open: openSelectUser, holder: userHolder } = useDialogSelectUser();
  const { open: openSelectDept, holder: deptHolder } = useDialogSelectDept();
  const { open: openSelectRole, holder: roleHolder } = useDialogSelectOrgRole();

  const change = values => {
    if (saving) return;
    const next = normalizeMemberScope(values);
    setScopeType(next.scopeType);
    setMembers(next.members);
    onHasChangesChange(
      next.scopeType !== app.scopeType || _.xorBy(next.members, app.members, memberKey).length > 0,
      next,
    );
  };

  // 选择器只提供对象展示信息；添加时间和添加人保存后由服务端回填。
  const addMembers = (values, targetType) => {
    if (saving) return;
    try {
      change({
        scopeType,
        members: members.concat(
          values.map(item => ({
            targetType,
            id: targetType === 10 ? item.accountId : targetType === 20 ? item.departmentId : item.organizeId,
            name: targetType === 10 ? item.fullname : targetType === 20 ? item.departmentName : item.organizeName,
            avatar: targetType === 10 ? item.avatar : '',
          })),
        ),
      });
    } catch {
      alert(_l('所选范围包含无效对象，请重新选择'), 2);
    }
  };

  return (
    <ScopeContent gap={16}>
      {userHolder}
      {deptHolder}
      {roleHolder}
      <Flex vertical gap={12} className="flex minHeight0">
        <div className="Font16 Bold">{_l('允许授权的人员')}</div>
        <Flex align="center" justify="space-between" gap={8} className="scopeToolbar">
          <Radio.Group
            disabled={saving}
            options={[
              { value: 1, label: _l('全部人员') },
              { value: 2, label: _l('指定人员') },
            ]}
            value={scopeType}
            onChange={event => change({ scopeType: event.target.value, members })}
          />
          {scopeType === 2 && (
            <Dropdown
              disabled={saving}
              trigger={['click']}
              menu={{
                items: [
                  {
                    key: 'user',
                    label: _l('人员'),
                    onClick: () =>
                      openSelectUser({
                        fromAdmin: true,
                        showMoreInvite: false,
                        SelectUserSettings: {
                          projectId,
                          dataRange: 2,
                          filterAll: true,
                          filterFriend: true,
                          filterOtherProject: true,
                          filterResigned: true,
                          hideOftenUsers: true,
                          unique: false,
                          callback: values => addMembers(values, 10),
                        },
                      }),
                  },
                  {
                    key: 'department',
                    label: _l('部门'),
                    onClick: () =>
                      openSelectDept({
                        projectId,
                        unique: false,
                        fromAdmin: true,
                        includeProject: false,
                        allProject: false,
                        checkIncludeChilren: false,
                        showCurrentUserDept: false,
                        showCreateBtn: false,
                        selectFn: values => addMembers(values, 20),
                      }),
                  },
                  {
                    key: 'role',
                    label: _l('组织角色'),
                    onClick: () =>
                      openSelectRole({
                        projectId,
                        showCurrentOrgRole: false,
                        onSave: values => addMembers(values, 30),
                      }),
                  },
                ],
              }}
            >
              <Button type="link" disabled={saving} className="scopeAction" icon={<Icon icon="add" />}>
                {_l('添加')}
              </Button>
            </Dropdown>
          )}
        </Flex>
        {scopeType === 2 && members.some(item => item.targetType === 20) && (
          <div className="textSecondary Font12">{_l('部门范围包含所有子部门')}</div>
        )}
        {scopeType === 2 && (
          <MemberList vertical className="scopeList">
            <Flex align="center" className="head">
              <div className="name">{_l('名称')}</div>
              <div className="type">{_l('类型')}</div>
              <div className="date">{_l('添加时间')}</div>
              <div className="creator">{_l('添加人')}</div>
              <div className="action" />
            </Flex>
            {!members.length ? (
              <div className="noDataContent">{_l('暂无人员')}</div>
            ) : (
              <ScrollView className="flex minHeight0">
                {members.map(item => (
                  <Flex key={memberKey(item)} align="center" className="memberRow">
                    <Flex align="center" gap={8} className="name">
                      {item.targetType === 10 ? (
                        <UserHead
                          user={{ accountId: item.id, userHead: item.avatar }}
                          projectId={projectId}
                          size={24}
                        />
                      ) : (
                        <Flex
                          align="center"
                          justify="center"
                          className={cx('scopeIcon', { role: item.targetType === 30 })}
                        >
                          <Icon icon={item.targetType === 20 ? 'department' : 'user'} />
                        </Flex>
                      )}
                      <span className="overflow_ellipsis" title={item.name || item.id}>
                        {item.name || item.id}
                      </span>
                    </Flex>
                    <div className="type">
                      {item.targetType === 10 ? _l('人员') : item.targetType === 20 ? _l('部门') : _l('组织角色')}
                    </div>
                    <div className="date">
                      {formatProjectDate(item.createTime, projectId, { timeFormat: 'HH:mm:ss' }) || '—'}
                    </div>
                    <div className="creator ellipsis" title={item.createAccountName || item.createAccountId}>
                      {item.createAccountName || item.createAccountId || '—'}
                    </div>
                    <Button
                      type="link"
                      className="action scopeAction removeItem"
                      disabled={saving}
                      aria-label={_l('移除 %0', item.name || item.id)}
                      onClick={() =>
                        change({ scopeType, members: members.filter(member => memberKey(member) !== memberKey(item)) })
                      }
                    >
                      {_l('移除')}
                    </Button>
                  </Flex>
                ))}
              </ScrollView>
            )}
          </MemberList>
        )}
      </Flex>
      <Flex className="configActions">
        <Button
          type="primary"
          loading={saving}
          disabled={!hasChanges}
          onClick={() => !saving && hasChanges && onSave({ scopeType, members })}
        >
          {_l('保存')}
        </Button>
      </Flex>
    </ScopeContent>
  );
}
