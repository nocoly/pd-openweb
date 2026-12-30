import mingdaoLogo from '../assets/mingdao-logo.png';
import { RESOURCE } from './usageResources';

// 语言包可能晚于模块加载，含文案的配置在调用时翻译。

const deployTasks = [
  'api.deploy',
  'api.static',
  'admin.website',
  'admin.rollback',
  'managed.activate',
  'managed.website-upload',
  'managed.website-restore',
  'managed.function-restore',
];

export const getDisplayStatus = ({ task, paused, status, envStatus, codeReview }) => {
  if (['needs_attention', 'reconciling', 'failed'].includes(status) || ['failed', 'unknown'].includes(envStatus))
    return 'exception';
  if (status === 'destroying') return status;
  const active = ['queued', 'running'].includes(task?.state);
  if (active && ['api.control', 'api.compliance-hold', 'api.compliance-open'].includes(task.kind)) return 'in_progress';
  if (paused || envStatus === 'disabled') return codeReview?.phase === 'reject' ? 'review_rejected' : 'paused';
  if (envStatus === 'creating' || (active && task.kind === 'prewarm')) return 'initializing';
  if (status === 'deploying' && task?.kind && !deployTasks.includes(task.kind)) return 'in_progress';
  if (status === 'running' && codeReview?.phase === 'pending') return 'reviewing';
  if (status === 'running' && codeReview?.phase === 'reject') return 'review_rejected';
  return status;
};

export const getServiceStatus = (status, app) => {
  if (status === 'Active' && getDisplayStatus(app) === 'paused') return { text: _l('已暂停'), color: 'warning' };
  const states = {
    Active: { text: _l('正常'), color: 'success' },
    Creating: { text: _l('创建中'), color: 'processing' },
    Updating: { text: _l('更新中'), color: 'processing' },
    CreateFailed: { text: _l('创建失败'), color: 'error' },
    UpdateFailed: { text: _l('更新失败'), color: 'error' },
  };
  return states[status] || { text: _l('状态未知') };
};

export const getServiceType = type => ({ HTTP: 'API', Event: _l('函数') })[type] || type || '—';

export const getAuthProviders = () => ({
  mingdao: { name: _l('明道云登录'), logo: mingdaoLogo },
  feishu: {
    name: _l('飞书'),
    icon: 'feishu',
    color: 'var(--color-link)',
    description: _l('飞书企业应用'),
    client: 'App ID',
    secret: 'App Secret',
    canAdd: true,
  },
  dingtalk: {
    name: _l('钉钉'),
    icon: 'dingding',
    color: 'var(--color-primary-light)',
    description: _l('钉钉企业应用'),
    client: 'Client ID',
    secret: 'Client Secret',
    canAdd: true,
  },
  wecom: {
    name: _l('企业微信'),
    icon: 'enterprise_wechat',
    color: 'var(--color-info)',
    description: _l('企业微信自建应用'),
  },
  oauth: {
    name: 'OAuth 2.0',
    icon: 'oauth',
    color: 'var(--color-text-primary)',
    description: _l('通过授权与用户信息接口接入'),
  },
  oidc: {
    name: 'OIDC',
    icon: 'key1',
    color: 'var(--hap-orange-7, var(--color-warning))',
    description: _l('通过 OpenID Connect 配置接入'),
  },
  saml: {
    name: 'SAML 2.0',
    icon: 'security',
    color: 'var(--color-error)',
    description: _l('通过身份提供方元数据接入'),
  },
  cas: {
    name: 'CAS',
    icon: 'gpp_good',
    color: 'var(--hap-cyan-8, var(--color-cyan))',
    description: _l('企业统一身份认证'),
  },
});

// 键为综合应用、任务、环境和审核信息得到的展示状态，color 对应 StatusTag 的 tone。
export function getComputeStatusMeta() {
  return {
    initializing: { text: _l('初始化中'), color: 'processing' },
    new: { text: _l('待部署'), color: 'warning' },
    deploying: { text: _l('部署中'), color: 'processing' },
    running: { text: _l('正常'), color: 'success' },
    reviewing: { text: _l('审核中'), color: 'processing' },
    paused: { text: _l('已暂停'), color: 'warning' },
    review_rejected: { text: _l('未通过'), color: 'error' },
    destroying: { text: _l('删除中'), color: 'default' },
    in_progress: { text: _l('处理中'), color: 'processing' },
    exception: { text: _l('异常'), color: 'error' },
  };
}

export function getComputeScopeOptions() {
  return [
    { value: 'mine', label: _l('我的') },
    { value: 'all', label: _l('全部') },
  ];
}

// 预设值用于选择日期范围，查询时转换为北京时间的起止日期，最晚可查到昨天。
export function getUsageRangeOptions() {
  return [
    { value: 'yesterday', label: _l('昨天') },
    { value: 'thisWeek', label: _l('本周') },
    { value: 'lastWeek', label: _l('上周') },
    { value: 'thisMonth', label: _l('本月') },
    { value: 'lastMonth', label: _l('上月') },
    { value: '7', label: _l('最近 %0 天', 7) },
    { value: '30', label: _l('最近 %0 天', 30) },
    { value: '90', label: _l('最近 %0 天', 90) },
    { value: '6m', label: _l('近 %0 个月', 6) },
    { value: '12m', label: _l('近 %0 个月', 12) },
    { value: 'custom', label: _l('自定义日期') },
  ];
}

export function getUsageGranularityOptions() {
  return [
    { value: 'day', label: _l('天') },
    { value: 'week', label: _l('周') },
    { value: 'month', label: _l('月') },
  ];
}

export function getUsageMetricGroups() {
  return [
    {
      id: 'access',
      label: _l('访问与数据'),
      metrics: [
        {
          id: 'visits',
          note: _l('网站应用访问和后端服务 API 调用的总次数'),
          label: _l('访问次数'),
          unit: _l('次'),
        },
        {
          id: RESOURCE.dataCompute,
          note: _l('数据服务运行时消耗的计算量。1 个计算核心运行 1 秒，计为 1 核秒'),
          label: _l('数据计算用量'),
          unit: _l('核秒'),
        },
        {
          id: RESOURCE.dataStorage,
          note: _l('按存储容量和占用时长累计'),
          label: _l('数据存储用量'),
          unit: _l('MB·时'),
        },
      ],
    },
    {
      id: 'website',
      label: _l('网站应用'),
      // 网站存储记录的是容量快照，期间汇总取最近一次读数。
      metrics: [
        {
          id: RESOURCE.siteStorage,
          note: _l('所选期间内，最近一次记录的网站应用存储量。折线展示所选周期的变化'),
          label: _l('网站应用存储量'),
          unit: 'MB',
        },
      ],
    },
    {
      id: 'backend',
      label: _l('后端服务'),
      metrics: [
        {
          id: RESOURCE.outflow,
          note: _l('后端服务向外网发送的数据量'),
          label: _l('后端服务外网流量'),
          unit: 'MB',
        },
        {
          id: RESOURCE.memoryUse,
          note: _l('按每次运行的配置内存和运行时长累计。例如，配置 512 MB 内存，运行 5 秒，计为 2.5 GB·秒'),
          label: _l('后端服务计算用量'),
          unit: _l('GB·秒'),
        },
      ],
    },
  ];
}
