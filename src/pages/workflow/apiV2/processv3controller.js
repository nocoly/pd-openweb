import base, { controllerName } from './base';

/**
 * processv3controller
 */
const processv3controller = {
  /**
   * null
   * @param {Object} options 配置参数
   */
  createProcess: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'v3appworkflows', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {Object} options 配置参数
   */
  validate: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}/validate';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}validate', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {Object} options 配置参数
   */
  publishProcess: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}/publish';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}publish', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {Object} options 配置参数
   */
  createNodes: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}/nodes/batch';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}nodesbatch', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {Object} options 配置参数
   */
  discardDraft: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}/discard-draft';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}discard-draft', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {Object} options 配置参数
   */
  closeProcess: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}/close';
    base.ajaxOptions.type = 'POST';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}close', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {string} [args.version] null
   * @param {Object} options 配置参数
   */
  readProcess: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}';
    base.ajaxOptions.type = 'GET';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {Object} options 配置参数
   */
  deleteProcess_1: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}';
    base.ajaxOptions.type = 'DELETE';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {Object} options 配置参数
   */
  updateProcessInfo: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}';
    base.ajaxOptions.type = 'PATCH';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {string} [args.node_id] *null
   * @param {Object} options 配置参数
   */
  readNode: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}/nodes/{node_id}';
    base.ajaxOptions.type = 'GET';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}nodes{node_id}', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {string} [args.node_id] *null
   * @param {Object} options 配置参数
   */
  deleteNode: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}/nodes/{node_id}';
    base.ajaxOptions.type = 'DELETE';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}nodes{node_id}', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.workflow_id] *null
   * @param {string} [args.node_id] *null
   * @param {Object} options 配置参数
   */
  updateNode: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/{workflow_id}/nodes/{node_id}';
    base.ajaxOptions.type = 'PATCH';
    return mdyAPI(controllerName, 'v3appworkflows{workflow_id}nodes{node_id}', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {Object} options 配置参数
   */
  smsTemplates: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/sms-templates';
    base.ajaxOptions.type = 'GET';
    return mdyAPI(controllerName, 'v3appworkflowssms-templates', args, $.extend({}, base, options));
  },
  /**
   * null
   * @param {string} [args.triggerType] null
   * @param {boolean} [args.published] null
   * @param {Object} options 配置参数
   */
  listProcesses: function (args, options) {
    base.ajaxOptions.url = base.server(options) + '/v3/app/workflows/list';
    base.ajaxOptions.type = 'GET';
    return mdyAPI(controllerName, 'v3appworkflowslist', args, $.extend({}, base, options));
  },
};
export default processv3controller;
