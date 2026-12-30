// 会话：状态（store）+ 运行期可变量（refs）。状态与运行逻辑不再随面板组件生灭。
import { createAgentSessionId } from '../agentService';
import { createBuilderState } from '../builder/builderState';
import { createStore } from './store';

// 会话级状态初始值（原 ChatPanel 的 useState）
function createInitialState({ initialSessionId, initialAppBuilderVisible, selectedProjectId }) {
  return {
    sessionId: initialSessionId || createAgentSessionId(),
    messages: [],
    // 会话后端标题（agent/sessions 的 firstMessage，含重命名）：分享弹窗标题优先用它，取不到再回退首条用户消息
    backendSessionTitle: '',
    draft: '',
    draftAttachments: [],
    selectedPromptAgent: '',
    // 卡片「修改」聚合的待提交修改：输入框上方聚合成「修改搭建计划」chip
    pendingEdits: [],
    submitting: false,
    appBuilderVisible: initialAppBuilderVisible,
    historyLoading: false,
    // 历史会话列表弹层：加载会话 / 新建会话时由会话逻辑收起
    historyVisible: false,
    // 会话已删除终态：目标会话已不存在（如在其它端被删，404）时对话区显示「会话已删除」空态
    sessionDeleted: false,
    // 打开历史会话后一次性贴底信号：历史非流式，需主动滚到最新一条
    historyScrollSignal: 0,
    currentAppName: '',
    // 当前在 AppBuilder 中激活 / 展示的版本：对应 plan-card 高亮为选中态
    activeVersionLabel: '',
    // 执行中断 / 拦截提示：{ errorCode, message }，null 时不展示
    interceptError: null,
    // 被「停止」收掉的提问卡标识：messageId 优先（可跨刷新），实时流出还没回填 messageId 时退回本地消息 id
    stoppedAskKey: '',
    // 选择性分享：勾选的后端 messageId 列表，非空即进入多选态
    selectedMessageIds: [],
    // 当前选中组织：优先级 runtime 固定值 > 用户所选 > 全局默认
    selectedProjectId,
    // 搭建面板（AppBuilder）的会话状态：方案文件、焦点、应用元信息、搭建阶段、预览跟随等（见 builder/builderState.js）
    builder: createBuilderState(),
    // 宿主上下文：宿主页面提供的业务上下文，随之后每条消息并入请求 context（见 runtime/host.js）
    hostContext: null,
    // 宿主引用的对象：随下一条消息并入请求 context 的 mentions，发出后清空
    quotes: [],
    // 宿主动作：{ [name]: { name, description, parameters, execute } }，卡片按名调用（如图表「保存到应用」）
    hostActions: {},
  };
}

