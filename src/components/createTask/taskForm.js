import _ from 'lodash';
import moment from 'moment';
import filterXss from 'xss';

export const TASK_TIME_FORMAT = 'YYYY-MM-DD HH:00';

export function getTaskUser(user) {
  if (!user) return null;

  const accountId =
    user.accountId ||
    user.accountID ||
    (user.account && user.fullname ? `${user.account}MD_SpecialAccounts${user.fullname}` : '');
  return accountId
    ? { accountId, avatar: user.avatar || user.userHead, fullname: user.fullname || user.fullName }
    : null;
}

export const getUniqueTaskUsers = (users, excludeAccountId) =>
  _.uniqBy((Array.isArray(users) ? users : []).map(getTaskUser).filter(Boolean), 'accountId').filter(
    user => user.accountId !== excludeAccountId,
  );

export function getInitialTaskForm(options, account, lastProjectId) {
  const projects = account.projects || [];
  const requestedProjectId = options.ProjectID ?? lastProjectId ?? projects[0]?.projectId ?? '';
  const project = projects.find(item => item.projectId === requestedProjectId);
  const charge = getTaskUser(options.ChargeArray?.[0]) || getTaskUser(account);
  const dates = options.StartTime && options.Deadline ? [moment(options.StartTime), moment(options.Deadline)] : null;

  return {
    taskName: options.TaskName || '',
    description: options.Description || '',
    projectId: project && project.licenseType !== 0 ? requestedProjectId : '',
    folderId: options.FolderID === 1 || options.FolderID === '1' ? '' : options.FolderID || '',
    folderName: options.folderName || '',
    stageId: options.StageID || '',
    stageName: options.StageName || '',
    charge,
    members: getUniqueTaskUsers(options.MemberArray, charge.accountId),
    dateRange: dates?.every(date => date.isValid()) ? dates : null,
    attachmentData: [...(options.createTaskAttachments?.attachmentData || [])],
    kcAttachmentData: [...(options.createTaskAttachments?.kcAttachmentData || [])],
    isAttachComplete: true,
  };
}

export function getTaskSubmitData(form, options) {
  const members = [];
  const specialAccounts = {};
  form.members.forEach(({ accountId }) => {
    if (accountId.includes('MD_SpecialAccounts')) {
      const [account, name] = accountId.split('MD_SpecialAccounts');
      specialAccounts[account] = name;
    } else {
      members.push(accountId);
    }
  });

  return {
    taskName: form.taskName.trim(),
    stageID: form.stageId,
    summary: filterXss(form.description.replace(/\n/g, '<br/>')),
    folderName: form.folderName.trim(),
    folderID: form.folderId,
    chargeAccountID: form.charge.accountId,
    specialAccounts,
    members: members.join(','),
    startTime: form.dateRange?.[0].format(TASK_TIME_FORMAT),
    deadline: form.dateRange?.[1].format(TASK_TIME_FORMAT),
    postID: options.PostID || '',
    worksheetAndRowId: options.worksheetAndRowId || '',
    projectId: form.projectId,
    attachments: JSON.stringify(form.attachmentData),
    knowledgeAtt: JSON.stringify(form.kcAttachmentData),
    itemId: options.itemId || '',
  };
}

export function getCalendarTaskSubmitData(data, options) {
  return {
    ..._.omit(data, ['stageID', 'folderID', 'chargeAccountID', 'postID', 'worksheetAndRowId', 'itemId']),
    calendarId: options.CalenderID,
    recurTime: options.recurTime || '',
    stageId: data.stageID,
    folderId: data.folderID,
    chargeAccountId: data.chargeAccountID,
  };
}

export function getCreatedTask(data, form) {
  return {
    ...data,
    taskName: data.name,
    star: false,
    stageID: form.stageId,
    projectId: form.projectId,
    projectID: form.projectId,
    actualStartTime: '',
    completeTime: '',
    isNotice: false,
    stageName: form.stageId ? form.stageName : _l('未完成'),
  };
}
