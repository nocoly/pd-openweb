import _ from 'lodash';
import moment from 'moment';
import { htmlDecodeReg } from 'src/utils/core/string';
import {
  adjustRepeatWeekDayByTimezone,
  DATE_TIME_FORMAT,
  getDefaultRepeatConfig,
  getInitialDateRange,
  getRepeatWeekDay,
} from './calendarDate';

const getCalendarUser = user => {
  if (!user) return null;

  const accountId = user.accountId || user.accountID || '';
  const account = user.account || '';
  if (!accountId && !account) return null;

  return {
    accountId,
    account,
    avatar: user.avatar || user.userHead,
    fullname: user.fullname || user.fullName || user.name,
  };
};

export const getCalendarUserKey = user => user.accountId || `special-${user.account}`;

export const getUniqueCalendarUsers = (users, currentAccountId) =>
  _.uniqBy((Array.isArray(users) ? users : []).map(getCalendarUser).filter(Boolean), getCalendarUserKey).filter(
    user => user.accountId !== currentAccountId,
  );

export const CALENDAR_CATEGORY_COLORS = [
  'calendarColorRed',
  'calendarColorViolet',
  'calendarColorBrown',
  'calendarColorOrange',
  'calendarColorBlue',
  'calendarColorGreen',
  'calendarColorYellow',
];

export const getDefaultCalendarCategory = () => ({
  value: '1',
  name: _l('工作日程'),
  colorClass: 'calendarColorBlue',
});

export function getInitialCalendarForm(options = {}, currentAccountId) {
  const allDay = !!(options.AllDay || options.allDay);
  const dateRange = getInitialDateRange({ Start: null, End: null, ...options }).map(date =>
    moment(date.format(DATE_TIME_FORMAT)),
  );

  return {
    title: options.CalendarName || '',
    categoryId: String(options.CategoryID || '1'),
    dateRange,
    allDay,
    timezone: options.timezone === undefined ? -moment().utcOffset() : options.timezone,
    remindType: options.RemindType || (allDay ? '2' : '1'),
    remindTime: options.RemindTime || (allDay ? 1 : 15),
    telRemind: !!options.telRemind,
    repeatEnabled: !!options.repeatEnabled,
    repeatConfig: options.repeatConfig || getDefaultRepeatConfig(dateRange[0]),
    members: getUniqueCalendarUsers(options.MemberArray, currentAccountId),
    address: options.Address || '',
    description: htmlDecodeReg(options.Message || options.Description || ''),
    calendarPrivate: !!options.calendarPrivate,
    attachmentData: [...(options.defaultAttachmentData || [])],
    kcAttachmentData: [...(options.defaultKcAttachmentData || [])],
    isAttachComplete: true,
  };
}

export function getCalendarSubmitData(form) {
  const [rangeStart, rangeEnd] = form.dateRange;
  const startValue = rangeStart.format(DATE_TIME_FORMAT);
  const endValue = rangeEnd.format(DATE_TIME_FORMAT);
  const isAll = form.allDay;
  const timezoneOffset = isAll ? 0 : form.timezone + moment().utcOffset();
  const start = moment(isAll ? `${moment(startValue).format('YYYY-MM-DD')} 00:00` : startValue).add(
    timezoneOffset,
    'minute',
  );
  const end = moment(isAll ? `${moment(endValue).format('YYYY-MM-DD')} 23:59:59` : endValue).add(
    timezoneOffset,
    'minute',
  );
  const repeatConfig = form.repeatConfig;
  const isRecur = !!form.repeatEnabled;
  let frequency = 0;
  let interval = '';
  let recurCount = 0;
  let untilDate = '';
  let weekDay = 0;

  if (isRecur) {
    frequency = Number(repeatConfig.type) + 1;
    interval = String(repeatConfig.interval);
    recurCount = repeatConfig.endType === '1' ? Number(repeatConfig.count) : 0;
    untilDate = repeatConfig.endType === '2' ? moment(repeatConfig.untilDate).toISOString() : '';

    if (frequency === 2) {
      weekDay = adjustRepeatWeekDayByTimezone(getRepeatWeekDay(repeatConfig, start), start, form.timezone);
    }
  }

  const members = [];
  const specialAccounts = {};
  form.members.forEach(member => {
    if (member.accountId) {
      members.push(member.accountId);
    } else if (member.account) {
      specialAccounts[member.account] = member.fullname;
    }
  });

  return {
    attachments: JSON.stringify(form.attachmentData),
    knowledgeAtt: JSON.stringify(form.kcAttachmentData),
    name: form.title.trim(),
    address: form.address.trim(),
    desc: form.description.trim(),
    start,
    end,
    isAll,
    membersIDs: members.join(','),
    specialAccounts,
    categoryID: form.categoryId,
    isRecur,
    remindTime: form.remindType === '0' ? 0 : form.remindTime,
    remindType: form.remindType,
    frequency,
    interval,
    recurCount,
    untilDate,
    weekDay,
    isPrivate: form.calendarPrivate,
    voiceRemind: form.remindType !== '0' && form.telRemind,
  };
}
