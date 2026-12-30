// 由 npm run api:compute 自动生成，请勿手动修改。
import request from './base';

export default {
  /**
   * 读取 Compute 概览
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getOrgAppOverview: ({ org, app } = {}, options) =>
    request({ path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}` }, options),

  /**
   * 查看访问日志
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} [args.range]
   * @param {string} [args.cursor]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  listAppAccessLogs: ({ org, app, range, cursor } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/access-logs`,
        query: { range, cursor },
      },
      options,
    ),

  /**
   * 按日查询访问次数
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.from 开始日期，格式 YYYY-MM-DD。
   * @param {string} args.to 结束日期，格式 YYYY-MM-DD。
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getAppDailyAccessCounts: ({ org, app, from, to } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/billing/access-counts`,
        query: { from, to },
      },
      options,
    ),

  /**
   * 读取 Compute 消耗明细
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.from 开始日期，格式 YYYY-MM-DD。
   * @param {string} args.to 结束日期，格式 YYYY-MM-DD。
   * @param {string} args.granularity 汇总粒度：day（按日）、week（按周）、month（按月）。
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getAppUsageDetails: ({ org, app, from, to, granularity } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/billing/consumption`,
        query: { from, to, granularity },
      },
      options,
    ),

  /**
   * 查询部署历史
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  listAppDeployments: ({ org, app } = {}, options) =>
    request({ path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/deployments` }, options),

  /**
   * 读取单次部署详情
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.version
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getAppDeployment: ({ org, app, version } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/deployments/${encodeURIComponent(version)}`,
      },
      options,
    ),

  /**
   * 删除可移除的函数
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.fn
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）
   */
  deleteFunction: ({ org, app, fn } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/functions/${encodeURIComponent(fn)}`,
        method: 'DELETE',
      },
      options,
    ),

  /**
   * 读取函数源码
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.fn
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getFunctionCode: ({ org, app, fn } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/functions/${encodeURIComponent(fn)}/code`,
      },
      options,
    ),

  /**
   * 读取函数配置
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.fn
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getFunctionConfig: ({ org, app, fn } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/functions/${encodeURIComponent(fn)}/config`,
      },
      options,
    ),

  /**
   * 修改函数配置
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.fn
   * @param {object} args.body JSON 请求体
   * @param {string} [args.body.description]
   * @param {object} [args.body.env]
   * @param {string} [args.body.envRevision]
   * @param {boolean} [args.body.fixedEgress]
   * @param {number} [args.body.memorySize]
   * @param {number} [args.body.timeout]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）
   */
  updateFunctionConfig: ({ org, app, fn, body } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/functions/${encodeURIComponent(fn)}/config`,
        method: 'PATCH',
        body,
      },
      options,
    ),

  /**
   * 读取函数日志
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.fn
   * @param {string} [args.range]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getFunctionLogs: ({ org, app, fn, range } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/functions/${encodeURIComponent(fn)}/logs`,
        query: { range },
      },
      options,
    ),

  /**
   * 列出阶段版本、当前版本及部署历史
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.stage
   * @param {string} [args.deploymentHistory]
   * @param {boolean} [args.currentOnly]
   * @param {number} [args.page]
   * @param {number} [args.pageSize]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  listStageReleases: ({ org, app, stage, deploymentHistory, currentOnly, page, pageSize } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/managed-releases/${encodeURIComponent(stage)}`,
        query: { deploymentHistory, currentOnly, page, pageSize },
      },
      options,
    ),

  /**
   * 列出此版本的函数
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.stage
   * @param {string} args.release
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  listReleaseFunctions: ({ org, app, stage, release } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/managed-releases/${encodeURIComponent(stage)}/${encodeURIComponent(release)}/functions`,
      },
      options,
    ),

  /**
   * 读取版本函数源码
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.stage
   * @param {string} args.release
   * @param {string} args.fn
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getReleaseFunctionCode: ({ org, app, stage, release, fn } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/managed-releases/${encodeURIComponent(stage)}/${encodeURIComponent(release)}/functions/${encodeURIComponent(fn)}/code`,
      },
      options,
    ),

  /**
   * 读取版本函数运行配置
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.stage
   * @param {string} args.release
   * @param {string} args.fn
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getReleaseFunctionConfig: ({ org, app, stage, release, fn } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/managed-releases/${encodeURIComponent(stage)}/${encodeURIComponent(release)}/functions/${encodeURIComponent(fn)}/config`,
      },
      options,
    ),

  /**
   * 调整版本函数运行配置
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.stage
   * @param {string} args.release
   * @param {string} args.fn
   * @param {object} args.body JSON 请求体
   * @param {string} [args.body.description]
   * @param {object} [args.body.env]
   * @param {string} [args.body.envRevision]
   * @param {boolean} [args.body.fixedEgress]
   * @param {number} [args.body.memorySize]
   * @param {number} [args.body.timeout]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）、If-Match（请求必需）
   */
  updateReleaseFunctionConfig: ({ org, app, stage, release, fn, body } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/managed-releases/${encodeURIComponent(stage)}/${encodeURIComponent(release)}/functions/${encodeURIComponent(fn)}/config`,
        method: 'PATCH',
        body,
      },
      options,
    ),

  /**
   * 查看当前阶段函数日志
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.stage
   * @param {string} args.release
   * @param {string} args.fn
   * @param {string} [args.range]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getStageFunctionLogs: ({ org, app, stage, release, fn, range } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/managed-releases/${encodeURIComponent(stage)}/${encodeURIComponent(release)}/functions/${encodeURIComponent(fn)}/logs`,
        query: { range },
      },
      options,
    ),

  /**
   * 从选定版本恢复到当前正式版本
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.stage
   * @param {string} args.release
   * @param {string} args.fn
   * @param {string} args.currentRelease
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）、If-Match（请求必需）
   */
  restoreFunctionToProduction: ({ org, app, stage, release, fn, currentRelease } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/managed-releases/${encodeURIComponent(stage)}/${encodeURIComponent(release)}/functions/${encodeURIComponent(fn)}/restore`,
        method: 'POST',
        query: { currentRelease },
      },
      options,
    ),

  /**
   * 浏览网站目录；download=true 下载指定文件
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.stage
   * @param {string} args.release
   * @param {string} [args.path]
   * @param {boolean} [args.download]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getReleaseWebsiteFiles: ({ org, app, stage, release, path, download } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/managed-releases/${encodeURIComponent(stage)}/${encodeURIComponent(release)}/website/files`,
        query: { path, download },
        acceptsFile: true,
      },
      options,
    ),

  /**
   * 上传指定版本的网站文件
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.stage
   * @param {string} args.release
   * @param {string} args.path
   * @param {object} args.body JSON 请求体
   * @param {string} args.body.content
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）、If-Match（请求必需）
   */
  uploadReleaseWebsiteFile: ({ org, app, stage, release, path, body } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/managed-releases/${encodeURIComponent(stage)}/${encodeURIComponent(release)}/website/files`,
        method: 'PUT',
        query: { path },
        body,
      },
      options,
    ),

  /**
   * 从选定版本恢复到当前正式版本
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.stage
   * @param {string} args.release
   * @param {string} args.currentRelease
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）、If-Match（请求必需）
   */
  restoreWebsiteToProduction: ({ org, app, stage, release, currentRelease } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/managed-releases/${encodeURIComponent(stage)}/${encodeURIComponent(release)}/website/restore`,
        method: 'POST',
        query: { currentRelease },
      },
      options,
    ),

  /**
   * 查看访问和函数指标
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} [args.range]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getAppMetrics: ({ org, app, range } = {}, options) =>
    request(
      { path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/metrics`, query: { range } },
      options,
    ),

  /**
   * 查看已分配的云资源
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  listAppCloudResources: ({ org, app } = {}, options) =>
    request({ path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/resources` }, options),

  /**
   * 读取运行状态
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getAppRuntimeStatus: ({ org, app } = {}, options) =>
    request({ path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/runtime` }, options),

  /**
   * 切换公开访问或登录访问
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {object} args.body JSON 请求体
   * @param {boolean} args.body.auth
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）、If-Match（请求必需）
   */
  setAppAccessMode: ({ org, app, body } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/self-auth/access`,
        method: 'PUT',
        body,
      },
      options,
    ),

  /**
   * 读取认证函数固定出口
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getAuthFunctionFixedEgress: ({ org, app } = {}, options) =>
    request(
      { path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/self-auth/fixed-egress` },
      options,
    ),

  /**
   * 修改认证函数固定出口
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {object} args.body JSON 请求体
   * @param {boolean} args.body.fixedEgress
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）、If-Match（请求必需）
   */
  setAuthFunctionFixedEgress: ({ org, app, body } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/self-auth/fixed-egress`,
        method: 'PUT',
        body,
      },
      options,
    ),

  /**
   * 启用明道组织登录
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）、If-Match（请求必需）
   */
  enableMingdaoOrgLogin: ({ org, app } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/self-auth/mingdao/enable-v2`,
        method: 'POST',
      },
      options,
    ),

  /**
   * 调整身份源顺序
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {object} args.body JSON 请求体
   * @param {array} args.body.ids
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）
   */
  setAuthProviderOrder: ({ org, app, body } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/self-auth/order`,
        method: 'PUT',
        body,
      },
      options,
    ),

  /**
   * 列出身份源和当前访问策略
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  listAuthProviders: ({ org, app } = {}, options) =>
    request(
      { path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/self-auth/providers` },
      options,
    ),

  /**
   * 读取身份源配置及密钥设置状态
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.id
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getAuthProviderConfig: ({ org, app, id } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/self-auth/providers/${encodeURIComponent(id)}`,
      },
      options,
    ),

  /**
   * 保存身份源配置
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.id
   * @param {object} args.body JSON 请求体
   * @param {any} args.body.config
   * @param {string} [args.body.description]
   * @param {boolean} [args.body.enabled]
   * @param {string} args.body.id
   * @param {string} args.body.name
   * @param {string} args.body.provider
   * @param {number} [args.body.sortOrder]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）
   */
  saveAuthProviderConfig: ({ org, app, id, body } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/self-auth/providers/${encodeURIComponent(id)}`,
        method: 'PUT',
        body,
      },
      options,
    ),

  /**
   * 删除身份源
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.id
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）
   */
  deleteAuthProvider: ({ org, app, id } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/self-auth/providers/${encodeURIComponent(id)}`,
        method: 'DELETE',
      },
      options,
    ),

  /**
   * 读取任务进度
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.task
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getOrgAppTask: ({ org, app, task } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/tasks/${encodeURIComponent(task)}`,
      },
      options,
    ),

  /**
   * 删除指定静态资源
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} args.path
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   * @param {Object} [options.headers] Idempotency-Key（请求必需）
   */
  deleteWebsiteAsset: ({ org, app, path } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/website/assets`,
        method: 'DELETE',
        query: { path },
      },
      options,
    ),

  /**
   * 浏览网站目录；download=true 下载指定文件
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} [args.path]
   * @param {boolean} [args.download]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getWebsiteFiles: ({ org, app, path, download } = {}, options) =>
    request(
      {
        path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/website/files`,
        query: { path, download },
        acceptsFile: true,
      },
      options,
    ),

  /**
   * 读取网站根目录
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  listWebsiteRoots: ({ org, app } = {}, options) =>
    request({ path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/website/roots` }, options),

  /**
   * 浏览网站文件树
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.app
   * @param {string} [args.path]
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getWebsiteFileTree: ({ org, app, path } = {}, options) =>
    request(
      { path: `/admin/orgs/${encodeURIComponent(org)}/apps/${encodeURIComponent(app)}/website/tree`, query: { path } },
      options,
    ),

  /**
   * 汇总组织用量
   * @param {Object} args 请求参数
   * @param {string} args.org
   * @param {string} args.from 开始日期，格式 YYYY-MM-DD。
   * @param {string} args.to 结束日期，格式 YYYY-MM-DD。
   * @param {string} args.granularity 汇总粒度：day（按日）、week（按周）、month（按月）。
   * @param {Object} [options] 请求配置
   * @param {boolean} [options.silent] 是否禁止错误提示
   */
  getOrgUsageSummary: ({ org, from, to, granularity } = {}, options) =>
    request(
      { path: `/admin/orgs/${encodeURIComponent(org)}/billing/consumption`, query: { from, to, granularity } },
      options,
    ),
};
