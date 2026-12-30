/**
 * 该文件由 scripts/agentApiGen.js 自动生成,请勿手动编辑。
 * 如需更新: npm run api:agent
 */
export default {
  /**
   * 赠送一笔免费额度(充值系统在充值成功后回调)。以 `orderId` 幂等,重复回调不二次赠送。
   * @param {Object} args 请求参数
   * @param {string} args.projectId 组织 ID(必传)。
   * @param {string} args.orderId 充值系统订单号(必传,幂等键)。
   * @param {number} args.bonusCredits 赠送的免费信用点(必传,> 0;由充值系统按活动规则算好直传)。
   * @param {string} args.expiresAt 过期时刻(可选;不传=永久有效)。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentBillingGrant: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/billing/grant',
      method: 'POST',
    });
  },

  /**
   * 作废一笔赠送(订单失效时回调)。把对应赠送桶置 `voided`,剩余额立即失效(已消耗不追回),幂等。 桶尚不存在(void 先于 grant 到达)→ 建作废占位,挡掉后到的同 orderId 赠送。
   * @param {Object} args 请求参数
   * @param {string} args.projectId 组织 ID(必传)。
   * @param {string} args.orderId 充值系统订单号(必传)。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentBillingGrantVoid: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/billing/grant/void',
      method: 'POST',
    });
  },

  /**
   * 幂等原子扣减组织免费信用点（套餐桶 → FIFO 有效赠送桶，部分抵扣语义；余额为 0 返回 200 + success=false）。
   * @param {Object} args 请求参数
   * @param {string} args.orderId 调用方扣款唯一单号（必传，兼幂等键）。
   * @param {string} args.projectId 组织 ID（必传）。
   * @param {number} args.amount 本次请求扣减的免费信用点（必传，> 0）。
   * @param {string} args.scene 账单「产品类型」scene code（必传，须已在 `Billing.SceneLabels` 中配置且非 `hdp-*`）。
   * @param {string} args.accountId 可选：触发人账号 ID（传入时账单列表展示创建人姓名头像）。
   * @param {string} args.appId 可选：归属应用 ID。
   * @param {string} args.remark 可选：备注说明。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentBillingInternalFreeCreditsDeduct: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/billing/internal/free-credits/deduct',
      method: 'POST',
    });
  },

  /**
   * 按自然月汇总免费额度消耗。request.ProjectId 留空=全平台(所有组织汇总);传则钻取单组织。 StartDate/EndDate 为 `yyyy-MM-dd`(含首尾整天)。返回按月明细并<b>补齐区间内空月份</b>(与 MDAPI 一致)。
   * @param {Object} args 请求参数
   * @param {string} args.projectId 组织 ID(可选;留空 = 全平台所有组织汇总)。
   * @param {string} args.startDate 开始日期(必传,`yyyy-MM-dd`,含当天)。
   * @param {string} args.endDate 结束日期(必传,`yyyy-MM-dd`,含当天整天)。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentBillingInternalMonthlyFreeConsumption: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/billing/internal/monthly-free-consumption',
      method: 'POST',
    });
  },

  /**
   * V4.0：用户主动取消同 sessionId 的活跃 Agent 执行（典型场景：build-app-agent 搭建中途点"停止搭建"）。 鉴权由 service 层 M:MD.AgentService.Core.Agenting.Abstractions.IAgentApplicationService.CancelAsync(MD.AgentService.Core.Agenting.Contracts.AgentCancelRequest,System.Threading.CancellationToken) 内部用 accountId 拼 registry key 隐式完成—— 跨账号自然 NotFound（返回 not_in_flight），无需额外 403 分支。 详见 docs/architecture/api-design.md §10.1。 匿名取消必须先确认签发登记有效，不续期；随后才派生匿名身份并按原账号隔离逻辑取消。
   * @param {Object} args 请求参数
   * @param {string} args.sessionId 要取消的会话 ID。后端用此值 + 当前用户的 accountId 拼出 registry key（与 checkpoint 同口径）， 在 MD.AgentService.Core.Agenting.Abstractions.IAgentExecutionRegistry 中查找活跃 CTS 触发取消。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentCancel: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/cancel',
      method: 'POST',
    });
  },

  /**
   * 路由并执行已配置的 Agent，同步返回完整 ExecuteAgentResponse。
   * @param {Object} args 请求参数
   * @param {string} args.message 用户输入的原始消息。
   * @param {Object} args.codeReview
   * @param {array} args.attachments V2.10 新增：随本轮消息一起提交的附件列表。null / 空数组视为无附件。 合法性判定升级为「Message / Attachments / CheckpointId 至少一个非空」， 即：纯图片无文字的场景也允许。
   * @param {string} args.agentName 外部显式指定执行的 Agent 名称；存在时优先执行该 Agent。
   * @param {string} args.sessionId 当前请求所属的会话标识。
   * @param {string} args.websiteId 可选网站定位引用，不能作为授权；缺省时网站Agent按当前账号/组织/会话查唯一站点。
   * @param {string} args.language V5.12.4：客户端 UI 选定的界面语言（BCP-47 标签，如 `en` / `zh-CN` / `zh-TW` / `ja` / `th` / `ms`）。 作为会话语言的**权威源**（优先级高于启发式检测）：写了即按它注入 `{{session.language}}` 并冻结，天然覆盖启发式分不开的简繁 / 马来语等。 安全：该值会进 system prompt，MD.AgentService.Core.Agenting.Services.SessionMemory.SessionLanguageResolver 仅放行 BCP-47 形态（字母 + 可选 -子标签），不合法一律忽略、回落检测，杜绝经此字段注入任意文本。 空 / 不合法时回落 ② 会话粘性检测值 → ③ 启发式检测当前消息。
   * @param {string} args.projectId V3.4.5：当前请求关联的明道网络/组织 ID（顶层显式传参）。 与 MD.AgentService.Core.Agenting.Contracts.ExecuteAgentRequest.Context["projectId"] 等价，但更显眼且类型固定为 string。 优先级（在 ICurrentUserContext.InitializeProjectId 实现里生效）： HTTP query `?projectId=` → 本字段 → `Context["projectId"]` → null。 服务端在 AgentApplicationService 入口完成装配，下游统一通过 ICurrentUserContext.ProjectId 取。
   * @param {string} args.appId 当前请求的应用归属，用于修订作用域校验、快照隔离及计费。 前端当前应用从 Context.currentApp.appId 解析；未提供 currentApp 时，节点调用及 Build 内部 可显式传递本字段或 Context.appId。defaultAppId 已移除，修订入口不能用内部字段替代 currentApp。 本字段不参与计划指纹，解析结果不得写回 Context；Build 首建的应用 ID 仍由执行期回填。
   * @param {string} args.captchaTicket V5.6：腾讯云图形验证码票据（前端验证码组件回吐的 ticket）。仅匿名访问 allowAnonymous agent 且触发验证码阈值时需要； 登录用户无需携带。与 MD.AgentService.Core.Agenting.Contracts.ExecuteAgentRequest.CaptchaRandstr 成对，由匿名访问闸调腾讯云校验。
   * @param {string} args.captchaRandstr V5.6：腾讯云图形验证码随机串（randstr），与 MD.AgentService.Core.Agenting.Contracts.ExecuteAgentRequest.CaptchaTicket 成对提交。
   * @param {string} args.regenerateFromMessageId V6.3 重新生成：要重跑的那条 <b>assistant</b> 消息 ID。传了它即进入「重新生成」语义—— 服务端取该条同轮的 user 提问原文重跑（重走路由），成功后删除「该条及其之后」的全部消息。
   * @param {boolean} args.forceReroute 是否显式要求重新路由。
   * @param {boolean} args.forceRefresh V5.9.2：是否强制刷新（对应前端「强制刷新」按钮）。仅对启用了 V5.9 响应缓存（`responseCache.enabled`）的 agent 有意义： `true` 时<b>跳过缓存读、强制走 LLM 重新生成</b>，但仍把新结果<b>写回缓存</b>（覆盖旧值，后续普通请求命中刷新后的答案）。 按「意图」命名而非缓存实现——调用方只表达「我要新的」，不必知道背后有缓存。不参与 cache key（控制开关，非语义输入）。
   * @param {object} args.context 传递给 Agent 的附加上下文数据。
   * @param {Object} args.confirmation
   * @param {string} args.routedIntent V4.2.1：服务端内部装配的"续传/重建"意图（`WorkflowConstants.RoutedIntents`：resume / rebuild）。 由 `AgentApplicationService` 在进可恢复 a2a 前按 LLM 分类器/关键词写入，executor 据此分流； 前端传入无效（不参与 JSON 绑定的业务语义，服务端覆盖）。null = 未判定，引擎按默认续传。
   * @param {string} args.routedIntentConfidence V5.19：MD.AgentService.Core.Agenting.Contracts.ExecuteAgentRequest.RoutedIntent 的置信度（`WorkflowConstants.IntentConfidence`：high / low）。 由 `AgentApplicationService` 同 RoutedIntent 一起写入（二者恒同时设/同时清，不会单独为 null）； 分级：unrelated+high → 静默重路由；resume/rebuild 的 low → 弹层；unrelated 不在 executor 弹（需 none_of_these）。 null = 未判定（非 high 也非 low）→ **不重路由、不弹层 → 等价 resume 默认走（保守）**；不是"视为 high"。
   * @param {string} args.checkpointId 用于工作流恢复的 checkpoint 标识。前端可通过该字段提交上次中断时返回的 checkpointId， 服务端将从 checkpoint 存储中读取最后状态并继续执行。
   * @param {string} args.artifactId V3.0：客户端可显式指定本轮操作的 artifact ID。空时由 AgentApplicationService 自动选择 / 创建。
   * @param {string} args.basedOnVersionId V3.0：客户端可显式指定本轮 fork draft 时基于哪个版本（label 或 versionId）。 空时优先走 LLM 意图识别，再回落到 active。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentExecute: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/execute',
      method: 'POST',
    });
  },

  /**
   * 路由并以 SSE（text/event-stream）方式流式执行已配置的 Agent；同源 text-delta / subagent-text-delta / reasoning-delta（V3.5）事件按 MD.AgentService.API.Controllers.AgentController.MessageDeltaFlushWindowMs 窗口合并下发。
   * @param {Object} args 请求参数
   * @param {string} args.message 用户输入的原始消息。
   * @param {Object} args.codeReview
   * @param {array} args.attachments V2.10 新增：随本轮消息一起提交的附件列表。null / 空数组视为无附件。 合法性判定升级为「Message / Attachments / CheckpointId 至少一个非空」， 即：纯图片无文字的场景也允许。
   * @param {string} args.agentName 外部显式指定执行的 Agent 名称；存在时优先执行该 Agent。
   * @param {string} args.sessionId 当前请求所属的会话标识。
   * @param {string} args.websiteId 可选网站定位引用，不能作为授权；缺省时网站Agent按当前账号/组织/会话查唯一站点。
   * @param {string} args.language V5.12.4：客户端 UI 选定的界面语言（BCP-47 标签，如 `en` / `zh-CN` / `zh-TW` / `ja` / `th` / `ms`）。 作为会话语言的**权威源**（优先级高于启发式检测）：写了即按它注入 `{{session.language}}` 并冻结，天然覆盖启发式分不开的简繁 / 马来语等。 安全：该值会进 system prompt，MD.AgentService.Core.Agenting.Services.SessionMemory.SessionLanguageResolver 仅放行 BCP-47 形态（字母 + 可选 -子标签），不合法一律忽略、回落检测，杜绝经此字段注入任意文本。 空 / 不合法时回落 ② 会话粘性检测值 → ③ 启发式检测当前消息。
   * @param {string} args.projectId V3.4.5：当前请求关联的明道网络/组织 ID（顶层显式传参）。 与 MD.AgentService.Core.Agenting.Contracts.ExecuteAgentRequest.Context["projectId"] 等价，但更显眼且类型固定为 string。 优先级（在 ICurrentUserContext.InitializeProjectId 实现里生效）： HTTP query `?projectId=` → 本字段 → `Context["projectId"]` → null。 服务端在 AgentApplicationService 入口完成装配，下游统一通过 ICurrentUserContext.ProjectId 取。
   * @param {string} args.appId 当前请求的应用归属，用于修订作用域校验、快照隔离及计费。 前端当前应用从 Context.currentApp.appId 解析；未提供 currentApp 时，节点调用及 Build 内部 可显式传递本字段或 Context.appId。defaultAppId 已移除，修订入口不能用内部字段替代 currentApp。 本字段不参与计划指纹，解析结果不得写回 Context；Build 首建的应用 ID 仍由执行期回填。
   * @param {string} args.captchaTicket V5.6：腾讯云图形验证码票据（前端验证码组件回吐的 ticket）。仅匿名访问 allowAnonymous agent 且触发验证码阈值时需要； 登录用户无需携带。与 MD.AgentService.Core.Agenting.Contracts.ExecuteAgentRequest.CaptchaRandstr 成对，由匿名访问闸调腾讯云校验。
   * @param {string} args.captchaRandstr V5.6：腾讯云图形验证码随机串（randstr），与 MD.AgentService.Core.Agenting.Contracts.ExecuteAgentRequest.CaptchaTicket 成对提交。
   * @param {string} args.regenerateFromMessageId V6.3 重新生成：要重跑的那条 <b>assistant</b> 消息 ID。传了它即进入「重新生成」语义—— 服务端取该条同轮的 user 提问原文重跑（重走路由），成功后删除「该条及其之后」的全部消息。
   * @param {boolean} args.forceReroute 是否显式要求重新路由。
   * @param {boolean} args.forceRefresh V5.9.2：是否强制刷新（对应前端「强制刷新」按钮）。仅对启用了 V5.9 响应缓存（`responseCache.enabled`）的 agent 有意义： `true` 时<b>跳过缓存读、强制走 LLM 重新生成</b>，但仍把新结果<b>写回缓存</b>（覆盖旧值，后续普通请求命中刷新后的答案）。 按「意图」命名而非缓存实现——调用方只表达「我要新的」，不必知道背后有缓存。不参与 cache key（控制开关，非语义输入）。
   * @param {object} args.context 传递给 Agent 的附加上下文数据。
   * @param {Object} args.confirmation
   * @param {string} args.routedIntent V4.2.1：服务端内部装配的"续传/重建"意图（`WorkflowConstants.RoutedIntents`：resume / rebuild）。 由 `AgentApplicationService` 在进可恢复 a2a 前按 LLM 分类器/关键词写入，executor 据此分流； 前端传入无效（不参与 JSON 绑定的业务语义，服务端覆盖）。null = 未判定，引擎按默认续传。
   * @param {string} args.routedIntentConfidence V5.19：MD.AgentService.Core.Agenting.Contracts.ExecuteAgentRequest.RoutedIntent 的置信度（`WorkflowConstants.IntentConfidence`：high / low）。 由 `AgentApplicationService` 同 RoutedIntent 一起写入（二者恒同时设/同时清，不会单独为 null）； 分级：unrelated+high → 静默重路由；resume/rebuild 的 low → 弹层；unrelated 不在 executor 弹（需 none_of_these）。 null = 未判定（非 high 也非 low）→ **不重路由、不弹层 → 等价 resume 默认走（保守）**；不是"视为 high"。
   * @param {string} args.checkpointId 用于工作流恢复的 checkpoint 标识。前端可通过该字段提交上次中断时返回的 checkpointId， 服务端将从 checkpoint 存储中读取最后状态并继续执行。
   * @param {string} args.artifactId V3.0：客户端可显式指定本轮操作的 artifact ID。空时由 AgentApplicationService 自动选择 / 创建。
   * @param {string} args.basedOnVersionId V3.0：客户端可显式指定本轮 fork draft 时基于哪个版本（label 或 versionId）。 空时优先走 LLM 意图识别，再回落到 active。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentExecuteStream: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/execute/stream',
      method: 'POST',
      isStream: true,
    });
  },

  /**
   * 测试指定供应商/模型的一项能力；缺省自动创建单项run并生成独立诊断ZIP。
   * @param {Object} args 请求参数
   * @param {string} args.apiType 本次测试协议：chat_completions（缺省）、responses或anthropic；只在受控探针内覆盖SDM。Anthropic不开放图片、嵌入、服务端联网及业务兼容测试。
   * @param {string} args.providerId 供应商唯一标识（SDM 侧主键）。必填。
   * @param {string} args.providerModel 本次测试使用的模型名。必填。 ⚠️ 必须是<b>供应商侧</b>模型名（`ModelProvider.provider_model`，如 `deepseek-v4-pro`）， <b>不是</b>平台展示名（`Model.name`，如 `DeepSeek-v4-pro`）。填成展示名时上游返回 404， 探针会报 `model_not_found` 并在 hint 里提示该区别。
   * @param {string} args.check 测哪一项。必填。<b>合法值取决于 MD.AgentService.Core.Agenting.Contracts.ProviderProbeRequest.ModelMode</b>： <list type="bullet"><item>`chat`（缺省）：基础项`connectivity` / `text` / `non_streaming` / `streaming` / `image` / `tools` / `reasoning` / `structured_output`，以及Agent兼容项 `tool_continuation` / `app_planning` / `data_query` / `app_build` （见 MD.AgentService.Core.Agenting.Constants.ProviderProbeConstants.Checks）</item><item>`embedding`：`connectivity` / `vector` / `dimension` （见 MD.AgentService.Core.Agenting.Constants.EmbeddingProbeConstants.Checks）</item></list> 两套值<b>不相交</b>（除 `connectivity` 外），跨模式填写按 `params_invalid` 拒绝， <b>不会</b>被静默接受后返回一个看似正常的结果。
   * @param {string} args.modelMode 被测模型的类别：`chat`（缺省）或 `embedding`。可选。 缺省即对话模型，<b>已对接的前端不传此字段行为完全不变</b>（向后兼容）。 取值镜像 SDM 的 `ModelMode` 枚举，见 MD.AgentService.Core.Agenting.Constants.ProviderProbeConstants.ModelModes。
   * @param {Object} args.extraBody
   * @param {Object} args.webSearchTools
   * @param {Object} args.reasoningTest
   * @param {string} args.runId 可选测试批次ID；正式登录链路缺省时服务端自动创建只包含当前check的单项run。
   * @param {string} args.projectId Agent兼容测试所属组织。`app_planning`/`data_query`/`app_build`必填；基础能力与 `tool_continuation`可省略。服务端会用当前登录账号反向校验组织成员关系。
   * @param {array} args.attachments 应用规划测试可选附件，完全复用生产Agent附件契约。首版只允许文档附件，避免把独立Vision能力 混入应用规划兼容结论；其它check携带附件按参数错误拒绝。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentProvidersTestCapabilities: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/providers/test-capabilities',
      method: 'POST',
    });
  },

  /**
   * 创建一轮完整测试run；单项调用不传runId时由test-capabilities自动创建。
   * @param {Object} args 请求参数
   * @param {string} args.apiType 本run固定协议：chat_completions（缺省）、responses或anthropic；单项必须与run一致，能力范围分别校验。
   * @param {string} args.providerId 供应商唯一标识。
   * @param {string} args.providerModel 供应商侧模型名。
   * @param {string} args.modelMode 模型类别：chat（缺省）或embedding。
   * @param {array} args.checks 本run计划执行的合法check集合。
   * @param {string} args.projectId Agent兼容run绑定的组织；仅计划包含应用规划、数据查询或应用搭建时必填。
   * @param {Object} args.webSearchTools
   * @param {array} args.reasoningTests 本run计划的推理子项；不传时沿旧check契约。
   * @param {Object} args.defaultReasoningTest
   * @param {Object} args.extraBody
   * @param {array} args.attachments 应用规划测试的附件集合；服务端只保存集合哈希，不保存URL或文件元数据。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentProvidersTestRuns: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/providers/test-runs',
      method: 'POST',
    });
  },

  /**
   * 完成run并生成包含全部attempt的总ZIP；重复调用幂等返回。
   * @param {Object} args 请求参数
   * @param {string} args.runId 待聚合run标识。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentProvidersTestRunsComplete: function (args = {}, options = {}) {
    const { runId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/providers/test-runs/${encodeURIComponent(runId)}/complete`,
      method: 'POST',
    });
  },

  /**
   * V5.7：免登录会话「转正」认领（需登录）。把匿名账户名下、该 sessionId 的 artifact + 会话历史改派给当前登录账号， 之后用产品版 `app-plan-builder`（带租户 / 计费）以 artifactId + 原 sessionId 续聊 / 续建。 故意不走匿名旁路（MD.AgentService.Core.Agenting.Contracts.SessionClaimRequest 不实现 IAgentNameCarrier）→ 无登录态由 `[Authorize]` 拦回 401； 租户非成员由 service 抛 PermissionException、经 AppFilter 映射 403。
   * @param {Object} args 请求参数
   * @param {string} args.sessionId 待认领的匿名会话 id（前端 bootstrap 时由后端签发、整段复用的那个）。必填。
   * @param {string} args.projectId 认领归属的组织 id（必填）。复用 V5.1 租户校验确认登录账号隶属该组织，防认领进非自己组织。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentSessionClaim: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/session-claim',
      method: 'POST',
    });
  },

  /**
   * 会话改名：把 sessionId 在会话列表里展示的标题（FirstMessage）改为请求体里的 title。 sessionId 必须属于当前登录用户，越权 / 不存在一律 404 不区分；title 必填非空白且 ≤ 100 字，超界 400。
   * @param {Object} args 请求参数
   * @param {string} args.sessionId 会话标识（路径参数），必须属于当前登录用户。
   * @param {string} args.title 新标题（必填、非空白）。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentSessionsRename: function (args = {}, options = {}) {
    const { sessionId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/sessions/${encodeURIComponent(sessionId)}/rename`,
      method: 'POST',
    });
  },

  /**
   * V3.4：手动重摘 session 摘要。清掉 summary 子文档，下一次 InvocationCompleted 抢锁后从 0 重摘。 用途：摘要质量异常 / 字段损坏时救场；不会同步触发摘要生成（异步由 InvocationCompleted hook 触发）。
   * @param {Object} args 请求参数
   * @param {string} args.sessionId 会话标识（路径参数），必须属于当前登录用户；越权一律 404 不区分"不存在"与"他人所有"。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentSessionsResummarize: function (args = {}, options = {}) {
    const { sessionId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/sessions/${encodeURIComponent(sessionId)}/resummarize`,
      method: 'POST',
    });
  },

  /**
   * V6.0 统一分享模型：创建分享实体（登录态）。校验通过后落库 `agent_session_shares` 并返回 `shareId`， 前端随后把 `shareId` 登记为 MDAPI `appentityshare.SourceId` 完成分享创建（两步流程，见设计文档 §6.1）。
   * @param {Object} args 请求参数
   * @param {string} args.scope 可见范围三态（见 MD.AgentService.Core.Agenting.Abstractions.SessionShareScopes）： `public`（默认，任何人可看）/ `login`（任何登录用户可看，不校验组织成员）/ `org`（仅目标组织成员可看）。
   * @param {string} args.projectId 可见范围目标组织 ID；仅 `scope=org` 时必填，其余 scope 不得携带。
   * @param {string} args.sessionId 来源会话标识（必填，必须属于当前登录用户）。一个分享只对应一个会话。
   * @param {array} args.messageIds 选中的消息 id 列表；省略 / 空 = 整会话分享，非空 = 只分享这些消息（≤100 条）。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentSessionsShares: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/sessions/shares',
      method: 'POST',
    });
  },

  /**
   * V6.1 分享「继续对话」:登录访客带着分享看到的内容,在<b>自己的新会话</b>里继续和该 agent 对话。 授权链复用读取那把闸(clientId Header + CheckShare + 加载实体 + 未知 scope/软删 fail-closed),但 <b>scope 门校验主体换成 [Authorize] 登录 accountId</b>(权威身份,见 M:MD.AgentService.API.Controllers.SessionHistoryController.ResolveShareContextAsync(System.String,System.Threading.CancellationToken,System.String) 的 scopeGateAccountId)。自我分享(登录访客==owner)直接返回原会话不 fork;否则快照 fork 出归属访客的新会话。 详见 docs/architecture/mingo-session-share-design.md §9.4。
   * @param {Object} args 请求参数
   * @param {string} args.shareId 分享实体标识(路径参数),即创建接口返回、登记到 MDAPI SourceId 的 shareId。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentSessionsSharesContinue: function (args = {}, options = {}) {
    const { shareId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/sessions/shares/${encodeURIComponent(shareId)}/continue`,
      method: 'POST',
    });
  },

  /**
   * V5.7：申请临时匿名会话 token（官网免登录漏斗入口）。鉴权层只放行 `allowAnonymous` agent 的无登录请求； 本 action 顺序：① agentName 必填 → ② 显式校验目标 agent `AllowAnonymous`（覆盖登录用户也来调的情况）→ ③ bootstrap 按 client IP 的验证码闸（超 IP 阈值要求验证码，挡「重复申请会话刷量」）→ ④ 生成高熵 sessionId + Redis 登记（TTL 15min，绑定 agentName）。 bootstrap 按 client IP 的限流由 RateLimitMiddleware（Public 档）兜底。
   * @param {Object} args 请求参数
   * @param {string} args.agentName 显式点名的目标 Agent（必填）。须为 `allowAnonymous:true` 的 agent；签发的 sessionId 与该 agentName 绑定， 后续 execute / upload-token 必须用同一 agentName，否则被匿名访问闸拒（防「拿给 agent A 申请的 session 调 agent B」）。
   * @param {string} args.captchaTicket V5.7：腾讯云图形验证码 ticket（条件必填）。bootstrap 端按 <b>client IP</b> 计验证码阈值——同一 IP 申请会话超过 该 agent `captcha.triggerAfter` 次后必带，与 MD.AgentService.Core.Agenting.Contracts.SessionTokenRequest.CaptchaRandstr 成对。前 N 次免验。
   * @param {string} args.captchaRandstr V5.7：腾讯云图形验证码 randstr（条件必填），与 MD.AgentService.Core.Agenting.Contracts.SessionTokenRequest.CaptchaTicket 成对。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentSessionToken: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/session-token',
      method: 'POST',
    });
  },

  /**
   * V5.6.1：匿名批量上传 token 发放（官网免登录漏斗）。鉴权层只放行 `allowAnonymous` agent 的匿名请求； 本 action 顺序：① 验证码阈值闸（与 execute 共享计数）+ 合成匿名身份 → ② 数量上限（MaxCount）→ ③ 独立发 token 限流（ma:rl:upload，按 IP）→ ④ 逐文件签发受限 Qiniu 上传 token。 响应字段对齐 MDAPI `api/Qiniu/GetUploadToken`（`data[]` + `state`）。
   * @param {Object} args 请求参数
   * @param {string} args.agentName 显式点名的目标 Agent（必填）。鉴权层据此判定是否 `allowAnonymous`；匿名请求不走自动路由。
   * @param {array} args.files 本次申请上传 token 的文件列表。条数受 `FileStore.AnonymousUpload.MaxCount` 约束。
   * @param {string} args.sessionId 前端匿名会话 id（可选）：仅用于合成匿名 telemetry 身份 / 日志串联，不持久化历史。
   * @param {string} args.captchaTicket 腾讯云图形验证码 ticket（条件必填）：当该 IP 超过验证码阈值时需携带，与 MD.AgentService.Core.Agenting.Contracts.UploadTokenRequest.CaptchaRandstr 成对。
   * @param {string} args.captchaRandstr 腾讯云图形验证码 randstr（条件必填），与 MD.AgentService.Core.Agenting.Contracts.UploadTokenRequest.CaptchaTicket 成对。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentUploadToken: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/upload-token',
      method: 'POST',
    });
  },

  /**
   * V5.6.2：匿名语音输入凭证发放（官网免登录漏斗输入框语音输入）。鉴权层只放行 `allowAnonymous` agent 的匿名请求； 本 action 顺序：① agentName 必填 + 公开漏斗 sessionId 必传 → ② 验证码阈值闸（scene=voice 独立计数）+ 合成匿名身份 → ③ 独立发凭证限流（ma:rl:voice，按 sessionId）→ ④ gRPC 代理 MD.OCR 取腾讯 ASR STS 临时凭证。 凭证字段对齐 MDAPI `Mingo/GetFederationToken`（`token/tmpSecretId/tmpSecretKey/expiredTime/expiration/appId`）+ `state` 信封。
   * @param {Object} args 请求参数
   * @param {string} args.agentName 显式点名的目标 Agent（必填）。鉴权层据此判定是否 `allowAnonymous`；匿名请求不走自动路由。
   * @param {string} args.sessionId 后端签发的匿名会话 id（`allowAnonymous` agent 必填）：先调 `POST /api/agent/session-token` 获取， 匿名访问闸据此校验有效性 + 计发凭证限流 / 验证码维度。
   * @param {string} args.captchaTicket 腾讯云图形验证码 ticket（条件必填）：当该会话超过验证码阈值时需携带，与 MD.AgentService.Core.Agenting.Contracts.VoiceTokenRequest.CaptchaRandstr 成对。
   * @param {string} args.captchaRandstr 腾讯云图形验证码 randstr（条件必填），与 MD.AgentService.Core.Agenting.Contracts.VoiceTokenRequest.CaptchaTicket 成对。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  agentVoiceToken: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/voice-token',
      method: 'POST',
    });
  },

  /**
   * 兼容 CopilotKit REST runtime 的 agent connect 入口。
   * @param {Object} args 请求参数
   * @param {string} args.agentId 目标 agent 名称（路径参数）；当前实现仅做握手探测，不实际使用该值
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  aguiAgentConnect: function (args = {}, options = {}) {
    const { agentId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agui/agent/${encodeURIComponent(agentId)}/connect`,
      method: 'POST',
    });
  },

  /**
   * 兼容 CopilotKit REST runtime 的 agent run 入口。
   * @param {Object} args 请求参数
   * @param {string} args.agentId 目标 agent 名称（路径参数）；优先级高于 body.context.agentName，但 "default" 视为未指定 → 回退路由器
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  aguiAgentRun: function (args = {}, options = {}) {
    const { agentId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agui/agent/${encodeURIComponent(agentId)}/run`,
      method: 'POST',
    });
  },

  /**
   * 兼容需要通过 POST 探测 runtime 信息的客户端。
   * @param {Object} args 请求参数
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  aguiInfo: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agui/info',
      method: 'POST',
    });
  },

  /**
   * 以 AG-UI SSE 协议执行请求。
   * @param {Object} args 请求参数
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  aguiRun: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agui',
      method: 'POST',
      isStream: true,
    });
  },

  /**
   * 取消指定线程下的所有活跃运行。
   * @param {Object} args 请求参数
   * @param {string} args.threadId 线程标识（路径参数），即 AG-UI 协议的 threadId；不存在活跃 run 返回 404、已完成返回 409
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  aguiThreadsCancel: function (args = {}, options = {}) {
    const { threadId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agui/threads/${encodeURIComponent(threadId)}/cancel`,
      method: 'POST',
    });
  },

  /**
   * 切换 artifact 的 active 版本。POST body: { "versionId": "ver-xxx" }。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId artifact 业务 ID
   * @param {string} args.versionId 目标版本业务 ID（形如 `ver-xxxx`）。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  artifactsActive: function (args = {}, options = {}) {
    const { artifactId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/artifacts/${encodeURIComponent(artifactId)}/active`,
      method: 'POST',
    });
  },

  /**
   * 会话软删除：把 sessionId 在 agent_sessions 元数据上打删除标记，之后该会话不再出现在会话列表里。 仅改元数据状态，消息正文不动。sessionId 必须属于当前登录用户，越权 / 不存在一律 404 不区分。
   * @param {Object} args 请求参数
   * @param {string} args.sessionId 会话标识（路径参数），必须属于当前登录用户。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  deleteAgentSessions: function (args = {}, options = {}) {
    const { sessionId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/sessions/${encodeURIComponent(sessionId)}`,
      method: 'DELETE',
    });
  },

  /**
   * 删除整个 artifact（级联删版本与文件记录；Qiniu blob 走 GC 回收）。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId artifact 业务 ID
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  deleteArtifacts: function (args = {}, options = {}) {
    const { artifactId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/artifacts/${encodeURIComponent(artifactId)}`,
      method: 'DELETE',
    });
  },

  /**
   * 删除某个版本（级联删该版本 artifact_files；不影响其他版本）。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId artifact 业务 ID
   * @param {string} args.versionId 版本业务 ID
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  deleteArtifactsVersions: function (args = {}, options = {}) {
    const { artifactId, versionId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/artifacts/${encodeURIComponent(artifactId)}/versions/${encodeURIComponent(versionId)}`,
      method: 'DELETE',
    });
  },

  /**
   * 查询HAP组织当前套餐桶及有效赠送额度；付费版按自然月，免费版按一次性永久桶。 要求:用户已登录(401) 且 隶属于该组织(403);projectId 必传(400 invalid_request,errorMessage 说明缺 projectId)。
   * @param {Object} args 请求参数
   * @param {string} args.projectId 组织 ID(query 参数 ?projectId=xxx),必传。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentBillingFreeQuota: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/billing/free-quota',
      method: 'GET',
    });
  },

  /**
   * 固定HDP额度入口；无流水也无需Agent上下文，不接受参数切换产品。
   * @param {Object} args 请求参数
   * @param {string} args.projectId
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentBillingHdpFreeQuota: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/billing/hdp/free-quota',
      method: 'GET',
    });
  },

  /**
   * 固定HDP账单入口；仅工作空间拥有者/管理员可读，分页、筛选和返回结构沿原列表。
   * @param {Object} args 请求参数
   * @param {string} args.projectId
   * @param {integer} args.page
   * @param {integer} args.size
   * @param {string} args.startDate
   * @param {string} args.endDate
   * @param {boolean} args.includeTokens
   * @param {boolean} args.onlyWithFreeQuota
   * @param {string} args.scene
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentBillingHdpTransactions: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/billing/hdp/transactions',
      method: 'GET',
    });
  },

  /**
   * 只读查询组织当前可用免费信用点余额（套餐桶剩余 + 有效赠送桶剩余，保留 4 位小数）。
   * @param {Object} args 请求参数
   * @param {string} args.projectId 组织 ID（必传）。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentBillingInternalFreeCredits: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/billing/internal/free-credits',
      method: 'GET',
    });
  },

  /**
   * V5.11.8：翻页查询指定组织的账单列表——<b>按 traceId 聚合</b>(一笔请求一行),按各 trace 最新时间倒序(最新在前)。 单 agent=1 行、a2a 编排=1 行(N 条逐 agent 明细聚合);逐 agent 明细点开走 `transactions/{traceId}`。 鉴权:登录(401) + 隶属该组织(403) + HAP 账务管理权限(超管或 `SysPermission.BillingManagement=13300`,403);projectId 必传(400)。 翻页口径对齐会话历史:page 从 1 起、size 默认 20、单页最多 100 条、page * size ≤ 1000(防深翻);<b>page 按 trace 笔数翻、TotalCount=去重 trace 数</b>。 支持按 startDate/endDate(yyyy-MM-dd,容器本地时区、含首尾整天)过滤创建时间; token 默认<b>不返回</b>(列表轻量化),仅当 includeTokens=true 时附带。
   * @param {Object} args 请求参数
   * @param {string} args.projectId 组织 ID(query 参数 ?projectId=xxx),必传。
   * @param {integer} args.page 页码(从 1 起,默认 1)。
   * @param {integer} args.size 单页条数(默认 20,硬上限 100)。
   * @param {string} args.startDate 可选:起始日期 yyyy-MM-dd(含当天 00:00,本地时区);格式非法 400。
   * @param {string} args.endDate 可选:结束日期 yyyy-MM-dd(含当天整日,本地时区);格式非法 400。
   * @param {boolean} args.includeTokens 可选:是否返回 token 汇总(默认 false=不返回,响应省略 tokens 字段)。
   * @param {boolean} args.onlyWithFreeQuota 可选:为 true 时只返回用了免费额度(聚合后 FreeApplied>0)的笔。<b>默认 true</b>(不传即只返免费额度笔)。 默认 true 下,未用免费额度的笔(全账户扣费/免单)与未结算笔均不显示,要看全部传 false。 ⚠ 旧文档曾称「a2a 账单会被整体漏掉」——**V5.11.13 起已不成立**(免费拆分已回写编排行,见 billing-design §19.8); 仅 V5.11.13 之前且未跑回填脚本的历史笔仍会漏。
   * @param {string} args.scene 可选:按<b>计费场景</b>过滤(取值为 `Billing.BillableScenes` 的 key,如 `app-build` / `app-query`); 不传/空白=不过滤。未知值不报错、返回空页(取值域由配置决定,服务端不硬编码校验)。 每行返回的 `scene` / `sceneName` 即为可选值与其中文标签。 ⚠️ 与 onlyWithFreeQuota 叠加时可能"筛出空列表":后者默认 true,只返用了免费额度且已结算的笔。 按某场景筛却空白时,先传 `onlyWithFreeQuota=false` 排除这一层再判断。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentBillingTransactions: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/billing/transactions',
      method: 'GET',
    });
  },

  /**
   * V5.11.4：按 traceId 查询该次请求的扣款明细(a2a 编排=N 条逐 agent 明细;单 agent=1 条),按创建时间正序。 HDP 明细须为拥有者/管理员（CheckProjectAdmin），HAP 明细要求登录 401 + 账务管理权限 13300（fail-closed，不另查成员/超管 RPC）；projectId + traceId 必传(400)。 存储层按 (projectId, traceId) 双条件查询,租户隔离落数据层——即便知道别组织 traceId 也读不到。
   * @param {Object} args 请求参数
   * @param {string} args.traceId 请求级真实 traceId(路由参数,前端从账单列表项的 TraceId 拿到)。
   * @param {string} args.projectId 组织 ID(query 参数 ?projectId=xxx),必传。
   * @param {boolean} args.includeTokens 可选:是否返回各明细行的 token 数(默认 false=不返回,响应省略 inputTokens/outputTokens/cachedInputTokens)。
   * @param {string} args.agentName
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentBillingTransactionsByTraceId: function (args = {}, options = {}) {
    const { traceId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/billing/transactions/${encodeURIComponent(traceId)}`,
      method: 'GET',
    });
  },

  /**
   * 导出 HAP 组织「AI 福利点」消费记录为 Excel（`.xlsx`）文件流（按 `traceId` 聚合、按消费时间倒序）。 鉴权与列表接口同口径：登录（401）+ HAP 账务管理权限（`HasAnyPermissions([13300])`，fail-closed，403）。 支持与列表一致的筛选条件（startDate/endDate/scene/onlyWithFreeQuota）； 最多返回 10,000 条（超出静默截断不报错，对齐 MDAPI）；0 条返回仅含表头的空工作簿；本期仅 HAP，不提供 HDP 导出。
   * @param {Object} args 请求参数
   * @param {string} args.projectId 组织 ID（必传）。
   * @param {string} args.startDate 可选起始日期（`yyyy-MM-dd`，容器本地时区，含当天 00:00）。
   * @param {string} args.endDate 可选结束日期（`yyyy-MM-dd`，容器本地时区，含当天整日）。
   * @param {boolean} args.onlyWithFreeQuota 可选：默认 `true`（对齐「AI 福利点」页，只导出消耗免费额度且已结算的笔）。
   * @param {string} args.scene 可选：按产品类型 / 计费场景过滤。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentBillingTransactionsExport: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/billing/transactions/export',
      method: 'GET',
    });
  },

  /**
   * 按traceId查询本次请求的用量汇总，只返总数，不返逐Agent明细。 供前端在一次请求(尤其单 agent)结束后回看「这一次共花了多少」:总信用点 + 总 token(+ 免费/账户拆分)。 登录、参数及取数隔离与明细共用，但汇总仍按各自成员校验，不继承交易记录的高权限门禁。 存储层按(projectId, traceId)双条件查询；part数有界，不翻页。
   * @param {Object} args 请求参数
   * @param {string} args.traceId 请求级真实 traceId(路由参数)。
   * @param {string} args.projectId 组织 ID(query 参数 ?projectId=xxx),必传。
   * @param {boolean} args.includeTokens 可选:是否返回 token 汇总(默认 false=不返回,响应省略 tokens 字段;credits/拆分始终返回)。
   * @param {string} args.agentName
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentBillingUsage: function (args = {}, options = {}) {
    const { traceId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/billing/usage/${encodeURIComponent(traceId)}`,
      method: 'GET',
    });
  },

  /**
   * 取某 plan 版本(artifactId + versionId)的 build 费用预估;miss 时当场算。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId plan 产物 artifactId(query),必传。
   * @param {string} args.versionId plan 版本 versionId(query),必传;预估按版本缓存,改版自动失效。
   * @param {boolean} args.includeTokens 可选:是否返回 token 预估明细(默认 false=不返回,响应省略 tokens 字段;credits 区间始终返回)。命名对齐 BillingController。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentBuildEstimate: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/build-estimate',
      method: 'GET',
    });
  },

  /**
   * 返回当前可用的 Agent 定义摘要。
   * @param {Object} args 请求参数
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentConfigAgents: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/config/agents',
      method: 'GET',
    });
  },

  /**
   * 返回携带 traceId / projectId 上下文的问题反馈表单地址。
   * @param {Object} args 请求参数
   * @param {string} args.traceId Agent 单次请求追踪 ID，必须属于当前登录账号。
   * @param {string} args.projectId 组织/网络 ID，仅透传给反馈表单作为上下文。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentFeedbackFormUrl: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/feedback/form-url',
      method: 'GET',
    });
  },

  /**
   * 返回基础服务状态(旧端点,向后兼容;恒 ok)。
   * @param {Object} args 请求参数
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentHealth: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/health',
      method: 'GET',
    });
  },

  /**
   * liveness 探针:恒 ok。仅反映进程存活,不受优雅停机 / drain 影响——否则停机中会被误判挂掉而提前重启杀。
   * @param {Object} args 请求参数
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentHealthLive: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/health/live',
      method: 'GET',
    });
  },

  /**
   * readiness 探针:就绪返 200、未就绪(启动未完成 / 已进入停机)返 503，让 K8s 把本 pod 从 endpoints 摘掉、不再路由新流量。
   * @param {Object} args 请求参数
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentHealthReady: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/health/ready',
      method: 'GET',
    });
  },

  /**
   * V4.0 R6 D2：查询指定 sessionId 的 build 进度（SSE 断连场景下的兜底通道）。 鉴权同 cancel：accountId|sessionId 物理隔离,跨账号自然查不到记录(返回空进度 + resumable=false)。 V5.5：可选 detail=true 额外返回 checkpoint 明细（原始输入摘要 + 各步关键产出如 appId + loop 逐迭代结果如工作表 name/id/成败），用于排障与"继续"前展示。缺省 false，零额外开销、旧调用不受影响。 详见 docs/architecture/checkpoint-recovery.md §13.6。
   * @param {Object} args 请求参数
   * @param {string} args.sessionId 前端会话 id。
   * @param {boolean} args.detail 是否返回 checkpoint 明细（查询参数 `?detail=true`）；缺省 false 只返回摘要。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentProgress: function (args = {}, options = {}) {
    const { sessionId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/progress/${encodeURIComponent(sessionId)}`,
      method: 'GET',
    });
  },

  /**
   * 查询当前账号创建的短期run，并为逐项和总包重新签发下载URL。
   * @param {Object} args 请求参数
   * @param {string} args.runId 短期run标识。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentProvidersTestRuns: function (args = {}, options = {}) {
    const { runId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/providers/test-runs/${encodeURIComponent(runId)}`,
      method: 'GET',
    });
  },

  /**
   * 列出当前登录用户的 session 元数据。agentName 与 onlyUnbound 互斥（只能传一个），都不传时返回该用户全部 session。
   * @param {Object} args 请求参数
   * @param {string} args.agentName 按 agent 精确匹配过滤；与 onlyUnbound 互斥；不校验该 agent 是否在当前 YAML 中存在（已删除的 agent 仍能查到历史 session）
   * @param {boolean} args.onlyUnbound 为 true 时仅返回 agentName 字段为 null 的 session（即创建时未传 agentName、走路由器创建的 session）；与 agentName 互斥
   * @param {string} args.keyword 关键词：对首条消息预览做大小写不敏感的子串过滤；空白忽略。与 agentName / onlyUnbound 正交，可叠加
   * @param {integer} args.page 页码（从 1 起，默认 1）
   * @param {integer} args.size 单页条数（默认 20，硬上限 100；page * size 上限 1000）
   * @param {string} args.projectId 可选组织标注，仅筛选当前账号会话，不新增组织权限校验。
   * @param {string} args.appId 可选首次应用GUID，允许独立筛选，不用于应用授权。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentSessions: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/sessions',
      method: 'GET',
    });
  },

  /**
   * 列出指定 sessionId 下的全部消息。sessionId 必须属于当前登录用户，否则返回 404 不区分"不存在"与"他人所有"。
   * @param {Object} args 请求参数
   * @param {string} args.sessionId 会话标识（路径参数），必须属于当前登录用户；鉴权依据是 agent_session_messages 中是否有 (accountId, sessionId) 任一记录，不依赖 agent_sessions 元数据是否存在
   * @param {integer} args.page 页码（从 1 起，默认 1）
   * @param {integer} args.size 单页条数（默认 50，硬上限 100；page * size 上限 1000）
   * @param {boolean} args.includeUsage V2.9.2：为 true 时在 assistant 消息上附带本轮已结算的信用点用量（usage）；默认 false（不查计费、响应与历史一致）
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentSessionsMessages: function (args = {}, options = {}) {
    const { sessionId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/sessions/${encodeURIComponent(sessionId)}/messages`,
      method: 'GET',
    });
  },

  /**
   * 按普通会话读取身份取单条消息的完整执行快照，不接受分享clientId替代授权。 无消息404；有消息但未保存过程204；有快照200，保持原V1/V2字段和正文偏移。
   * @param {Object} args 请求参数
   * @param {string} args.sessionId
   * @param {string} args.messageId
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentSessionsMessagesProgress: function (args = {}, options = {}) {
    const { sessionId, messageId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/sessions/${encodeURIComponent(sessionId)}/messages/${encodeURIComponent(messageId)}/progress`,
      method: 'GET',
    });
  },

  /**
   * V5.22：列出当前登录用户的「最近提问」，供前端做可点击的联想/快捷入口，免重复输入。 只读 routable agent 记录（写入侧只记 routable，故库里即「全部 routable」）；按 LastAskedAt 倒序。
   * @param {Object} args 请求参数
   * @param {string} args.agentName 可选。传则只看该 agent 下的最近提问；不传则返回该账号<b>全部 routable agent</b> 的混合列表 （每条带 agentName，可区分来源）。
   * @param {integer} args.size 返回条数上限，默认 20、范围 [1,20]（越界自动收敛，不报错）；recent 是 top-N 小集合，无翻页。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentSessionsRecent: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agent/sessions/recent',
      method: 'GET',
    });
  },

  /**
   * V6.0 统一分享模型：读取分享内容——<b>shareId 锚点</b>的独立路由。前端拿到的分享标识只有 shareId （MDAPI 分享信息里登记的 SourceId=我方 shareId，没有 sessionId），故分享读取不复用 `{sessionId}/messages`。 授权链：`clientId` Header（必带）→ CheckShare(clientId, shareId) → 加载我方实体 → 按 scope 限流 → 组织内成员校验 → 整会话/选择性分流读取 → 脱敏返回。详见 docs/architecture/mingo-session-share-design.md §6.2。
   * @param {Object} args 请求参数
   * @param {string} args.shareId 分享实体标识（路径参数），即创建接口返回、登记到 MDAPI SourceId 的 shareId。
   * @param {integer} args.page 页码（从 1 起，默认 1）。
   * @param {integer} args.size 单页条数（默认 50，硬上限 100；page * size 上限 1000）。
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAgentSessionsSharesMessages: function (args = {}, options = {}) {
    const { shareId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/agent/sessions/shares/${encodeURIComponent(shareId)}/messages`,
      method: 'GET',
    });
  },

  /**
   * 返回 CopilotKit / AG-UI runtime 信息，供前端探测运行模式与智能体列表。
   * @param {Object} args 请求参数
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getAguiInfo: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/agui/info',
      method: 'GET',
    });
  },

  /**
   * 列出当前账号的 artifact。支持按 sessionId 过滤 + 分页。
   * @param {Object} args 请求参数
   * @param {string} args.sessionId 可选：仅返回指定 session 首次创建的 artifact
   * @param {string} args.status 可选：状态过滤，默认 active
   * @param {integer} args.page 页码，1-based，默认 1
   * @param {integer} args.size 每页大小，默认 20，上限 100
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getArtifacts: function (args = {}, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/artifacts',
      method: 'GET',
    });
  },

  /**
   * 按 artifactId 查询产物详情。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId artifact 业务 ID
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getArtifactsByArtifactId: function (args = {}, options = {}) {
    const { artifactId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/artifacts/${encodeURIComponent(artifactId)}`,
      method: 'GET',
    });
  },

  /**
   * 列出 artifact 的全部 committed 版本；按创建时间升序。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId artifact 业务 ID
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getArtifactsVersions: function (args = {}, options = {}) {
    const { artifactId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/artifacts/${encodeURIComponent(artifactId)}/versions`,
      method: 'GET',
    });
  },

  /**
   * 按 versionId 查询版本元数据。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId artifact 业务 ID（用于权限校验）
   * @param {string} args.versionId 版本业务 ID
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getArtifactsVersionsByVersionId: function (args = {}, options = {}) {
    const { artifactId, versionId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/artifacts/${encodeURIComponent(artifactId)}/versions/${encodeURIComponent(versionId)}`,
      method: 'GET',
    });
  },

  /**
   * 两个版本之间的文件级 diff：Added / Modified / Removed / Unchanged。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId artifact 业务 ID
   * @param {string} args.versionId 终点版本
   * @param {string} args.against 起点版本
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getArtifactsVersionsDiff: function (args = {}, options = {}) {
    const { artifactId, versionId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/artifacts/${encodeURIComponent(artifactId)}/versions/${encodeURIComponent(versionId)}/diff`,
      method: 'GET',
    });
  },

  /**
   * 把某版本的全部文件打包成 zip 直接流返回；内存实现，仅适用于 MaxVersionTotalSize 以内的产物。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId artifact 业务 ID
   * @param {string} args.versionId 版本业务 ID
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getArtifactsVersionsDownload: function (args = {}, options = {}) {
    const { artifactId, versionId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/artifacts/${encodeURIComponent(artifactId)}/versions/${encodeURIComponent(versionId)}/download`,
      method: 'GET',
    });
  },

  /**
   * 列出某版本的文件树，可按路径前缀过滤。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId artifact 业务 ID
   * @param {string} args.versionId 版本业务 ID
   * @param {string} args.prefix 可选路径前缀（例如 /forms/）
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getArtifactsVersionsFiles: function (args = {}, options = {}) {
    const { artifactId, versionId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/artifacts/${encodeURIComponent(artifactId)}/versions/${encodeURIComponent(versionId)}/files`,
      method: 'GET',
    });
  },

  /**
   * 读取某版本单文件；返回 Qiniu 签名 URL，前端直接 fetch。
   * @param {Object} args 请求参数
   * @param {string} args.artifactId artifact 业务 ID
   * @param {string} args.versionId 版本业务 ID
   * @param {string} args.path 绝对路径，必须 / 开头
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getArtifactsVersionsFilesByPath: function (args = {}, options = {}) {
    const { artifactId, versionId, path, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/artifacts/${encodeURIComponent(artifactId)}/versions/${encodeURIComponent(versionId)}/files/${encodeURIComponent(path)}`,
      method: 'GET',
    });
  },

  /**
   * 原任务只读查询，不自动重派或用原始CLI文本补造报告。
   * @param {Object} args 请求参数
   * @param {string} args.requestId
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  getInternalCodeReviews: function (args = {}, options = {}) {
    const { requestId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/internal/code-reviews/${encodeURIComponent(requestId)}`,
      method: 'GET',
    });
  },

  /**
   * 同步审核最多5个ZIP；不记录请求体，认证成功后才做有界解析。
   * @param {Object} args 请求参数
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  internalCodeReviews: function (args, options = {}) {
    return agentAPI(args, {
      ...options,
      url: '/api/internal/code-reviews',
      method: 'POST',
    });
  },

  /**
   * 持久取消原任务，只影响其命令和分配，不销毁共享Sandbox。
   * @param {Object} args 请求参数
   * @param {string} args.requestId
   * @param {Object} options 配置参数
   * @param {Boolean} options.silent 是否禁止错误弹层
   */
  internalCodeReviewsCancel: function (args = {}, options = {}) {
    const { requestId, ...rest } = args;
    return agentAPI(rest, {
      ...options,
      url: `/api/internal/code-reviews/${encodeURIComponent(requestId)}/cancel`,
      method: 'POST',
    });
  },
};
