// 会话控制器：组装会话对象与各业务模块，对界面 / 宿主提供统一接口。本文件只做组装，不写业务细节。
import { getDefaultMingoProjectId } from 'src/components/Mingo/permission';
import { emitter } from 'src/utils/platform/browser/dom';
import { getCurrentProjectId } from '../buildContext';
import {
  applySubmitting,
  focusByUser,
  rememberSection,
  setOverlayOpen,
  setPreviewKey,
  startGenerate,
} from '../builder/builderState';
import { getBlocks, handleInterceptAction, respond, stopBlock } from './blocks';
import { requestBuild } from './build';
import { buildSessionConfig } from './config';
import { getContextProjectId } from './context';
import { retryAssistant, retryLastMessage, submitAskReply, submitConfirmReply, submitPrompt } from './conversation';
import { addPendingEdit, handleDeleteEdit, handleSubmitEdits } from './edits';
import { sendPlanDriftConfirmation } from './flows/planDrift';
import { sendRebuildConfirmation } from './flows/rebuild';
import { regenerate } from './flows/regenerate';
import { consumeInitialHandoff } from './handoff';
import { addQuote, executeAction, registerAction, removeQuote, setHostContext } from './host';
import { hideAppBuilder, revealAppBuilder } from './panel';
import { applyAppMeta, applyPlanCardMeta, openPlanVersion, openPreview, resolvePlanCardMeta } from './planVersions';
import { abortTurn, stop } from './runTurn';
import { createSession } from './session';
import { createSessionBus } from './sessionBus';
import { handleNewConversation, handleSessionDeleted, loadSession, rememberCurrentSession } from './sessionLoader';
import { shareFromMessage } from './share';
import { clearUsagePolls, handleRefreshUsage } from './usage';

