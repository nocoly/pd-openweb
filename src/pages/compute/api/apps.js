// 由 npm run api:compute 自动生成，请勿手动修改。
import request from './base';

export default {
  /**
   * 查询本人或所选组织的 Compute；可按状态、创建者及来源分页
   * @param {Object} args 请求参数
   * @param {number} [args.page]
   * @param {number} [args.pageSize]
   * @param {string} [args.keyword]
   * @param {string} [args.status]
   * @param {string} [args.creatorId]
   * @param {string} [args.sortBy]
   * @param {string} [args.sortOrder]
   * @param {boolean} [args.createdByMe]
   * @param {string} [args.createSource]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] X-HAP-Compute-Org
   */
  listApps: (
    { page, pageSize, keyword, status, creatorId, sortBy, sortOrder, createdByMe, createSource } = {},
    options,
  ) =>
    request(
      {
        path: '/apps',
        query: { page, pageSize, keyword, status, creatorId, sortBy, sortOrder, createdByMe, createSource },
      },
      options,
    ),

  /**
   * 读取当前成员可见的计费账户
   * @param {Object} args 请求参数
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] X-HAP-Compute-Org
   */
  getBillingAccount: (args, options) => request({ path: '/apps/billing/account' }, options),

  /**
   * 按代次查找 Compute 名称和访问地址
   * @param {Object} args 请求参数
   * @param {string} args.incarnation
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] X-HAP-Compute-Org
   */
  getAppByIncarnation: ({ incarnation } = {}, options) =>
    request({ path: `/apps/id/${encodeURIComponent(incarnation)}` }, options),

  /**
   * 读取 Compute 详情和当前状态
   * @param {Object} args 请求参数
   * @param {string} args.app
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] X-HAP-Compute-Org
   */
  getAppDetails: ({ app } = {}, options) => request({ path: `/apps/${encodeURIComponent(app)}` }, options),

  /**
   * 修改 Compute 显示名称或说明
   * @param {Object} args 请求参数
   * @param {string} args.app
   * @param {object} args.body JSON 请求体
   * @param {string} [args.body.description]
   * @param {string} [args.body.displayName]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] X-HAP-Compute-Org、If-Match
   */
  updateAppMetadata: ({ app, body } = {}, options) =>
    request({ path: `/apps/${encodeURIComponent(app)}`, method: 'PATCH', body }, options),

  /**
   * 删除当前代次的 Compute
   * @param {Object} args 请求参数
   * @param {string} args.app
   * @param {object} [args.body] JSON 请求体
   * @param {boolean} [args.body.removeFromActive]
   * @param {string} [args.body.confirmName]
   * @param {string} [args.body.originalOperation]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] X-HAP-Compute-Org、Idempotency-Key（请求必需）、If-Match
   */
  deleteApp: ({ app, body } = {}, options) =>
    request({ path: `/apps/${encodeURIComponent(app)}`, method: 'DELETE', body }, options),

  /**
   * 暂停或开启 Compute
   * @param {Object} args 请求参数
   * @param {string} args.app
   * @param {object} args.body JSON 请求体
   * @param {boolean} args.body.enabled
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] X-HAP-Compute-Org、Idempotency-Key（请求必需）、If-Match（请求必需）
   */
  setAppEnabled: ({ app, body } = {}, options) =>
    request({ path: `/apps/${encodeURIComponent(app)}/control`, method: 'POST', body }, options),

  /**
   * 按任务编号查询进度和结果
   * @param {Object} args 请求参数
   * @param {string} args.app
   * @param {string} args.task
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] X-HAP-Compute-Org
   */
  getAppTask: ({ app, task } = {}, options) =>
    request({ path: `/apps/${encodeURIComponent(app)}/tasks/${encodeURIComponent(task)}` }, options),
};