// 运行期可变量（原 ChatPanel 的 useRef）：不驱动渲染的会话内变量，直接读写字段
function createRunState({ autoOpenInitialOverview, autoOpenInitialBuilder }) {
  return {
    files: {},
    // 「生成应用」发起中闸：预检为异步（await 工作表上限接口），在这段窗口内 submitting 尚未置位、
    // 按钮也还没变「已搭建」，靠它挡住重复点击，避免并发预检 / 发起两次搭建。发起完成（提交或被拒）即放开。
    buildKickoff: false,
    // 已拉取过 app.json 的版本（artifactId:versionId），避免历史 plan 卡片补图标时重复请求
    planMetaFetched: new Set(),
    // 已把 committed artifact 文件灌回过当前 AgentBus 的版本，避免历史恢复和自动打开 builder 重复拉取。
    committedFilesFetched: new Set(),
    committedFilesLoading: new Map(),
    appMeta: { name: '', appId: '', sectionIdByName: {} },
    abort: null,
    // 本轮令牌：只有仍持有它的一轮才在收尾时复位运行态（见 runTurn.endTurn）
    turnToken: null,
    autoOpenInitialOverview: autoOpenInitialOverview,
    autoOpenInitialBuilder: autoOpenInitialBuilder,
    initialOverviewOpened: false,
    // 从首页分组内「AI 创建应用」交接来的分组 id：拼进 stream context.groupId，让新建应用归入该分组
    groupId: '',
    // 初始交接的宿主上下文只属于当前会话，切换会话时清理。
    hasHandoffContext: false,
    // 已开过流的 path 集合：用于决定首次 delta 时是否触发 file:begin + file:focus
    startedPaths: new Set(),
    // 当前查看/选中的版本 + 已知最新版本 label：继续对话时若查看的不是最新版本，
    // 就带 artifactId + basedOnVersionId 让后端基于该旧版本 fork（LOCKED）；在最新版本上则走 AUTO。
    selectedVer: null, // { artifactId, versionId, versionLabel }
    latestVerLabel: '',
    // 本会话有未完成（中断/暂停）的搭建：为 true 时下一条消息不重传 plan context，
    // 让后端按 __original_inputs__ 续建（路径 B 静默续 / 模糊表达走路径 E 意图弹层），避免误判 plan 漂移（图2）。
    buildResumable: false,
    // 最近一条用户原始 message：路径 E 回写 none_of_these 时须原样带上供后端重路由。
    lastUserMessage: '',
    // 最近一次普通发送的完整输入，仅供用户手动重试；与会话及目标回复绑定，包含静默问答回执。
    lastRequest: null,
    // 本轮（一次 stream）的 traceId：流式事件里第一次出现即记下，stream 收尾后据此轮询本轮用量（信用点）。
    // 单值即可（同一时刻只有一条在途流）；每轮 streamAgentResponse 开始时清空，避免沿用上一轮。
    roundTraceId: '',
    // 本轮应答 agent：用于收尾时判断是否需要查用量（help-agent 不计费，跳过轮询与展示）
    roundAgent: '',
    // 本轮 assistant 消息的后端 messageId：V6.4 起 completed 事件顶层直接回传（SSE 帧 PascalCase：MessageId），
    // 收尾时据此判断是否还需要补捞消息列表兜底。每轮流开始时清空，避免沿用上一轮。
    roundMessageId: '',
    // 当前助手消息上是否还挂着解析行：给高频 delta 事件做守卫，
    // 没有解析行时不做无谓的消息重建（text-delta 每帧都来）
    extractShown: false,
    // 本轮 build 开场是否已处理（显面板 + 置 building + 补 appId）：路由信息每条事件都带，
    // 靠它保证一轮只做一次；每轮 stream 开始时复位。
    buildRoundOpened: false,
    // 在途的用量轮询定时器集合：切会话 / 新建会话 / 卸载时统一清掉，避免轮询写进已不存在的消息。
    usagePollTimers: new Set(),
  };
}

// 与 React setState 同义的字段 setter：接受值或 updater 函数，值未变时不通知
function createSetters(store, keys) {
  return keys.reduce((setters, key) => {
    setters[key] = value =>
      store.setState(state => {
        const next = typeof value === 'function' ? value(state[key]) : value;

        return Object.is(next, state[key]) ? state : { ...state, [key]: next };
      });
    return setters;
  }, {});
}

// 运行起止通知：run.abort 有无即是否运行中（见 controller.isRunning）。它在多处直接赋值且多不伴随状态变更，
// 这里改为访问器，读写方式不变，有无切换时通知订阅方（入口动效与结果提示据此判断运行开始 / 结束）
function trackRunning(run) {
  const listeners = new Set();
  let abort = run.abort;

  Object.defineProperty(run, 'abort', {
    enumerable: true,
    get: () => abort,
    set(next) {
      const changed = !!abort !== !!next;

      abort = next;
      if (changed) listeners.forEach(listener => listener());
    },
  });

  return listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
}

export function createSession(options) {
  const store = createStore(createInitialState(options));
  const run = createRunState(options);

  return {
    store,
    run,
    set: createSetters(store, Object.keys(store.getState())),
    subscribeRunning: trackRunning(run),
  };
}
