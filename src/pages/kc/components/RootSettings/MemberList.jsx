import React from 'react';
import cx from 'classnames';
import { ScrollView, UserHead } from 'ming-ui';
import { Dropdown, Flex } from 'ming-ui/antd-components';

const MEMBER_SCROLL_OPTIONS = { overflow: { x: 'hidden', y: 'scroll' } };

export const getMemberKey = member => String(member.accountId || member.account || '').toLowerCase();

export function getPermissionOptions() {
  return [
    { key: '2', label: _l('管理员'), description: _l('可管理共享成员，管理文件') },
    { key: '3', label: _l('可编辑'), description: _l('可添加共享者，添加修改文件') },
    { key: '4', label: _l('只读'), description: _l('可查看和下载允许下载的文件') },
  ];
}

export default function MemberList({ root, isEdit, pending, onPermission, onApprove, onRemove, onTransfer, onInvite }) {
  const canManage = root.permission === 1 || root.permission === 2;
  const options = getPermissionOptions();
  return (
    <ScrollView className="memberScroll" options={MEMBER_SCROLL_OPTIONS}>
      <ul className="memberList">
        {root.members.map(member => {
          const isSelf = member.accountId === md.global.Account.accountId;
          const isOwner = member.permission === 1;
          const isPending = !!pending.save || !!pending.transfer || !!pending[`member:${getMemberKey(member)}`];
          const canChange = canManage && !isOwner && !member.roleName && !member.apkName;
          const canRemove =
            !member.roleName &&
            !isOwner &&
            (isSelf || root.permission === 1 || (root.permission === 2 && member.permission !== 2));
          const needsApproval = member.memberStatus === 2;
          const permissionText = isOwner
            ? _l('拥有者')
            : needsApproval && member.permission !== 2
              ? _l('待审核')
              : options.find(item => Number(item.key) === member.permission)?.label;
          const menu = {
            selectedKeys: needsApproval ? [] : [String(member.permission)],
            items: needsApproval
              ? [
                  { key: 'approve', label: _l('允许') },
                  { key: 'reject', label: _l('拒绝') },
                ]
              : options.map(item => ({
                  key: item.key,
                  label: (
                    <Flex vertical gap={4}>
                      <span>{item.label}</span>
                      <span className="Font12 textSecondary">{item.description}</span>
                    </Flex>
                  ),
                })),
            onClick: ({ key }) => {
              if (key === 'approve') onApprove(member);
              else if (key === 'reject') onRemove(member, true);
              else if (Number(key) !== member.permission) onPermission(member, Number(key));
            },
          };
          return (
            <li className="memberItem" key={getMemberKey(member)}>
              <span className="imgMemberBox">
                <UserHead user={{ userHead: member.avatar, accountId: member.accountId }} size={28} />
              </span>
              <span className="memberName">
                <span className="added" title={member.fullname}>
                  {member.fullname}
                </span>
                {member.inviterAccountId && needsApproval && (
                  <span className="inviter" title={member.inviterFullName}>
                    {_l('%0 邀请', member.inviterFullName)}
                  </span>
                )}
              </span>
              <span className="permission">
                <Dropdown trigger={['click']} disabled={!canChange || isPending} menu={menu}>
                  <button
                    type="button"
                    className={cx('permissionTrigger', { owner: isOwner })}
                    disabled={!canChange || isPending}
                  >
                    {permissionText}
                    {canChange && <i className="icon-arrow-down-border" />}
                  </button>
                </Dropdown>
              </span>
              <span className="memberActions">
                {!member.roleName && isOwner && isSelf && isEdit && (
                  <button type="button" className="rootTrust" disabled={!!pending.transfer} onClick={onTransfer}>
                    {_l('托付文件夹')}
                  </button>
                )}
                {canRemove && !isSelf && member.accountStatus === 3 && isEdit && (
                  <button type="button" className="toInvite" disabled={isPending} onClick={() => onInvite(member)}>
                    {_l('重新邀请')}
                  </button>
                )}
                {canRemove && (
                  <button type="button" className="remove" disabled={isPending} onClick={() => onRemove(member)}>
                    {isSelf ? _l('退出') : _l('移除')}
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </ScrollView>
  );
}
