import moment from 'moment';
import { getAppLangCode } from 'src/utils/platform/i18n/langConfig';
import { getTranslateInfo } from 'src/utils/services/app';
import { JOB_STATUS, JOB_TYPE, ONGOING_STATUSES, PAGE_SIZE } from './constants';

// 批量接口只返回部分节点，显式传入按应用隔离的数据，避免读写全局完整语言包。
export const translateJobNames = (jobs, translations) => {
  if (!Array.isArray(translations) || !translations.length) return jobs;
  const itemsByApp = new Map();

  translations.forEach(item => {
    if (!itemsByApp.has(item.appId)) itemsByApp.set(item.appId, []);
    itemsByApp.get(item.appId).push(item);
  });

  return jobs.map(job => {
    const items = itemsByApp.get(job.appId) || [];
    // 空原名沿用元数据缺失/删除语义，不能用残留译文补回。
    const translateName = (parentId, id, name) =>
      name && id ? getTranslateInfo(job.appId, parentId, id, items).name || name : name;

    return {
      ...job,
      appName: translateName(null, job.appId, job.appName),
      worksheetName: translateName(null, job.worksheetId, job.worksheetName),
      controlNames:
        job.jobType === JOB_TYPE.CALIBRATION && job.worksheetId && Array.isArray(job.controlNames)
          ? job.controlNames.map((name, index) => translateName(job.worksheetId, job.controlIds?.[index], name))
          : job.controlNames,
    };
  });
};

export const getJobTypeText = type =>
  ({
    [JOB_TYPE.TRANSLATION]: _l('智能翻译'),
    [JOB_TYPE.CALIBRATION]: _l('校准数据'),
    [JOB_TYPE.TEMPLATE_PRINT]: _l('打印文件生成'),
    [JOB_TYPE.PERMANENT_DELETE]: _l('彻底删除记录'),
    [JOB_TYPE.BATCH_DELETE]: _l('删除记录'),
  })[type] || '';

export const getStatusText = status =>
  ({
    [JOB_STATUS.QUEUED]: _l('排队中'),
    [JOB_STATUS.PROCESSING]: _l('处理中'),
    [JOB_STATUS.COMPLETED]: _l('已完成'),
    [JOB_STATUS.FAILED]: _l('失败'),
    [JOB_STATUS.CANCELED]: _l('已取消'),
  })[status] || '';

export const canCancelJob = job => job.jobType !== JOB_TYPE.TRANSLATION && ONGOING_STATUSES.includes(job.status);

// 使用接口原始字段生成展示标题，语言名称与应用语言列表保持一致。
export const getJobTitle = (job, langList = []) => {
  const { jobType, appName, worksheetName, totalCount, controlNames, langCode } = job;

  switch (jobType) {
    case JOB_TYPE.TRANSLATION: {
      const lang = langList.find(item => item.langCode === langCode);
      const langName = lang?.[`${getAppLangCode(getCookie('i18n_langtag') || 'zh-Hans')}Name`] || langCode;
      return _l('%0：将原始文本翻译为%1', appName, lang?.localLang ? `${langName} (${lang.localLang})` : langName);
    }

    case JOB_TYPE.CALIBRATION:
      return _l(
        '%0：校准 %1 条记录的 %2 个字段',
        worksheetName,
        totalCount?.toLocaleString() ?? '-',
        controlNames?.length ?? '-',
      );
    case JOB_TYPE.TEMPLATE_PRINT:
      return _l('%0：生成 %1 条记录的打印文件', worksheetName, totalCount?.toLocaleString() ?? '-');
    case JOB_TYPE.PERMANENT_DELETE:
      return _l('%0：彻底删除 %1 条记录', worksheetName, totalCount?.toLocaleString() ?? '-');
    case JOB_TYPE.BATCH_DELETE:
      return _l('%0：删除 %1 条记录', worksheetName, totalCount?.toLocaleString() ?? '-');
    default:
      return getJobTypeText(jobType);
  }
};

export const getJobSource = job => {
  const names = [job.appName];

  if (job.jobType !== JOB_TYPE.TRANSLATION) {
    names.push(job.worksheetName);
  }

  if (job.jobType === JOB_TYPE.TEMPLATE_PRINT && job.printName) {
    names.push(_l('模板：%0', job.printName));
  }

  return names.filter(Boolean).join(' / ');
};

export const formatDuration = seconds => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainSeconds = seconds % 60;
  const value = [hours, minutes, remainSeconds]
    .filter((item, index) => index > 0 || item > 0)
    .map(item => String(item).padStart(2, '0'))
    .join(':');

  return _l('耗时 %0', value);
};

export const buildListParams = (query, pageIndex = 1) => {
  const [startTime, endTime] = query.dateRange?.value || [];

  return {
    projectId: query.tab === 'all' ? query.projectId || '' : '',
    // 查询状态 6 聚合排队中和处理中，作业本身的状态仍为 1 或 2。
    status: query.tab === 'ongoing' ? 6 : query.status || 0,
    ...(query.tab === 'all' && query.jobType != null ? { jobType: query.jobType } : {}),
    ...(query.tab === 'all' && startTime && endTime
      ? { startDate: moment(startTime).format('YYYY-MM-DD'), endDate: moment(endTime).format('YYYY-MM-DD') }
      : {}),
    pageIndex,
    pageSize: PAGE_SIZE,
  };
};

export const isSafeFileUrl = url => /^\/(?![\\/])/.test(url || '') || /^https?:\/\//i.test(url || '');
