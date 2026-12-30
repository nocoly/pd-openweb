import React, { Component, createRef } from 'react';
import cx from 'classnames';
import { Input, Modal, Select } from 'ming-ui/antd-components';
import { useDialogSelectUser } from 'ming-ui/functions/dialogSelectUser';
import { UserSelectPopover } from 'ming-ui/functions/quickSelectUser';
import kcAjax from 'src/api/kc';
import { useExpireDialogAsync } from 'src/components/upgradeVersion';
import { existAccountHint } from 'src/utils/services/inviteCommon';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import MemberList, { getMemberKey } from './MemberList';
import './style.less';

function getInitialProject(settings, root) {
  if (settings.isEdit) return root.project;
  const projects = md.global.Account.projects;
  const specified = projects.find(project => project.projectId === settings.projectId);
  if (specified) return specified;
  if (projects.length === 1 && projects[0].licenseType !== 0) return projects[0];
  const previousId = localStorage.getItem('createRoot.projectId');
  return projects.find(project => project.projectId === previousId && project.licenseType !== 0) || null;
}

function RootSettingsContent({ formRef, ...props }) {
  const [modal, contextHolder] = Modal.useModal();
  const { open: openExpireDialog, holder: expireHolder } = useExpireDialogAsync();
  const { open: openSelectUser, holder: selectUserHolder } = useDialogSelectUser();
  return (
    <>
      {contextHolder}
      {expireHolder}
      {selectUserHolder}
      <RootSettingsForm
        {...props}
        ref={formRef}
        openConfirm={modal.confirm}
        openExpireDialog={openExpireDialog}
        openSelectUser={openSelectUser}
      />
    </>
  );
}

export class RootSettingsForm extends Component {
  constructor(props) {
    super(props);
    this.state = { root: props.root, name: props.root.name || '', invalidName: false, selectOpen: false, pending: {} };
    this.nameInput = createRef();
    this.requests = new Map();
    this.projectVersion = 0;
  }

  componentDidMount() {
    this.nameInput.current?.focus({ cursor: 'all' });
  }

  componentWillUnmount() {
    this.unmounted = true;
    this.projectVersion += 1;
  }

  // 同一成员的写操作串行，其他成员仍可操作；请求结束后统一释放状态。
  run = (key, request, onSuccess, message = _l('操作失败，请稍后重试')) => {
    if (this.requests.has(key)) return this.requests.get(key);
    this.setState(prev => ({ pending: { ...prev.pending, [key]: true } }));
    const task = Promise.resolve()
      .then(request)
      .then(result => {
        if (!result) throw new Error();
        if (!this.unmounted) onSuccess?.(result);
        return true;
      })
      .catch(error => {
        if (!this.unmounted) alertIfNotUnauthorized(error, message, 3);
        return false;
      })
      .finally(() => {
        this.requests.delete(key);
        if (!this.unmounted) this.setState(prev => ({ pending: { ...prev.pending, [key]: false } }));
      });
    this.requests.set(key, task);
    return task;
  };

  notifyChange = root => {
    this.props.settings.resolve(root);
    this.props.settings.onChange?.(root);
  };

  updateRoot = (patch, notify = this.props.settings.isEdit, afterUpdate) => {
    this.setState(
      prev => ({ root: { ...prev.root, ...(typeof patch === 'function' ? patch(prev.root) : patch) } }),
      () => {
        if (notify) this.notifyChange(this.state.root);
        afterUpdate?.();
      },
    );
  };

  updateMember = (member, patch) => {
    this.updateRoot(root => ({
      members: root.members.map(item => (getMemberKey(item) === getMemberKey(member) ? { ...item, ...patch } : item)),
    }));
  };

