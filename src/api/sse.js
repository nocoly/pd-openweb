export default {
  /**
   * 检查人脸识别认证码状态
   * @param {Object} args 请求参数
   * @param {string} args.state 临时状态码
   * @param {string} args.projectId 认证实体Id  组织对应projectID
   * @param {integer} args.certSource 认证 的 来源 0个人认证 1企业认证
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   * @returns {Promise<Boolean, ErrorModel>}
   **/
  checkFaceCertSSE: function (args, options = {}) {
    return mdyAPI('sse/Certification', 'CheckFaceCertSSE', args, options);
  },
};
