import base, { controllerName } from './base';

var health = {
  /**
   *
   *
   * @param {Object} args 请求参数
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   * @returns {Promise<Boolean, ErrorModel>}
   **/
  check: function (args, options) {
    base.ajaxOptions.url = base.server(options) + 'health/check';
    base.ajaxOptions.type = 'GET';
    return mdyAPI(controllerName, 'healthcheck', args, $.extend(base, options));
  },
};

export default health;