  verifyName = () => {
    const name = this.state.name.trim();

    if (!name) {
      this.setState({ name: '', invalidName: true });
      this.nameInput.current?.focus();
      return false;
    }

    if (name.length > 255) {
      alert(_l('文件名称过长,请保持名称在255个字符以内'), 3);
      return false;
    }

    const illegalChars = /[/\\:*?"<>|]/g;

    if (illegalChars.test(name)) {
      alert(_l('名称不能包含以下字符：\\ / : * ? " < > | #'), 3);
      this.setState({ name: name.replace(illegalChars, '') || this.state.root.name || '' });
      this.nameInput.current?.focus({ cursor: 'all' });
      return false;
    }

    return true;
  };

  submit = () => {
    if (!this.verifyName()) return false;
    const { root, name } = this.state;
    const projectId = root.project?.projectId || '';
    const members = root.members
      .filter(member => member.accountId)
      .map(member => ({
        accountId: member.accountId,
        permission: member.permission || 3,
        status: 1,
        inviterAccountId: md.global.Account.accountId,
      }));
    const invitedMembers = root.members
      .filter(member => !member.accountId)
      .map(member => ({
        account: member.account,
        fullname: (member.fullname || '').trim(),
        permission: member.permission || 3,
      }));
    return this.run(
      'save',
      () =>
        kcAjax.addRoot({
          name: name.trim(),
          projectId,
          members,
          star: root.isStared,
          invitedMembers,
          appId: this.props.settings.appId,
        }),
      result => {
        if (projectId) safeLocalStorageSetItem('createRoot.projectId', projectId);
        this.props.settings.resolve(result);
      },
      _l('创建失败，请稍后再试'),
    ).then(success => {
      if (!success) throw new Error('Failed to create folder');
    });
  };

  rename = () => {
    const name = this.state.name.trim();
    if (!this.props.settings.isEdit || name === this.state.root.name || !this.verifyName()) return;
    return this.run(
      'name',
      () => kcAjax.updateRootName({ id: this.state.root.id, name }),
      () => {
        this.updateRoot({ name });
        alert(_l('操作成功'));
      },
    );
  };

  toggleStar = () => {
    const star = !this.state.root.isStared;

    if (!this.props.settings.isEdit) {
      this.updateRoot({ isStared: star });
      return;
    }

    return this.run(
      'star',
      () => kcAjax.starRoot({ id: this.state.root.id, star }),
      () => {
        this.updateRoot({ isStared: star, staredTime: star ? new Date().toISOString() : null });
        alert(_l('操作成功'));
      },
    );
  };

  changeProject = async projectId => {
    const version = ++this.projectVersion;
    this.setState({ selectOpen: false });
    try {
      await this.props.openExpireDialog(projectId);
      if (this.unmounted || version !== this.projectVersion) return;
      const project = md.global.Account.projects.find(item => item.projectId === projectId) || null;
      this.updateRoot({ project }, false);
      if (this.state.root.members.some(member => member.accountId !== md.global.Account.accountId)) {
        this.props.openConfirm({
          title: _l('归属变更'),
          content: _l('您变更了文件夹的归属,要清空成员列表吗?'),
          okText: _l('清空成员'),
          cancelText: _l('保留'),
          onOk: () => {
            if (this.unmounted || version !== this.projectVersion) return;
            this.updateRoot(
              root => ({ members: root.members.filter(member => member.accountId === md.global.Account.accountId) }),
              false,
            );
          },
        });
      }
    } catch {
      // 到期提醒取消时保留原归属。
    }
  };

  changePermission = (member, permission) => {
    if (!this.props.settings.isEdit) {
      this.updateMember(member, { permission });
      return;
    }

    return this.run(
      `member:${getMemberKey(member)}`,
      () =>
        kcAjax.updateMemberPermission({
          id: this.state.root.id,
          memberId: member.accountId,
          permission,
        }),
      () => {
        const isSelf = member.accountId === md.global.Account.accountId;
        this.updateRoot(
          root => ({
            members: root.members.map(item =>
              getMemberKey(item) === getMemberKey(member) ? { ...item, permission } : item,
            ),
            ...(isSelf ? { permission } : {}),
          }),
          true,
          isSelf ? this.props.close : undefined,
        );
        alert(_l('操作成功'));
      },
    );
  };

  approveMember = member =>
    this.run(
      `member:${getMemberKey(member)}`,
      () =>
        kcAjax.updateMemberStatus({
          id: this.state.root.id,
          memberId: member.accountId,
          memberStatus: 1,
        }),
      () => {
        this.updateMember(member, { memberStatus: 1 });
        alert(_l('操作成功'));
      },
    );

  removeMember = (member, rejectInvite = false) => {
    const remove = () =>
      this.updateRoot(root => ({ members: root.members.filter(item => getMemberKey(item) !== getMemberKey(member)) }));
    if (!this.props.settings.isEdit) return remove();
    const isSelf = member.accountId === md.global.Account.accountId;
    this.props.openConfirm({
      title: <span className="textError">{_l('操作提示')}</span>,
      content: rejectInvite
        ? _l('拒绝后将移除该用户')
        : isSelf
          ? _l('是否确定退出该共享文件夹?')
          : _l('是否确定移除该成员'),
      onOk: () =>
        this.run(
          `member:${getMemberKey(member)}`,
          async () => {
            const result = await kcAjax.removeRootMember({ id: this.state.root.id, memberId: member.accountId });
            if (!result?.result) throw new Error();
            return result;
          },
          () => {
            if (isSelf) {
              this.notifyChange(null);
              this.props.close();
            } else remove();
          },
        ).then(success => {
          if (!success) throw new Error('Failed to remove member');
        }),
    });
  };

  resendInvite = member =>
    this.run(
      `member:${getMemberKey(member)}`,
      () =>
        kcAjax.resendInvite({
          id: this.state.root.id,
          memberId: member.accountId,
        }),
      () => alert(_l('邀请成功')),
      _l('邀请失败, 请勿多次发送邀请'),
    );

  transfer = () => {
    this.props.openSelectUser({
      title: _l('请选择同事'),
      showMoreInvite: false,
      SelectUserSettings: {
        unique: true,
        projectId: this.state.root.project?.projectId || '',
        filterAccountIds: [md.global.Account.accountId],
        callback: users => {
          const newOwner = users?.[0];

          if (!newOwner) {
            alert(_l('请选择托付用户'), 2);
            return;
          }

          return this.run(
            'transfer',
            () => kcAjax.updateRootOwner({ id: this.state.root.id, memberId: newOwner.accountId }),
            result => {
              if (!result.member?.accountId) throw new Error();
              this.updateRoot(root => {
                const existing = root.members.find(member => getMemberKey(member) === getMemberKey(newOwner));
                const owner = {
                  ...newOwner,
                  accountStatus: 1,
                  memberStatus: 1,
                  inviterAccountId: md.global.Account.accountId,
                  inviterFullName: md.global.Account.fullname,
                  ...existing,
                  permission: 1,
                };
                const members = [
                  owner,
                  result.member,
                  ...root.members.filter(
                    member =>
                      getMemberKey(member) !== getMemberKey(owner) &&
                      getMemberKey(member) !== getMemberKey(result.member),
                  ),
                ];
                return { members, permission: result.member.permission };
              });
              alert(_l('托付成功'));
            },
            this.state.root.project?.projectId
              ? _l('操作失败, 只能托付给本组织的成员')
              : _l('操作失败，只能托付给好友或同事'),
          );
        },
      },
    });
  };

  addMembers = users => {
    if (!Array.isArray(users) || !users.length) return;
    const exists = new Set(this.state.root.members.map(getMemberKey));
    const duplicates = [];
    const additions = users.filter(user => {
      if (!user || !getMemberKey(user)) return false;
      const key = getMemberKey(user);

      if (exists.has(key)) {
        duplicates.push(user);
        return false;
      }

      exists.add(key);
      return true;
    });

    if (!additions.length) {
      alert(_l('您邀请的用户已在共享文件夹中'), 3);
      return;
    }

    if (!this.props.settings.isEdit) {
      const members = additions.map(user => ({
        ...user,
        accountStatus: user.accountId ? 1 : 3,
        memberStatus: 1,
        permission: 3,
        inviterAccountId: md.global.Account.accountId,
        inviterFullName: md.global.Account.fullname,
      }));
      this.updateRoot(root => ({
        members: [
          ...root.members,
          ...members.filter(member => !root.members.some(item => getMemberKey(item) === getMemberKey(member))),
        ],
      }));
      if (duplicates.length)
        alert(_l('%0已存在列表中', duplicates.map(user => user.fullname || user.account).join(',')));
      return;
    }

    return this.run(
      'addMembers',
      () =>
        kcAjax.addRootMembers({
          id: this.state.root.id,
          memberIds: additions.filter(user => user.accountId).map(user => user.accountId),
          inviteAccount: Object.fromEntries(
            additions.filter(user => !user.accountId && user.account).map(user => [user.account, user.fullname]),
          ),
        }),
      result => {
        if (!result.successMembers?.length && !result.existAccountInfos?.length && !result.successAccountInfos?.length)
          throw new Error();
        if (result.successMembers?.length) {
          this.updateRoot(root => ({
            members: [
              ...root.members,
              ...result.successMembers.filter(
                member => !root.members.some(item => getMemberKey(item) === getMemberKey(member)),
              ),
            ],
          }));
        }

        existAccountHint({
          results: [
            {
              accountInfos: result.successAccountInfos,
              existAccountInfos: result.existAccountInfos,
              failedAccountInfos: result.failedAccountInfos,
              limitAccountInfos: result.limitAccountInfos,
            },
          ],
        });
      },
      _l('邀请失败，请稍后重试'),
    );
  };

  render() {
    const { root, name, invalidName, pending, selectOpen } = this.state;
    const { settings } = this.props;
    const canManage = root.permission === 1 || root.permission === 2;
    const projectId = root.project?.projectId || '';
    const projectLocked = settings.isEdit || !!settings.projectId;
    const projects = md.global.Account.projects;
    const projectOptions =
      root.project && !projects.some(project => project.projectId === projectId)
        ? [...projects, root.project]
        : projects;
    const selectedAccountIds = root.members.filter(member => member.accountId).map(member => member.accountId);
    return (
      <div className="folderContent">
        {/\/apps\/kc/.test(location.pathname) && root.appName && (
          <div className="relatedToApp">
            <i className="icon-info Font16" />
            <span>{_l('此共享文件夹已被"%0"应用关联', root.appName)}</span>
          </div>
        )}
        <div className="folderName">
          <span className="folderNameText">{_l('文件夹名称')}</span>
          <Input
            ref={this.nameInput}
            className="txtFolderName"
            value={name}
            maxLength={256}
            readOnly={!canManage || !!pending.name || !!pending.save}
            status={invalidName ? 'error' : undefined}
            placeholder={_l('请输入文件夹名称')}
            onChange={event => this.setState({ name: event.target.value, invalidName: false })}
            onBlur={this.rename}
            onPressEnter={() => {
              if (settings.isEdit) this.rename();
              else {
                const task = this.submit();
                if (task) task.then(this.props.close).catch(() => {});
              }
            }}
          />
          <button
            type="button"
            aria-label={_l('标星')}
            disabled={!!pending.star || !!pending.save}
            className={cx('addFolderStar', root.isStared ? 'icon-task-star' : 'icon-star-hollow')}
            onClick={this.toggleStar}
          />
        </div>
        {!!md.global.Account.projects.length && (
          <div className="attribute">
            <span className="title">{_l('文件夹归属')}</span>
            <Select
              className="projectSelect"
              value={projectId}
              disabled={projectLocked || !!pending.save}
              options={[
                { value: '', label: _l('个人') },
                ...projectOptions.map(project => ({
                  value: project.projectId,
                  label: project.companyName,
                })),
              ]}
              onChange={this.changeProject}
              onOpenChange={open => {
                if (open) this.setState({ selectOpen: false });
              }}
            />
          </div>
        )}
        <div className="folderMembers">
          <div className="folderMemberBox">
            {root.permission !== 4 && (
              <UserSelectPopover
                open={selectOpen && !pending.addMembers && !pending.save}
                onOpenChange={open => this.setState({ selectOpen: open })}
                sourceId={settings.isEdit ? root.id : ''}
                fromType="KC"
                showMoreInvite
                projectId={projectId}
                selectedAccountIds={selectedAccountIds}
                selectCb={this.addMembers}
                SelectUserSettings={{ projectId, selectedAccountIds, callback: this.addMembers }}
              >
                <button
                  type="button"
                  className="addFriends colorPrimary"
                  disabled={!!pending.addMembers || !!pending.save}
                >
                  <i className="icon-add addMemberIcon" />
                  <span>{_l('添加协作者')}</span>
                </button>
              </UserSelectPopover>
            )}
            <MemberList
              root={root}
              isEdit={settings.isEdit}
              pending={pending}
              onPermission={this.changePermission}
              onApprove={this.approveMember}
              onRemove={this.removeMember}
              onTransfer={this.transfer}
              onInvite={this.resendInvite}
            />
          </div>
        </div>
      </div>
    );
  }
}

export default function openRootSettings(params) {
  return new Promise((resolve, reject) => {
    const settings = { isEdit: false, id: '', isStared: false, name: '', members: [], resolve, reject, ...params };
    const request = settings.isEdit
      ? kcAjax.getRootDetail({ id: settings.id })
      : Promise.resolve({
          members: settings.members,
          isStared: settings.isStared,
          name: settings.name,
          project: null,
          permission: 1,
        });
    request
      .then(data => {
        if (!data) throw new Error(_l('共享文件夹不存在或已被删除'));
        const members = [...data.members].sort(
          (a, b) => (a.memberStatus === 2 ? 0 : 1) - (b.memberStatus === 2 ? 0 : 1) || a.permission - b.permission,
        );
        const root = { ...data, members, project: getInitialProject(settings, data) };
        let form;
        const modal = settings.openConfirm({
          wrapClassName: 'createFolderBox kcDialogBox kcRootSettings',
          width: 560,
          title: settings.isEdit ? _l('编辑文件夹') : _l('创建文件夹'),
          content: (
            <RootSettingsContent
              root={root}
              settings={settings}
              formRef={instance => {
                form = instance;
              }}
              close={() => modal.destroy()}
            />
          ),
          okText: _l('创建'),
          cancelText: _l('取消'),
          footer: settings.isEdit ? null : undefined,
          onOk: () => (form ? form.submit() : false),
        });
      })
      .catch(settings.reject);
  });
}
