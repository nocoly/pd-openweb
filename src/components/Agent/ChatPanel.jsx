import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from 'ming-ui/antd-components';
import { useCaptcha } from 'ming-ui/functions/captcha';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { emitter } from 'src/utils/platform/browser/dom';
import { useAgentBus, useAgentEvent } from './agentBus';
import { AGENT_HEADER_EVENT } from './agentService';
import AppBuilder from './AppBuilder';
import { getSessionTitleFromMessages } from './runtime/messages';
import { useSessionController, useSessionState } from './runtime/useSession';
import { resolveScene } from './scenes';
import MingoPanel from './surface/MingoPanel';
import { useRunGuard } from './surface/useRunGuard';

// 会话容器：取用会话控制器、同步本次运行参数与界面依赖、承接搭建面板事件与头部事件、挂载搭建面板。
// 界面渲染在 surface/MingoPanel.jsx，会话逻辑在 runtime/。
// scene：场景（必填，见 scenes/index.js）；runtime：本次实例参数，与场景配置合并（实例参数优先）
export default function ChatPanel({ scene, runtime: instanceRuntime, isSingleMingoPlan = false }) {
  const runtime = useMemo(() => resolveScene(scene, instanceRuntime), [scene, instanceRuntime]);
  // 本次运行参数说明见 runtime/config.js；容器只用到其中的布局 / 记忆会话 / 回调相关项
  const {
    anonymous = false,
    initialSessionId,
    autoOpenInitialBuilder = false,
    disableAppBuilder = false,
    disableArtifactMetaFetch = false,
    helpMode = false,
    rememberHelpSession = true,
    // 落地页：搭建/预览可见时与对话并排成三栏（AppBuilder 中栏 + 对话右栏）
    landingLayout = false,
    onSessionActive,
    drawerSessionScope,
  } = runtime || {};
  const isMobile = browserIsMobile();
  const bus = useAgentBus();
  const { open: openCaptcha, holder: captchaHolder } = useCaptcha();
  const initialAppBuilderVisible = landingLayout && autoOpenInitialBuilder && !disableAppBuilder && !isMobile;
  // 会话状态与运行逻辑在会话控制器（runtime/controller.js），按挂载位由登记表持有，不随组件生灭
  // 挂载位：入口指定（抽屉、帮助中心、落地页等，重挂 / 重新打开接上同一会话）或按本次挂载生成
  const scopeId = useId();
  const { controller, reattached } = useSessionController(
    (runtime && runtime.scopeKey) || `agent:${scopeId}`,
    runtime,
    { isSingleMingoPlan },
  );
  const [modal, contextHolder] = Modal.useModal();
  const { guardAnyRun, holder: runGuardHolder } = useRunGuard(controller, modal);
  const promptInputRef = useRef(null);
  const { sessionId, messages, appBuilderVisible } = useSessionState(controller);
  const hasMessages = messages.length > 0;
  // 落地页左侧会话列表是否收起（由 AgentLand 广播）：决定中栏 AppBuilder 左上角是否显示「展开会话列表」icon
  const [sidebarCollapsed, setSidebarCollapsed] = useState(initialAppBuilderVisible);

  const { set } = controller;

  // 搭建面板挂载点：不挂搭建面板的入口（移动端 / 官网 H5 等）没有该容器
  const appBuilderContainer = disableAppBuilder ? null : document.querySelector('#containerWrapper');

  // 运行参数与界面依赖同步给控制器（回调、组织等随入口变化；验证码弹层、输入框聚焦由界面提供）
  useLayoutEffect(() => {
    controller.setConfig(runtime, { isSingleMingoPlan });
  });
  useLayoutEffect(() => {
    controller.attach(bus, {
      openCaptcha,
      focusInput: () => promptInputRef.current && promptInputRef.current.focus(),
      // 挂了搭建面板时，方案文件随面板同步给请求 context（原 builder:files-sync）
      syncBuilderFiles: !!appBuilderContainer,
    });
    // 界面卸载：摘下界面总线与依赖（会话可能转入后台继续运行）
    return () => controller.detach();
  }, [controller, bus, openCaptcha, appBuilderContainer]);

  useAgentEvent('builder:close', () => controller.hideAppBuilder());
  useAgentEvent('builder:add-edit', payload => controller.addPendingEdit(payload));
  useAgentEvent('plan-card:meta', payload => controller.applyPlanCardMeta(payload));
  useAgentEvent('builder:generate', payload => controller.requestBuild(payload));

  // 落地页三栏：广播 AppBuilder 显隐（AgentLand 据此切布局 + 默认收起会话列表），并订阅会话列表显隐
  useEffect(() => {
    if (!landingLayout) return;
    emitter.emit(AGENT_HEADER_EVENT.BUILDER_VISIBLE, { visible: appBuilderVisible });
  }, [appBuilderVisible, landingLayout]);

  useEffect(() => {
    if (!landingLayout) return;
    const onSidebarState = ({ visible } = {}) => setSidebarCollapsed(!visible);
    emitter.on(AGENT_HEADER_EVENT.SIDEBAR_STATE, onSidebarState);
    return () => emitter.off(AGENT_HEADER_EVENT.SIDEBAR_STATE, onSidebarState);
  }, [landingLayout]);

  useEffect(() => {
    if (hasMessages && sessionId && typeof onSessionActive === 'function') onSessionActive(sessionId);
  }, [hasMessages, onSessionActive, sessionId]);

  useEffect(() => {
    controller.resolvePlanCardMeta();
  }, [controller, disableArtifactMetaFetch, messages]);

  // 记住当前会话（见 runtime/sessionLoader.js rememberCurrentSession）
  useEffect(() => {
    controller.rememberSession();
  }, [controller, sessionId, messages.length, anonymous, initialSessionId, helpMode, rememberHelpSession]);

  // Agent 头部图标在 Mingo 头部（AgentBus 作用域外）渲染，通过全局 emitter 触发本面板的新对话 / 历史
  useEffect(() => {
    const onNew = () => controller.newConversation();

    const onHistory = () => set.historyVisible(true);

    // 会话关闭（点关闭、浏览器前进后退等）：支持后台运行的入口（抽屉、帮助中心）把会话留在后台继续运行，
    // 其余入口中断在途流并调取消接口终止服务端 run（abort 本地 SSE 不会停服务端）
    const onClose = () => controller.close();

    emitter.on(AGENT_HEADER_EVENT.NEW_CONVERSATION, onNew);
    emitter.on(AGENT_HEADER_EVENT.OPEN_HISTORY, onHistory);
    emitter.on(AGENT_HEADER_EVENT.SESSION_CLOSE, onClose);
    return () => {
      emitter.off(AGENT_HEADER_EVENT.NEW_CONVERSATION, onNew);
      emitter.off(AGENT_HEADER_EVENT.OPEN_HISTORY, onHistory);
      emitter.off(AGENT_HEADER_EVENT.SESSION_CLOSE, onClose);
    };
  }, [controller, set]);

  // 入口交接 / 恢复上次会话（见 runtime/handoff.js）
  // 接上已有内容的会话（后台运行中 / 主动关闭后重新打开、固定切换重挂）时不再恢复上次会话；
  // 但带着首页交接的新任务进入时：运行中先确认，确认后终止并开新会话再发起
  useEffect(() => {
    const attachments = window.mingoInitialAttachments;
    const hasInitial = !!window.mingoInitialMessage || (Array.isArray(attachments) && attachments.length > 0);
    if (reattached && !hasInitial && !window.mingoInitialSessionId) return undefined;
    let cancelled = false;
    let cancelHandoff;

    const start = () => {
      if (cancelled) return;
      if (reattached && hasInitial && !window.mingoInitialNewConversation) controller.newConversation();
      cancelHandoff = controller.consumeInitialHandoff();
    };

    if (hasInitial) guardAnyRun(start);
    else start();
    return () => {
      cancelled = true;
      if (cancelHandoff) cancelHandoff();
    };
  }, [controller, reattached, guardAnyRun]);

  // 抽屉重开直接接上后台会话，不再加载历史；头部实例已重建，需要重新同步分享和新窗口入口的数据。
  useEffect(() => {
    if (!reattached || scene !== 'drawer') return;
    const current = controller.getState();

    if (!current.sessionId || !current.messages.length) return;
    emitter.emit(AGENT_HEADER_EVENT.SESSION_ACTIVE, {
      sessionId: current.sessionId,
      title: current.backendSessionTitle || getSessionTitleFromMessages(current.messages),
      drawerSessionScope,
    });
  }, [controller, drawerSessionScope, reattached, scene]);

  // 落地页三栏并排：搭建/预览可见时 AppBuilder 占中栏、对话收右栏；非落地页维持原 absolute 全屏覆盖
  const builderSplit = landingLayout && appBuilderVisible;

  return (
    <>
      {captchaHolder}
      {contextHolder}
      {runGuardHolder}
      <MingoPanel
        controller={controller}
        runtime={runtime}
        isSingleMingoPlan={isSingleMingoPlan}
        promptInputRef={promptInputRef}
        openCaptcha={openCaptcha}
      />
      {appBuilderContainer &&
        createPortal(
          <AppBuilder
            controller={controller}
            visible={appBuilderVisible}
            isSingleMingoPlan={isSingleMingoPlan}
            split={builderSplit}
            sidebarCollapsed={sidebarCollapsed}
          />,
          appBuilderContainer,
        )}
    </>
  );
}
