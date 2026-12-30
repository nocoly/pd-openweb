import React, { useEffect, useRef, useState } from 'react';
import _ from 'lodash';
import moment from 'moment';
import { UserCard } from 'ming-ui';
import { Checkbox, DatePicker, Input, InputNumber, Select, Tooltip } from 'ming-ui/antd-components';
import { UserSelectPopover } from 'ming-ui/functions/quickSelectUser';
import ajaxRequest from 'src/api/calendar';
import UploadFiles from 'src/components/UploadFiles';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { DATE_FORMAT, DATE_TIME_FORMAT, getRepeatSummary } from './calendarDate';
import {
  CALENDAR_CATEGORY_COLORS,
  getCalendarUserKey,
  getDefaultCalendarCategory,
  getUniqueCalendarUsers,
} from './calendarForm';
import RepeatCalendarModal from './RepeatCalendarModal';
import getTimezoneOptions from './timezone';

const DATE_TIME_CONFIG = { format: 'HH:mm' };
const DESCRIPTION_SIZE = { minRows: 1, maxRows: 3 };
const EMPTY_BUSY_MEMBERS = {};
const getRemindOptions = () => [
  { label: _l('分钟'), value: '1' },
  { label: _l('小时'), value: '2' },
  { label: _l('天'), value: '3' },
  { label: _l('无'), value: '0' },
];

const getCategoryLabel = category => (
  <span className="calendarCategoryOption flexRow alignItemsCenter minWidth0">
    <i className={`calendarCategoryColor ${category.colorClass}`} />
    <span className="ellipsis">{category.name}</span>
  </span>
);

function useBusyMembers(members, start, end) {
  const [result, setResult] = useState(null);
  const hasProjects = !!md.global.Account.projects.length;

  useEffect(() => {
    if (!hasProjects || !members.length) return;

    let cancelled = false;
    Promise.all(
      members
        .filter(member => member.accountId)
        .map(member =>
          ajaxRequest
            .getUserBusyStatus({
              accountID: member.accountId,
              startDate: moment(start).toISOString(),
              endDate: moment(end).toISOString(),
            })
            .then(source => [getCalendarUserKey(member), source.code === 1 ? source.data : null])
            .catch(() => [getCalendarUserKey(member), null]),
        ),
    ).then(entries => {
      if (cancelled) return;
      setResult({ members, start, end, data: Object.fromEntries(entries) });
    });

    return () => {
      cancelled = true;
    };
  }, [members, start, end, hasProjects]);

  return hasProjects && result?.members === members && result.start === start && result.end === end
    ? result.data
    : EMPTY_BUSY_MEMBERS;
}

function CalendarBusyTooltip({ member, busyInfo, start }) {
  const currentYear = moment().year();
  const getFormat = (date, format) => (moment(date).year() === currentYear ? format.replace('YYYY-', '') : format);

  return (
    <div className="memberBusyCalendarsWrap">
      <div className="mBottom5 colorError">{_l('他的日程与您创建的日程有冲突')}</div>
      <div className="memberCalendars mBottom20">
        {(busyInfo.calendars || []).map(calendar => {
          const allDay = calendar.allDay === 'true';
          const format = allDay ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm';
          const calendarTime = `${moment(calendar.startTime).format(getFormat(calendar.startTime, format))} - ${moment(
            calendar.endTime,
          ).format(getFormat(calendar.endTime, format))}${allDay ? _l('(全天)') : ''}`;

          return (
            <div className="memberCalendarItem" key={calendar.calendarID}>
              <div className="memberCalendarTime textTertiary">{calendarTime}</div>
              <div className="memberCalendarName overflow_ellipsis">
                <a
                  className="overflow_ellipsis"
                  href={pathCompletion(`/apps/calendar/detail_${calendar.calendarID}`)}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {calendar.calendarName}
                </a>
              </div>
            </div>
          );
        })}
      </div>
      <a
        href={pathCompletion(`/apps/calendar/home?userID=${member.accountId}&date=${start}&view=agendaWeek`)}
        rel="noopener noreferrer"
        target="_blank"
      >
        {_l('查看他的空闲时间 >')}
      </a>
    </div>
  );
}

