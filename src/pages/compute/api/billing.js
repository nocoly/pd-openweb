// 由 npm run api:compute 自动生成，请勿手动修改。
import request from './base';

export default {
  /**
   * 按组织和扣费流水号查询本笔明细；需该组织的账务权限
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.charge
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getOrgChargeDetail: ({ org, charge } = {}, options) =>
    request({ path: `/billing/orgs/${encodeURIComponent(org)}/charges/${encodeURIComponent(charge)}` }, options),
};
