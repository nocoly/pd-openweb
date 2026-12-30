import React, { useRef, useState } from 'react';
import cx from 'classnames';
import { Checkbox, Input, Modal, Tooltip } from 'ming-ui/antd-components';
import { useDialogSelectUser } from 'ming-ui/functions/dialogSelectUser';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import ajaxRequest from 'src/api/taskCenter';
import { errorMessage } from '../../../utils/utils';
import './less/copyTask.less';

function CopyTask({ visible, onClose, onCopied, name, taskId, folderID, projectId, chargeUser }) {
  const { open: openDialogSelectUser, holder: dialogSelectUserHolder } = useDialogSelectUser();
  const submittingRef = useRef(false);
  const [form, setForm] = useState(() => ({
    taskName: name,
    accountId: md.global.Account.accountId,
    avatar: md.global.Account.avatar,
    options: {
      folderID: !!folderID,
      checklist: true,
      taskDesc: true,
      chargeUser: false,
      taskAtts: true,
      members: false,
      tag: true,
      time: false,
      subTask: true,
      hasSubTasksChargeUser: false,
    },
  }));

  const getOptionProps = (key, disabled = false) => ({
    className: 'Font13',
    checked: form.options[key],
    disabled,
    onChange: event => {
      if (disabled) return;
      const { checked } = event.target;
      setForm(current => ({
        ...current,
        options: {
          ...current.options,
          [key]: checked,
          ...(key === 'subTask' ? { hasSubTasksChargeUser: false } : {}),
        },
      }));
    },
  });

  const selectChargeUser = () => {
    openDialogSelectUser({
      sourceId: taskId,
      title: _l('选择负责人'),
      showMoreInvite: false,
      fromType: 2,
      SelectUserSettings: {
        includeUndefinedAndMySelf: true,
        selectedAccountIds: [form.accountId],
        projectId,
        unique: true,
        callback: users => {
          if (!users.length) return;
          setForm(current => ({ ...current, accountId: users[0].accountId, avatar: users[0].avatar }));
        },
      },
    });
  };

  const submit = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;

    const request = ajaxRequest
      .duplicateTask({
        ...form.options,
        taskID: taskId,
        taskName: form.taskName,
        chargeUser: form.options.chargeUser ? chargeUser : form.accountId,
      })
      .then(source => {
        if (source.status) {
          alert(_l('复制成功'));
          onCopied?.();
        } else {
          errorMessage(source.error);
        }
      })
      .finally(() => {
        submittingRef.current = false;
      });

    onClose();
    return request;
  };

  return (
    <Modal
      open={visible}
      mask={{ closable: true }}
      keyboard
      onCancel={onClose}
      className="copyTask"
      width={560}
      title={_l('复制任务')}
      okText={_l('保存并复制')}
      onOk={submit}
    >
      {dialogSelectUserHolder}
      <div className="copyDesc">{_l('通过复制任务，您可以将日常的任务计划快速复用')}</div>
      <div className="copyTitleBox">
        <div className="copyTitle">{_l('任务标题')}</div>
        <Input
          id="copyTaskName"
          value={form.taskName}
          onChange={event => setForm(current => ({ ...current, taskName: event.target.value }))}
        />
      </div>
      <div id="copyOperation">
        <div className="copyTitle">{_l('同步复制')}</div>
        <ul>
          <li>
            <Checkbox {...getOptionProps('folderID', !folderID)} id="copyFolderID">
              {_l('所属项目')}
            </Checkbox>
          </li>
          <li>
            <Checkbox {...getOptionProps('checklist')} id="copyChecklist">
              {_l('清单')}
            </Checkbox>
          </li>
          <li>
            <Checkbox {...getOptionProps('taskDesc')} id="copyTaskDesc">
              {_l('描述')}
            </Checkbox>
          </li>
          <li>
            <Checkbox {...getOptionProps('chargeUser')} id="copyChargeUser">
              {_l('负责人')}
            </Checkbox>
            <div className={cx('chargeUserBox', { Hidden: form.options.chargeUser })}>
              <img src={form.avatar} className="circle chargeAvatar" />
              <i className="icon-task-folder-charge pointer" id="chargeUserBtn" onClick={selectChargeUser} />
            </div>
          </li>
          <li>
            <Checkbox {...getOptionProps('taskAtts')} id="copyTaskAtts">
              {_l('附件')}
            </Checkbox>
          </li>
          <li>
            <Checkbox {...getOptionProps('members')} id="copyMembers">
              {_l('任务参与者')}
            </Checkbox>
          </li>
          <li>
            <Checkbox {...getOptionProps('tag')} id="copyCategory">
              {_l('标签')}
            </Checkbox>
          </li>
          <li>
            <Checkbox {...getOptionProps('time')} id="copyDeadline">
              {_l('计划起止时间')}
            </Checkbox>
          </li>
        </ul>

        <hr />

        <ul>
          <li>
            <Checkbox {...getOptionProps('subTask')} id="copySubTask">
              {_l('子任务')}
              <Tooltip title={_l('子任务将包含以上所选的复制内容')}>
                <span className="mLeft5 copyTip">
                  <i className="icon-info" />
                </span>
              </Tooltip>
            </Checkbox>
          </li>
          <li>
            <Checkbox {...getOptionProps('hasSubTasksChargeUser', !form.options.subTask)} id="hasSubTasksChargeUser">
              {_l('子任务负责人')}
            </Checkbox>
          </li>
        </ul>
      </div>
    </Modal>
  );
}

export function useCopyTaskModal() {
  return useFunctionWrapComponent(CopyTask);
}
