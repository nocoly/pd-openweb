import base, { controllerName } from './base';

var crypto = {
  /**
   * 获取敏感信息加密公钥&lt;p&gt;全服务共用同一把公钥，不区分账号，前端可在有效期内缓存复用。未开启时只返回 enabled=false，前端据此降级为明文上送。
   *
   * @param {Object} args 请求参数
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   * @returns {Promise<Boolean, ErrorModel>}
   **/
  publicKey: function (args, options) {
    base.ajaxOptions.url = base.server(options) + 'crypto/publicKey';
    base.ajaxOptions.type = 'GET';
    return mdyAPI(controllerName, 'cryptopublicKey', args, $.extend(base, options));
  },
};

export default crypto;