export function createSessionController(runtime, { isSingleMingoPlan = false } = {}) {
  const config = buildSessionConfig(runtime, { isSingleMingoPlan });
  const session = createSession({
    initialSessionId: config.initialSessionId,
    initialAppBuilderVisible:
      config.landingLayout && config.autoOpenInitialBuilder && !config.disableAppBuilder && !config.isMobile,
    // 全局默认组织若已禁用 MingoAI，则落到一个仍可用的组织，与 Mingo 首页选中的组织保持一致
    selectedProjectId: getDefaultMingoProjectId(getCurrentProjectId()),
    autoOpenInitialOverview: config.autoOpenInitialOverview,
    autoOpenInitialBuilder: config.autoOpenInitialBuilder,
  });
  const ctx = {
    getState: session.store.getState,
    set: session.set,
    run: session.run,
    bus: null,
    config,
    deps: {},
    actions: {},
  };
  const bind =
    fn =>
    (...args) =>
      fn(ctx, ...args);
  const updateBuilder =
    recipe =>
    (...args) =>
      ctx.set.builder(builder => recipe(builder, ...args));
  const sessionBus = createSessionBus(ctx);

  ctx.bus = sessionBus;

  // 进入 / 退出生成态同步给搭建面板状态（原 chat:submitting 广播）
  let lastSubmitting = session.store.getState().submitting;
  const unsubscribeSubmitting = session.store.subscribe(() => {
    const { submitting } = session.store.getState();

    if (submitting === lastSubmitting) return;
    lastSubmitting = submitting;
    ctx.set.builder(builder => applySubmitting(builder, submitting));
  });

  // 跟随外部组织切换（首页 SwitchProject / SideNav 等同样 emit CHANGE_CURRENT_PROJECT），
  // 保证首页与右侧 Mingo 两边选中组织同步。runtime 固定组织（承接页）时不跟随。
  const onChangeProject = project => {
    const pid = project && project.projectId;

    // 外部切到已禁用 MingoAI 的组织时不跟随，仍停留在可用组织上
    if (!ctx.config.runtimeProjectId && pid) ctx.set.selectedProjectId(getDefaultMingoProjectId(pid));
  };

  emitter.addListener('CHANGE_CURRENT_PROJECT', onChangeProject);

  const controller = {
    ctx,
    getState: session.store.getState,
    subscribe: session.store.subscribe,
    set: session.set,
    disposed: false,
    // 面板关闭时置位：界面卸载后会话转入后台继续运行（见 registry）
    keepAlive: false,
    // 本次运行参数随入口更新（回调、组织等可能变化）
    setConfig(nextRuntime, options) {
      ctx.config = buildSessionConfig(nextRuntime, options);
    },
    // 挂上界面：总线与界面依赖（验证码、输入框聚焦）
    attach(bus, deps = {}) {
      sessionBus.connect(bus);
      ctx.deps = deps;
    },
    detach() {
      sessionBus.connect(null);
      ctx.deps = {};
    },
    isRunning: () => !!ctx.run.abort,
    // 订阅运行起止（不随流式内容频繁触发）
    subscribeRunning: session.subscribeRunning,
    // 本会话 build 新建的应用 id（输入框占位等界面判断用）
    getAppId: () => ctx.run.appMeta.appId,
    getContextProjectId: bind(getContextProjectId),

    submitPrompt: bind(submitPrompt),
    stop: bind(stop),
    retryAssistant: bind(retryAssistant),
    retryLastMessage: bind(retryLastMessage),
    regenerate: bind(regenerate),
    confirmPlanDrift: bind(sendPlanDriftConfirmation),
    confirmRebuild: bind(sendRebuildConfirmation),
    submitAskReply: bind(submitAskReply),
    submitConfirmReply: bind(submitConfirmReply),
    // 聚焦输入框（确认卡「调整方案」等）：输入框由界面经 attach 提供，未挂界面时忽略
    focusInput: () => ctx.deps.focusInput && ctx.deps.focusInput(),
    // 交互卡片：汇总、回传、停止、拦截卡操作
    // 宿主交互：上下文、引用、宿主动作
    setHostContext: bind(setHostContext),
    quote: bind(addQuote),
    removeQuote: bind(removeQuote),
    registerAction: bind(registerAction),
    executeAction: bind(executeAction),
    getBlocks: bind(getBlocks),
    respond: bind(respond),
    stopBlock: bind(stopBlock),
    handleInterceptAction: bind(handleInterceptAction),
    shareFromMessage: bind(shareFromMessage),
    refreshUsage: bind(handleRefreshUsage),

    addPendingEdit: bind(addPendingEdit),
    deletePendingEdit: bind(handleDeleteEdit),
    submitPendingEdits: bind(handleSubmitEdits),

    newConversation: bind(handleNewConversation),
    loadSession: bind(loadSession),
    sessionDeleted: bind(handleSessionDeleted),
    rememberSession: bind(rememberCurrentSession),
    consumeInitialHandoff: bind(consumeInitialHandoff),

    revealAppBuilder: bind(revealAppBuilder),
    hideAppBuilder: bind(hideAppBuilder),
    openPreview: bind(openPreview),
    openPlanVersion: bind(openPlanVersion),
    applyAppMeta: bind(applyAppMeta),
    applyPlanCardMeta: bind(applyPlanCardMeta),
    resolvePlanCardMeta: bind(resolvePlanCardMeta),
    requestBuild: bind(requestBuild),

    // 搭建面板的界面操作
    builderFocusByUser: updateBuilder(focusByUser),
    builderStartGenerate: updateBuilder(startGenerate),
    builderSetOverlayOpen: updateBuilder(setOverlayOpen),
    builderSetPreviewKey: updateBuilder(setPreviewKey),
    builderRememberSection: updateBuilder(rememberSection),

    // 关闭面板（点关闭、收起、浏览器前进后退等，页面未重新加载）：支持后台运行的场景保留会话继续运行，否则终止
    close() {
      if (controller.canRunInBackground()) controller.keepAlive = true;
      else controller.abort();
    },
    // 场景是否支持后台运行：支持时面板关闭或卸载都不终止，只有用户停止 / 确认终止才停
    canRunInBackground: () => !!ctx.config.backgroundRunOnClose,
    // 关闭会话：中断在途流并调取消接口终止服务端 run
    abort() {
      abortTurn(ctx.run, ctx.getState().sessionId);
    },
    // 释放：中断在途流并终止服务端 run、清掉用量查询与外部订阅
    dispose() {
      if (controller.disposed) return;
      controller.disposed = true;
      controller.keepAlive = false;
      abortTurn(ctx.run, ctx.getState().sessionId);
      clearUsagePolls(ctx);
      emitter.removeListener('CHANGE_CURRENT_PROJECT', onChangeProject);
      unsubscribeSubmitting();
      controller.detach();
    },
  };

  // 会话逻辑之间互相调用的入口（流程里的「开新会话」「重拉会话」、卡片类型自带的回传通道）
  ctx.actions = { ...controller, handleNewConversation: controller.newConversation };
  return controller;
}
