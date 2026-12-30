export default {
  /**
   * 查询当前账号发起的后台作业。
   * @param {Object} args 请求参数
   * @param {string} args.projectId 组织 Id；为空时不限制组织，仍只查询当前登录账号发起的作业。
   * @param {} args.jobType
   * @param {} args.status
   * @param {string} args.startDate 创建日期起点，格式为 yyyy-MM-dd；按 UTC 当天零点起算，包含当天；为空时不限制。
   * @param {string} args.endDate 创建日期终点，格式为 yyyy-MM-dd；按 UTC 日期包含当天；为空时不限制。
   * @param {integer} args.pageIndex 页码，从 1 开始。
   * @param {integer} args.pageSize 每页数量，必须大于 0，默认 20。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   * @returns {Promise<Boolean, ErrorModel>}
   **/
  getJobs: function (args, options = {}) {
    return mdyAPI('BackgroundJob', 'GetJobs', args, options);
  },
  /**
   * 查询当前账号排队中和处理中的作业数量。
   * @param {Object} args 请求参数
   * @param {string} args.projectId 组织 Id；为空时不限制组织，仍只统计当前登录账号发起的作业。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   * @returns {Promise<Boolean, ErrorModel>}
   **/
  getSummary: function (args, options = {}) {
    return mdyAPI('BackgroundJob', 'GetSummary', args, options);
  },
  /**
   * 查询当前账号的作业详情。
   * @param {Object} args 请求参数
   * @param {string} args.jobId 作业 Id，由作业列表或创建响应取得，通常为 24 位十六进制 ObjectId。
   * @param {string} args.projectId 作业所属组织 Id，必须与作业记录匹配；详情和取消接口不支持跨组织省略此值。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   * @returns {Promise<Boolean, ErrorModel>}
   **/
  getJobDetail: function (args, options = {}) {
    return mdyAPI('BackgroundJob', 'GetJobDetail', args, options);
  },
  /**
   * 请求取消排队中或处理中的作业，应用多语言翻译除外。
   * @param {Object} args 请求参数
   * @param {string} args.jobId 作业 Id，由作业列表或创建响应取得，通常为 24 位十六进制 ObjectId。
   * @param {string} args.projectId 作业所属组织 Id，必须与作业记录匹配；详情和取消接口不支持跨组织省略此值。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   * @returns {Promise<Boolean, ErrorModel>}
   **/
  cancelJob: function (args, options = {}) {
    return mdyAPI('BackgroundJob', 'CancelJob', args, options);
  },
};
