import React, { useState } from 'react';
import moment from 'moment';
import { UserCard } from 'ming-ui';
import { DatePicker, Input, Select } from 'ming-ui/antd-components';
import { UserSelectPopover } from 'ming-ui/functions/quickSelectUser';
import UploadFiles from 'src/components/UploadFiles';
import { getTaskUser, getUniqueTaskUsers, TASK_TIME_FORMAT } from './taskForm';
import TaskLocationSelect from './TaskLocationSelect';

const TASK_TIME_SHOW_TIME = {
  defaultOpenValue: [moment('09:00', 'HH:mm'), moment('18:00', 'HH:mm')],
  format: 'HH',
  hideDisabledOptions: true,
};
const DESCRIPTION_AUTO_SIZE = { minRows: 1, maxRows: 3 };

export default function CreateTaskContent({
  value,
  defaultShowDescription = false,
  onChange,
  onSubmit,
  titleInputRef,
  stageOptions,
  stage,
}) {
  const { charge, members, taskName, description, dateRange, projectId, folderId } = value;
  const [showMembers, setShowMembers] = useState(false);
  const [showDate, setShowDate] = useState(false);
  const [showDescription, setShowDescription] = useState(defaultShowDescription);
  const showStage = stageOptions.length > 1 || (stageOptions.length === 1 && stageOptions[0].label !== _l('进行中'));
  const validProjectId = (md.global.Account.projects || []).some(project => project.projectId === projectId)
    ? projectId
    : '';

  const handleChargeSelect = users => {
    const nextCharge = getTaskUser(users[0]);
    if (!nextCharge || nextCharge.accountId === charge.accountId) return;
    onChange(current => ({
      charge: nextCharge,
      members: getUniqueTaskUsers(
        current.charge.accountId === 'user-undefined' ? current.members : [current.charge, ...current.members],
        nextCharge.accountId,
      ),
    }));
  };

  const handleMemberSelect = users => {
    onChange(current => ({
      members: getUniqueTaskUsers([...current.members, ...(users || [])], current.charge.accountId),
    }));
    setShowMembers(true);
  };

  const handleDateChange = nextDates => {
    if (nextDates) {
      const [start, end] = nextDates;
      if (!start || !end) return;
      if (!end.isAfter(start, 'hour')) {
        alert(_l('结束时间不能早于或等于开始时间'), 2);
        return;
      }
    }

    onChange({ dateRange: nextDates });
  };

  const chargeSelectProps = {
    sourceId: folderId,
    projectId,
    includeUndefinedAndMySelf: true,
    selectedAccountIds: [charge.accountId],
    showMoreInvite: false,
    SelectUserSettings: {
      callback: handleChargeSelect,
      projectId: validProjectId,
      selectedAccountIds: [charge.accountId],
      unique: true,
    },
    onSelect: handleChargeSelect,
  };
  const memberAccountIds = [charge, ...members].map(user => user.accountId);
  const memberSelectProps = {
    sourceId: '',
    projectId,
    selectedAccountIds: memberAccountIds,
    SelectUserSettings: {
      callback: handleMemberSelect,
      projectId: validProjectId,
      selectedAccountIds: memberAccountIds,
    },
    onSelect: handleMemberSelect,
  };

  const renderMember = member => (
    <span className="imgMemberBox" data-id={member.accountId} key={member.accountId}>
      <UserCard sourceId={member.accountId} disabled={member.accountId === 'user-undefined'}>
        <span>
          <span
            className="removeTaskMember circle"
            onClick={() =>
              onChange(current => ({ members: current.members.filter(user => user.accountId !== member.accountId) }))
            }
          >
            <i className="icon-delete Icon" />
          </span>
          <img
            alt={member.fullname || _l('任务参与者头像')}
            className="createTaskMember circle imgWidth"
            data-id={member.accountId}
            src={member.avatar}
          />
        </span>
      </UserCard>
    </span>
  );

  return (
    <div className="createTaskForm">
      <TaskLocationSelect value={value} onChange={onChange} />
      <div className="createTaskFormRow boxSizing Font14 createTaskTitle">
        <div className="createTaskLabel">{_l('名称')}</div>
        <Input
          autoFocus
          className="w100"
          ref={titleInputRef}
          maxLength={100}
          placeholder={_l('请输入任务名称')}
          spellCheck={false}
          value={taskName}
          onChange={event => onChange({ taskName: event.target.value })}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onSubmit();
            }
          }}
        />
      </div>
      <div className="createTaskFormRow boxSizing Font14 taskUpdateChargeMain">
        <div className="createTaskLabel">{_l('负责人')}</div>
        <div className="createTaskAvatarControl">
          <UserCard sourceId={charge.accountId} disabled={charge.accountId === 'user-undefined'}>
            <span className="circle" data-id={charge.accountId} id="taskUserBox">
              <img alt={_l('负责人头像')} className="imgWidth" src={charge.avatar} />
            </span>
          </UserCard>
          <UserSelectPopover {...chargeSelectProps}>
            <span className="taskUpdateCharge icon-task-folder-charge pointer colorPrimary" />
          </UserSelectPopover>
        </div>
      </div>
      <div className={`createTaskFormRow boxSizing Font14 ${showMembers ? '' : 'Hidden'}`} id="taskMembersBox">
        <div className="createTaskLabel">{_l('任务参与者')}</div>
        <span className="createTaskAddMemberBox">
          {members.map(renderMember)}
          <UserSelectPopover {...memberSelectProps}>
            <i className="icon-task-add-member-circle createTaskAddMember colorPrimary" />
          </UserSelectPopover>
        </span>
      </div>
      <div className={`createTaskFormRow boxSizing Font14 ${showDate ? '' : 'Hidden'}`} id="createTaskDate">
        <div className="createTaskLabel">{_l('起止时间')}</div>
        <DatePicker.RangePicker
          allowClear
          className="w100"
          format={TASK_TIME_FORMAT}
          inputReadOnly
          needConfirm
          placeholder={[_l('开始时间'), _l('结束时间')]}
          showNow={false}
          showTime={TASK_TIME_SHOW_TIME}
          value={dateRange}
          onChange={handleDateChange}
        />
      </div>
      <div className={`createTaskFormRow boxSizing Font14 ${showStage ? '' : 'Hidden'}`} id="createTaskStage">
        <div className="createTaskLabel">{_l('看板')}</div>
        <div className="createTaskControl">
          <Select
            className="w100"
            options={stageOptions}
            value={stage?.value}
            onChange={stageId => onChange({ stageId })}
          />
        </div>
      </div>
      <div className={`createTaskFormRow boxSizing Font14 ${showDescription ? '' : 'Hidden'}`} id="createTaskDesc">
        <div className="createTaskLabel">{_l('描述和附件')}</div>
        <div className="createTaskControl">
          <Input.TextArea
            autoSize={DESCRIPTION_AUTO_SIZE}
            placeholder={_l('填写描述…')}
            spellCheck={false}
            value={description}
            onChange={event => onChange({ description: event.target.value })}
          />
          <UploadFiles
            canAddLink
            kcAttachmentData={value.kcAttachmentData}
            temporaryData={value.attachmentData}
            onKcAttachmentDataUpdate={kcAttachmentData => onChange({ kcAttachmentData })}
            onTemporaryDataUpdate={attachmentData => onChange({ attachmentData })}
            onUploadComplete={isAttachComplete => onChange({ isAttachComplete })}
          />
        </div>
      </div>
      <div className="boxSizing taskTabs Font14" id="taskTabs">
        {!showMembers && (
          <span className="borderColorPrimary colorPrimary" onClick={() => setShowMembers(true)}>
            {_l('任务参与者')}
          </span>
        )}
        {!showDate && (
          <span className="borderColorPrimary colorPrimary" onClick={() => setShowDate(true)}>
            {_l('设置时间')}
          </span>
        )}
        {!showDescription && (
          <span className="borderColorPrimary colorPrimary" onClick={() => setShowDescription(true)}>
            {_l('描述和附件')}
          </span>
        )}
      </div>
    </div>
  );
}
