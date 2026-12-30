import base, { controllerName } from './base';

/**
 * MCP
 */
const MCP = {
  /**
   * 开启或关闭 MCP 工具
   * @param {Object} options 配置参数
   */
  updateToolEnabled: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/updateToolEnabled';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionupdateToolEnabled', args, $.extend({}, base, options));
  },
  /**
   * 更新 MCP 连接拥有者
   * @param {Object} options 配置参数
   */
  updateOwners: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/updateOwners';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionupdateOwners', args, $.extend({}, base, options));
  },
  /**
   * 全部开启或关闭 MCP 工具
   * @param {Object} options 配置参数
   */
  updateAllToolsEnabled: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/updateAllToolsEnabled';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionupdateAllToolsEnabled', args, $.extend({}, base, options));
  },
  /**
   * 搜索已同步的 MCP 工具，搜索时不重复连接 Server
   * @param {Object} options 配置参数
   */
  tools: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/tools';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectiontools', args, $.extend({}, base, options));
  },
  /**
   * 测试并创建或保存 MCP 连接
   * @param {Object} options 配置参数
   */
  testAndSave: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/testAndSave';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectiontestAndSave', args, $.extend({}, base, options));
  },
  /**
   * 审核 MCP 使用申请
   * @param {Object} options 配置参数
   */
  reviewAuthorization: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/reviewAuthorization';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionreviewAuthorization', args, $.extend({}, base, options));
  },
  /**
   * 从组织移除 MCP 连接
   * @param {Object} options 配置参数
   */
  removeFromOrganization: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/removeFromOrganization';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionremoveFromOrganization', args, $.extend({}, base, options));
  },
  /**
   * 进入工具管理或手动刷新时获取 Server 最新工具列表
   * @param {Object} options 配置参数
   */
  refreshTools: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/refreshTools';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionrefreshTools', args, $.extend({}, base, options));
  },
  /**
   * 查看 MCP 工具引用
   * @param {Object} options 配置参数
   */
  references: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/references';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionreferences', args, $.extend({}, base, options));
  },
  /**
   * 按节点查看 MCP 引用及具体工具，支持应用和工作流筛选
   * @param {Object} options 配置参数
   */
  nodeReferences: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/nodeReferences';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionnodeReferences', args, $.extend({}, base, options));
  },
  /**
   * 获取 MCP 调用日志
   * @param {Object} options 配置参数
   */
  logs: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/logs';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionlogs', args, $.extend({}, base, options));
  },
  /**
   * 获取个人或组织 MCP 连接
   * @param {Object} options 配置参数
   */
  list: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/list';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionlist', args, $.extend({}, base, options));
  },
  /**
   * 获取 MCP 连接详情
   * @param {Object} options 配置参数
   */
  get: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/get';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionget', args, $.extend({}, base, options));
  },
  /**
   * 删除 MCP 连接
   * @param {Object} options 配置参数
   */
  delete: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/delete';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectiondelete', args, $.extend({}, base, options));
  },
  /**
   * 复制 MCP 连接
   * @param {Object} options 配置参数
   */
  copy: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/copy';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectioncopy', args, $.extend({}, base, options));
  },
  /**
   * 获取 MCP 使用申请
   * @param {Object} options 配置参数
   */
  authorizationList: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/authorizationList';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionauthorizationList', args, $.extend({}, base, options));
  },
  /**
   * 申请使用组织 MCP 连接
   * @param {Object} options 配置参数
   */
  apply: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/apply';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionapply', args, $.extend({}, base, options));
  },
  /**
   * 获取 Agent 可选择的 MCP 工具
   * @param {Object} options 配置参数
   */
  agentTools: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/agentTools';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionagentTools', args, $.extend({}, base, options));
  },
  /**
   * 将 MCP 连接添加到组织
   * @param {Object} options 配置参数
   */
  addToOrganization: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/addToOrganization';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionaddToOrganization', args, $.extend({}, base, options));
  },
};
export default MCP;
