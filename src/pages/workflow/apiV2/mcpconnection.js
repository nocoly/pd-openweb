import base, { controllerName } from './base';

/**
 * mcpconnection
 */
const mcpconnection = {
  /**
   * null
   * @param {Object} options 配置参数
   */
  updateToolEnabled: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/updateToolEnabled';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionupdateToolEnabled', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  updateOwners: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/updateOwners';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionupdateOwners', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  testAndSave: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/testAndSave';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectiontestAndSave', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  reviewAuthorization: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/reviewAuthorization';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionreviewAuthorization', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  removeFromOrganization: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/removeFromOrganization';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionremoveFromOrganization', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  refreshTools: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/refreshTools';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionrefreshTools', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  references: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/references';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionreferences', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  logs: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/logs';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionlogs', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  list: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/list';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionlist', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  get: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/get';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionget', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  delete: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/delete';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectiondelete', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  copy: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/copy';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectioncopy', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  authorizationList: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/authorizationList';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionauthorizationList', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  apply: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/apply';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionapply', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  agentTools: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/agentTools';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionagentTools', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  addToOrganization: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/mcpConnection/addToOrganization';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'mcpConnectionaddToOrganization', args, $.extend({}, base, options));
  },
};
export default mcpconnection;
