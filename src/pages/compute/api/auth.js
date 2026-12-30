// 由 npm run api:compute 自动生成，请勿手动修改。
import request from './base';

export default {
  /**
   * 读取控制台登录与访问地址
   * @param {Object} args 请求参数
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getConsoleAuthConfig: (args, options) => request({ path: '/auth/config' }, options),
};
