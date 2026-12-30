// 交付卡片（mingo_embed_data_delivery）单项的纯逻辑：打开地址、文案、文件图标。
// 两类卡片：应用对象和文件。数据契约见服务端 AgentDeliveryResult。
import { getIconNameByExt } from 'src/utils/core/file';
import { pathCompletion } from 'src/utils/platform/navigation/path';

export const DELIVERY_FILE_TYPE = 'file';
export const DELIVERY_COMPUTE_TYPE = 'compute';

// 应用对象打开地址：后端只给 type 与定位 id，页面地址由前端拼（统一补子路径）。
// 图表、角色等打开所在工作表 / 角色页；缺少必要 id 时返回 ''（不可打开）
const PATH_BY_TYPE = {
  app: ({ appId }) => appId && `/app/${appId}`,
  app_section: ({ appId, id }) => appId && id && `/app/${appId}/${id}`,
  external_portal: ({ appId }) => appId && `/app/${appId}/role/external`,
  role: ({ appId, id, roleScope }) =>
    appId &&
    `/app/${appId}/role${roleScope === 'externalPortal' ? '/external' : ''}${
      id && ['general', 'externalPortal'].includes(roleScope) ? `?roleId=${encodeURIComponent(id)}` : ''
    }`,
  worksheet: ({ appId, id }) => appId && id && `/app/${appId}/${id}`,
  custom_page: ({ appId, id }) => appId && id && `/app/${appId}/${id}`,
  chatbot: ({ appId, id }) => appId && id && `/app/${appId}/${id}`,
  view: ({ appId, worksheetId, id }) => appId && worksheetId && id && `/app/${appId}/${worksheetId}/${id}`,
  worksheet_chart: ({ appId, worksheetId }) => appId && worksheetId && `/app/${appId}/${worksheetId}`,
  custom_action: ({ worksheetId }) => worksheetId && `/worksheet/formSet/edit/${worksheetId}/customAction`,
  business_rule: ({ worksheetId, id }) =>
    worksheetId &&
    `/worksheet/formSet/edit/${worksheetId}/display${id && id !== worksheetId ? `?ruleId=${encodeURIComponent(id)}` : ''}`,
  print_template: ({ worksheetId }) => worksheetId && `/worksheet/formSet/edit/${worksheetId}/printTemplate`,
  workflow: ({ id }) => id && `/workflowedit/${id}`,
};

// 已登记的对象类型（含文件）；未知类型不展示
export function isKnownDeliveryType(type) {
  return (
    [DELIVERY_FILE_TYPE, DELIVERY_COMPUTE_TYPE].includes(type) ||
    Object.prototype.hasOwnProperty.call(PATH_BY_TYPE, type)
  );
}

// 应用对象的完整打开地址；文件、不可打开（canOpen=false）或缺 id 时返回 ''
export function getDeliveryHref(item) {
  if (!item || !item.canOpen || item.type === DELIVERY_FILE_TYPE) return '';
  if (item.type === DELIVERY_COMPUTE_TYPE) {
    if (typeof item.managementUrl !== 'string' || !/^https?:\/\//i.test(item.managementUrl)) return '';
    try {
      const url = new URL(item.managementUrl);
      return !url.username && !url.password ? url.href : '';
    } catch {
      return '';
    }
  }

  const build = PATH_BY_TYPE[item.type];
  const path = build ? build(item) : '';

  return path ? pathCompletion(path) : '';
}

// 文件是否可预览：实时有临时地址，历史凭 artifactId / versionId / path 重新取签名地址
export function canPreviewDeliveryFile(item) {
  return (
    !!item &&
    item.type === DELIVERY_FILE_TYPE &&
    item.canOpen !== false &&
    !!(item.downloadUrl || (item.artifactId && item.versionId && item.path))
  );
}

function getTypeLabel(type) {
  const labels = {
    app: _l('应用'),
    app_section: _l('分组'),
    worksheet: _l('工作表'),
    view: _l('视图'),
    business_rule: _l('业务规则'),
    custom_action: _l('自定义动作'),
    role: _l('角色'),
    workflow: _l('工作流'),
    custom_page: _l('自定义页面'),
    worksheet_chart: _l('统计图表'),
    chatbot: _l('对话机器人'),
    external_portal: _l('外部门户'),
    print_template: _l('打印模板'),
    compute: _l('Compute'),
    file: _l('文件'),
  };

  return labels[type] || '';
}

// 副标题：动作 + 类型（新建视图 / 更新角色 / 删除工作流 / 生成文件）
export function getDeliveryActionText(item) {
  if (item.type === DELIVERY_COMPUTE_TYPE) return _l('Compute 管理后台');

  const actions = { create: _l('新建'), update: _l('更新'), delete: _l('删除'), generate: _l('生成') };
  const action = actions[item.action] || actions.update;

  return `${action}${getTypeLabel(item.type)}`;
}

// 非成功状态的补充说明；成功返回 ''
export function getDeliveryStatusText(status) {
  const texts = { partial: _l('部分完成'), failed: _l('失败'), unknown: _l('结果未知') };

  return texts[status] || '';
}

// 展示名：服务端缺名称时退回 id，不展示 GUID，改为「未命名 + 类型」
export function getDeliveryName(item) {
  const name = typeof item.name === 'string' ? item.name.trim() : '';

  return name && name !== item.id ? name : _l('未命名%0', getTypeLabel(item.type));
}

// 文件图标：按扩展名取系统通用文件图标类名（fileIcon-*，与附件、知识库一致）；无扩展名按通用文档
export function getFileIconClass(name) {
  const ext = (String(name || '').match(/\.([a-z0-9]+)$/i) || [])[1] || '';

  return `fileIcon-${getIconNameByExt(ext.toLowerCase())}`;
}

// 应用对象图标（ming-ui iconfont）：待设计稿给全套图标后替换
export function getDeliveryIcon(type) {
  const icons = {
    app: 'application',
    app_section: 'folder',
    worksheet: 'worksheet',
    view: 'view_eye',
    business_rule: 'workflow_write',
    custom_action: 'smart_button',
    role: 'role',
    workflow: 'workflow',
    custom_page: 'dashboard',
    worksheet_chart: 'stats_bar_chart',
    chatbot: 'auto_awesome',
    external_portal: 'external_users',
    print_template: 'print',
    compute: 'Compute',
  };

  return icons[type] || 'application';
}