function CalendarMember({ member, busyInfo, busyStart, onRemove }) {
  const accountKey = getCalendarUserKey(member);
  const avatar = (
    <span className="calendarMemberAvatarWrap">
      <span className="removeMember circle" onClick={() => onRemove(accountKey)}>
        <i className="icon-delete Icon" />
      </span>
      <img alt={member.fullname || _l('出席者头像')} className="createMember circle" src={member.avatar} />
    </span>
  );

  return (
    <span className="calendarMember">
      {member.accountId ? <UserCard sourceId={member.accountId}>{avatar}</UserCard> : avatar}
      {busyInfo?.isBusy && (
        <Tooltip
          placement="bottom"
          title={<CalendarBusyTooltip member={member} busyInfo={busyInfo} start={busyStart} />}
        >
          <span className="busyIcon pointer" />
        </Tooltip>
      )}
    </span>
  );
}

export default function CreateCalendarContent({
  value,
  onChange,
  titleInputRef,
  projectId,
  categoryColors = CALENDAR_CATEGORY_COLORS,
}) {
  const {
    address,
    allDay,
    calendarPrivate,
    categoryId,
    dateRange,
    description,
    members,
    remindTime,
    remindType,
    repeatConfig,
    repeatEnabled,
    telRemind,
    timezone,
    title,
  } = value;
  const [showAddress, setShowAddress] = useState(() => !!address);
  const [showTimezone, setShowTimezone] = useState(false);
  const [repeatModalOpen, setRepeatModalOpen] = useState(false);
  const [categories, setCategories] = useState(() => ({ options: [getDefaultCalendarCategory()], status: 'idle' }));
  const mounted = useRef(true);
  const categoryPending = useRef(false);
  const busyStart = dateRange[0].format(allDay ? `${DATE_FORMAT} 00:00` : DATE_TIME_FORMAT);
  const busyEnd = dateRange[1].format(allDay ? `${DATE_FORMAT} 23:59` : DATE_TIME_FORMAT);
  const busyMembers = useBusyMembers(members, busyStart, busyEnd);
  const categoryLoading = categories.status === 'loading';
  const selectCategoryOptions = categories.options.map(category => ({
    value: category.value,
    label: getCategoryLabel(category),
  }));

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const loadCategories = async open => {
    if (!open || categories.status === 'loaded' || categoryPending.current) return;

    categoryPending.current = true;
    setCategories(current => ({ ...current, status: 'loading' }));
    try {
      const source = await ajaxRequest.getUserAllCalCategories();
      if (!mounted.current) return;
      if (source.code !== 1) throw new Error();

      const options = [getDefaultCalendarCategory()].concat(
        (source.data || []).map(category => ({
          value: String(category.catID),
          name: category.catName,
          colorClass:
            Number(category.color) === 99
              ? 'calendarColorYellow'
              : Number(category.color) === 100
                ? 'calendarColorBlue'
                : categoryColors[category.color] || 'calendarColorBlue',
        })),
      );
      setCategories({ options, status: 'loaded' });
    } catch (error) {
      if (!mounted.current) return;
      setCategories(current => ({ ...current, status: 'idle' }));
      alertIfNotUnauthorized(error, _l('操作失败，请稍后再试'), 3);
    } finally {
      categoryPending.current = false;
    }
  };

  const handleDateChange = nextValue => {
    if (!Array.isArray(nextValue) || nextValue.length !== 2 || !nextValue.every(date => date?.isValid())) return;

    const [currentStart, currentEnd] = dateRange;
    const [nextStart, nextEnd] = nextValue;
    const shouldAutoFillEndTime =
      !allDay &&
      nextStart.isSame(currentStart, 'day') &&
      !nextStart.isSame(currentStart, 'minute') &&
      nextEnd.isSame(currentEnd, 'minute') &&
      nextStart.isSame(nextEnd, 'day');
    onChange({ dateRange: shouldAutoFillEndTime ? [nextStart, nextStart.clone().add(1, 'hour')] : nextValue });
  };

  const handleAllDayChange = event => {
    const checked = event.target.checked;
    onChange({ allDay: checked });
    if (checked) setShowTimezone(false);
  };

  const handleRemindTypeChange = nextType =>
    onChange({
      remindType: nextType,
      remindTime: nextType === '1' ? 15 : 1,
      telRemind: nextType === '0' ? false : telRemind,
    });

  const handleRemoveMember = accountKey =>
    onChange(current => ({
      members: current.members.filter(member => getCalendarUserKey(member) !== accountKey),
    }));

  const handleMemberSelect = (users, isCancel = false) => {
    const sourceUsers = Array.isArray(users) ? users : [];
    const selectedUsers = getUniqueCalendarUsers(sourceUsers, md.global.Account.accountId);

    if (isCancel) {
      if (selectedUsers[0]) handleRemoveMember(getCalendarUserKey(selectedUsers[0]));
      return;
    }

    if (sourceUsers.some(user => (user?.accountId || user?.accountID) === md.global.Account.accountId)) {
      alert(_l('不能添加自己'));
    }

    onChange(current => ({ members: _.uniqBy([...current.members, ...selectedUsers], getCalendarUserKey) }));
  };

  const selectedAccountIds = members.map(member => member.accountId).filter(Boolean);
  const memberSelectProps = {
    sourceId: '',
    projectId: '',
    fromType: 5,
    isDynamic: true,
    selectedAccountIds,
    SelectUserSettings: { callback: handleMemberSelect, projectId, selectedAccountIds },
    onSelect: handleMemberSelect,
  };

  return (
    <div className="createCalendarForm">
      <div className="createCalendarFormRow mTop0">
        <div className="createCalendarLabel">{_l('日程标题')}</div>
        <div className="createCalendarTitleControl flexRow gap12">
          <Input
            autoFocus
            className="flex"
            ref={titleInputRef}
            placeholder={_l('请输入日程标题…')}
            spellCheck={false}
            value={title}
            onChange={event => onChange({ title: event.target.value })}
          />
          <Select
            className="calendarCategorySelect"
            loading={categoryLoading}
            options={selectCategoryOptions}
            value={categoryId}
            onChange={value => onChange({ categoryId: value })}
            onOpenChange={loadCategories}
          />
        </div>
      </div>
      <div className="createCalendarFormRow">
        <div className="createCalendarLabel">{_l('起止时间')}</div>
        <div className="flexRow alignItemsCenter gap12 minWidth0">
          <DatePicker.RangePicker
            allowClear={false}
            className="flex minWidth0"
            format={allDay ? DATE_FORMAT : DATE_TIME_FORMAT}
            inputReadOnly
            needConfirm
            showTime={allDay ? false : DATE_TIME_CONFIG}
            value={dateRange}
            onChange={handleDateChange}
          />
          {!allDay && !showTimezone && (
            <span className="calendarTextAction colorPrimary" onClick={() => setShowTimezone(true)}>
              {_l('时区')}
            </span>
          )}
        </div>
      </div>
      {showTimezone && !allDay && (
        <div className="createCalendarFormRow">
          <div className="createCalendarLabel">{_l('时区')}</div>
          <Select
            className="calendarTimezoneSelect"
            optionFilterProp="label"
            options={getTimezoneOptions()}
            showSearch
            value={timezone}
            onChange={value => onChange({ timezone: value })}
          />
        </div>
      )}
      <div className="createCalendarFormRow compactRow">
        <div className="createCalendarLabel" />
        <Checkbox checked={allDay} onChange={handleAllDayChange}>
          {_l('全天日程')}
        </Checkbox>
      </div>
      <div className="createCalendarFormRow">
        <div className="createCalendarLabel">{_l('提醒%19000')}</div>
        <div className="calendarRemindControl flexRow alignItemsCenter gap8">
          {remindType !== '0' && (
            <React.Fragment>
              <span>{_l('提前%19001')}</span>
              <InputNumber
                className="calendarRemindNumber"
                controls={false}
                max={99}
                min={1}
                value={remindTime}
                onChange={value => onChange({ remindTime: value || 1 })}
              />
            </React.Fragment>
          )}
          <Select
            className="calendarRemindType"
            options={getRemindOptions()}
            value={remindType}
            onChange={handleRemindTypeChange}
          />
          {remindType !== '0' && (
            <Checkbox checked={telRemind} onChange={event => onChange({ telRemind: event.target.checked })}>
              {_l('电话提醒')}
            </Checkbox>
          )}
        </div>
      </div>
      {repeatEnabled && (
        <div className="createCalendarFormRow compactRow">
          <div className="createCalendarLabel">{_l('重复')}</div>
          <div className="flexRow alignItemsCenter gap12">
            <Checkbox checked onChange={event => onChange({ repeatEnabled: event.target.checked })}>
              {getRepeatSummary(repeatConfig, dateRange[0])}
            </Checkbox>
            <span className="calendarTextAction colorPrimary" onClick={() => setRepeatModalOpen(true)}>
              {_l('修改')}
            </span>
          </div>
        </div>
      )}
      <div className="createCalendarFormRow attendeeRow">
        <div className="createCalendarLabel">{_l('出席者')}</div>
        <div className="createAddMemberBox">
          {members.map(member => (
            <CalendarMember
              key={getCalendarUserKey(member)}
              member={member}
              busyInfo={busyMembers[getCalendarUserKey(member)]}
              busyStart={busyStart}
              onRemove={handleRemoveMember}
            />
          ))}
          <UserSelectPopover {...memberSelectProps}>
            <i className="icon-task-add-member-circle createAddMember colorPrimary" />
          </UserSelectPopover>
        </div>
      </div>
      {showAddress && (
        <div className="createCalendarFormRow">
          <div className="createCalendarLabel">{_l('会议地点')}</div>
          <Input
            placeholder={_l('添加会议地点…')}
            autoFocus={!address}
            value={address}
            onChange={event => onChange({ address: event.target.value })}
          />
        </div>
      )}
      <div className="createCalendarFormRow">
        <div className="createCalendarLabel">{_l('描述和附件')}</div>
        <div className="createCalendarControl">
          <Input.TextArea
            autoSize={DESCRIPTION_SIZE}
            placeholder={_l('填写描述')}
            spellCheck={false}
            value={description}
            onChange={event => onChange({ description: event.target.value })}
          />
          <UploadFiles
            isInitCall
            kcAttachmentData={value.kcAttachmentData}
            maxWidth={220}
            temporaryData={value.attachmentData}
            onKcAttachmentDataUpdate={kcAttachmentData => onChange({ kcAttachmentData })}
            onTemporaryDataUpdate={attachmentData => onChange({ attachmentData })}
            onUploadComplete={isAttachComplete => onChange({ isAttachComplete })}
          />
        </div>
      </div>
      <div className="calendarTabs flexRow gap28">
        {!showAddress && (
          <span className="calendarTextAction colorPrimary" onClick={() => setShowAddress(true)}>
            {_l('会议地点')}
          </span>
        )}
        {!repeatEnabled && (
          <span className="calendarTextAction colorPrimary" onClick={() => setRepeatModalOpen(true)}>
            {_l('重复')}
          </span>
        )}
      </div>
      {!!md.global.Account.projects.length && (
        <div className="createCalendarFormRow compactRow">
          <div className="createCalendarLabel" />
          <Checkbox checked={calendarPrivate} onChange={event => onChange({ calendarPrivate: event.target.checked })}>
            {_l('私密日程')}
          </Checkbox>
        </div>
      )}
      {repeatModalOpen && (
        <RepeatCalendarModal
          initialValue={repeatConfig}
          start={dateRange[0]}
          onCancel={() => setRepeatModalOpen(false)}
          onSubmit={value => {
            onChange({ repeatConfig: value, repeatEnabled: true });
            setRepeatModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
