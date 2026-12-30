// 会话运行参数：由入口传入的 runtime 归一而来（默认值与原 ChatPanel 的解构默认值一一对应），会话逻辑经 ctx.config 读取。
import { browserIsMobile } from 'src/utils/platform/browser/device';

// runtime（匿名/续建模式）：
//  - anonymous：跳过登录态 context/上传/历史，附件走匿名 upload-token（官网免登录漏斗）
//  - agentName：钉住目标 agent（匿名版 app-plan-builder-public）并关掉自动路由
//  - initialSessionId：用后端签发的匿名 sessionId 作会话 id（不自生成）
//  - onRequestBuild：匿名态点「生成应用」时改触发登录跳转，而非直接搭建
//  - enableMention：创建应用等纯搭建场景可关闭 @ 应用入口与手输 @ 浮层
//  - autoOpenInitialOverview：移动端 create-app 路由带会话进入时，只自动打开一次总览
//  - autoOpenInitialBuilder：官网 PC 承接页初始即展示三栏；恢复会话 / 首轮产出 plan 后自动打开 plan
//  - projectId：外部承接页已明确选择组织时，后续搭建请求固定使用该组织
//  - requireMobileOverviewBuildConfirm：H5 官网承接页恢复 plan 后，必须由移动端总览弹层再次点击确认才真正搭建
//  - disableAppBuilder / disableArtifact*：移动端官网匿名页不挂 AppBuilder，不触发登录态预览/应用信息接口
//  - autoLoadInitialSession：是否在 mount 后按 initialSessionId 自动恢复历史；匿名 plan 空会话只保留 sessionId
//  - initialPlanArtifact：官网 plan 页在历史门控时从 /messages 直接取得的 artifact，作为历史无 plan-card 时的恢复兜底
//  - loadCommittedArtifactFiles：覆盖历史产物文件加载逻辑；仅特殊 runtime 使用，默认不影响登录态
//  - deferCommittedAppMetaUntilFilesLoaded：特殊承接页需要先按 artifact 文件更新 plan，再触发 app:meta/build-estimate
//  - initialHistoryMessages：官网 plan 页历史门控已拉过的原始消息，恢复时复用，避免刷新重复请求 /messages
//  - onRetryIntercept：官网未登录 plan 入口失败时，重试按钮交给入口页跳回官网首页
//  - onSessionActive：会话已有消息并成为当前有效会话时通知外层，同步当前 sessionId
export function buildSessionConfig(runtime, { isSingleMingoPlan = false } = {}) {
  const {
    anonymous = false,
    agentName: pinnedAgent,
    initialSessionId,
    onRequestBuild,
    onRetryIntercept,
    enableMention = true,
    projectId: runtimeProjectId,
    requireMobileOverviewBuildConfirm = false,
    autoOpenInitialOverview = false,
    autoOpenInitialBuilder = false,
    disableAppBuilder = false,
    disableArtifactFileFetch = false,
    disableArtifactMetaFetch = false,
    autoLoadInitialSession = true,
    initialPlanArtifact,
    loadCommittedArtifactFiles: customLoadCommittedArtifactFiles,
    deferCommittedAppMetaUntilFilesLoaded = false,
    initialHistoryMessages,
    disableSessionRestore = false,
    helpMode = false,
    rememberHelpSession = true,
    onAnonSessionInvalid,
    landingLayout = false,
    onSessionActive,
    drawerSessionScope,
    // 用户主动关闭（X）后会话转后台继续运行；未开启的入口关闭即终止
    backgroundRunOnClose = false,
  } = runtime || {};

  return {
    anonymous,
    pinnedAgent,
    initialSessionId,
    onRequestBuild,
    onRetryIntercept,
    enableMention,
    runtimeProjectId,
    requireMobileOverviewBuildConfirm,
    autoOpenInitialOverview,
    autoOpenInitialBuilder,
    disableAppBuilder,
    disableArtifactFileFetch,
    disableArtifactMetaFetch,
    autoLoadInitialSession,
    initialPlanArtifact,
    customLoadCommittedArtifactFiles,
    deferCommittedAppMetaUntilFilesLoaded,
    initialHistoryMessages,
    disableSessionRestore,
    helpMode,
    rememberHelpSession,
    onAnonSessionInvalid,
    landingLayout,
    onSessionActive,
    drawerSessionScope,
    backgroundRunOnClose,
    mentionEnabled: enableMention && !anonymous,
    isMobile: browserIsMobile(),
    isSingleMingoPlan,
  };
}
