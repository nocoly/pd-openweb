// 终止事件：错误与一轮完成。
import { emitter } from 'src/utils/platform/browser/dom';
import { AGENT_HEADER_EVENT, getCompletedText } from '../../agentService';
import {
  applyCompletedAppName,
  ensureCompletedText,
  markBuildProgressAborted,
  markBuildProgressFinished,
  reconcileBuildResponse,
  upsertRebuildConfirm,
} from '../../streamEvents';
import { readField, stringValue } from '../../valueUtils';
import { getSessionTitleFromMessages } from '../messages';
import { autoOpenInitialBuilderIfNeeded } from '../panel';

// 错误事件：拦截卡与进度卡停止
export function applyErrorEvent(ctx, assistantId, event) {
  const { set, bus } = ctx;

  if (event.eventName === 'error') {
    bus.emit('build:phase', 'failed');
    // 以贴底浮动拦截卡呈现（errorCode 决定形态：insufficient_credit→充值 / 其它→重试）。
    set.interceptError({
      errorCode: event.payload.errorCode || '',
      message: event.payload.errorMessage || _l('Agent 执行失败'),
    });
    // 搭建异常：停掉进度卡里所有 loading（运行中的步骤不再无限转圈）
    set.messages(current => current.map(m => (m.id === assistantId ? markBuildProgressAborted(m) : m)));
  }
}

// 一轮完成：确认节点 halt、续建态、messageId、版本基线、搭建总结标记、会话激活广播
export function applyCompletedEvent(ctx, assistantId, event) {
  const { sessionId } = ctx.getState();
  const { run, set, bus } = ctx;

  if (event.eventName === 'completed') {
    // plan 漂移确认：这是 halt 信号而非真正收尾，drift 卡片已由 workflow-plan-drift-detected 渲染，
    // 不做 build 收尾（不盖 finishedAt、不切 build:phase=completed），等用户在卡片上二选一。
    if (stringValue(readField(event.payload.data, 'status')) === 'awaiting_plan_drift_confirmation') {
      return;
    }

    // 意图弹层确认（路径 E）：有进度会话的模糊表达经分类器判 rebuild/低置信/unrelated → 弹层让用户定夺。
    // 无专属事件，直接由 completed payload（带 stepId + 动态 options）驱动卡片；同样 halt 不收尾。
    if (stringValue(readField(event.payload.data, 'status')) === 'awaiting_rebuild_confirmation') {
      const data = event.payload.data;
      set.messages(current => current.map(m => (m.id === assistantId ? upsertRebuildConfirm(m, data) : m)));
      return;
    }

    // 续建态标记：build 软中断（status=interrupted / resumable=true）置位，成功收尾清除。
    // 下一条消息据此决定是否重传 plan context（见 streamAgentResponse），避免续建误判 plan 漂移。
    const completedStatus = stringValue(readField(event.payload.data, 'status'));
    run.buildResumable = completedStatus === 'interrupted' || readField(event.payload.data, 'resumable') === true;

    // V6.4：completed 顶层直接回传本轮 assistant 消息的后端 messageId（SSE 帧是 PascalCase 的 MessageId，
    // 已在 normalizeStreamEvent 归一化为 messageId），
    // 直接写为该气泡的锚点，分享 / 重新生成在收到 completed 后立即可用，不再为拿它整拉一次消息列表。
    // 拿不到的场景（取消 / 出错 / 缓存命中 / 无文本产出）恰好都是消息本就不落库的场景，无需特殊处理
    const completedMessageId = stringValue(event.payload && event.payload.messageId);

    if (completedMessageId) {
      run.roundMessageId = completedMessageId;
      set.messages(current => current.map(m => (m.id === assistantId ? { ...m, messageId: completedMessageId } : m)));
    }

    const text = getCompletedText(event.payload.data);
    const responseText = stringValue(readField(readField(event.payload.data, 'response'), 'text'));

    if (responseText || text) {
      set.messages(current =>
        current.map(message => {
          if (message.id !== assistantId) return message;
          const agent = message.agentName || event.payload.agentName || run.roundAgent;

          return agent === 'build-app-agent' && responseText
            ? reconcileBuildResponse(message, responseText)
            : ensureCompletedText(message, text);
        }),
      );
    }

    // build 流收尾：给进度卡盖上 finishedAt，BuildProgress 据此折叠并展示总耗时
    set.messages(current => current.map(m => (m.id === assistantId ? markBuildProgressFinished(m) : m)));

    // plan agent 走 artifact.name；build agent 在 completed 顶层直接铺 appName
    const artifact = readField(event.payload.data, 'artifact');
    const name =
      stringValue(readField(artifact, 'name')) ||
      stringValue(readField(event.payload.data, 'name')) ||
      stringValue(readField(event.payload.data, 'appName'));
    const versionLabel =
      stringValue(readField(artifact, 'versionLabel')) || stringValue(readField(event.payload.data, 'versionLabel'));
    const committedArtifactId =
      stringValue(readField(artifact, 'artifactId')) ||
      stringValue(readField(artifact, 'id')) ||
      stringValue(readField(event.payload.data, 'artifactId'));
    const committedVersionId =
      stringValue(readField(artifact, 'versionId')) ||
      stringValue(readField(artifact, 'artifactVersionId')) ||
      stringValue(readField(event.payload.data, 'artifactVersionId')) ||
      stringValue(readField(event.payload.data, 'versionId'));

    // 本轮提交出的新版本即"最新"，把选中基线对齐到它（默认基于最新继续）
    if (committedArtifactId && committedVersionId) {
      run.selectedVer = { artifactId: committedArtifactId, versionId: committedVersionId, versionLabel };
      if (versionLabel) run.latestVerLabel = versionLabel;
    }

    if (name) {
      set.messages(current => current.map(m => (m.id === assistantId ? applyCompletedAppName(m, name) : m)));
    }

    // 带上本轮提交出的 plan artifactId / versionId：AppBuilder 据此拉取 build 费用预估
    if (name || versionLabel || committedArtifactId) {
      bus.emit('app:meta', { name, versionLabel, artifactId: committedArtifactId, versionId: committedVersionId });
    }

    autoOpenInitialBuilderIfNeeded(ctx, {
      artifactId: committedArtifactId,
      versionId: committedVersionId,
      versionLabel,
      name,
    });

    // build 流到尾把状态切到 completed；plan 流没有 appId，不影响 Sidebar 状态条
    if (run.appMeta.appId) bus.emit('build:phase', 'completed');

    // 一轮结束：会话此时已在服务端落库，再次广播让 /agent 落地页刷新左侧历史并选中
    // title：优先后端会话标题（firstMessage，含重命名），取不到再回退首条用户消息，供分享弹窗标题默认值
    // persisted：本次广播时会话确已落库，落地页据此只在「首次落库」刷新左栏，后续每轮不再整拉列表
    emitter.emit(AGENT_HEADER_EVENT.SESSION_ACTIVE, {
      sessionId,
      title: ctx.getState().backendSessionTitle || getSessionTitleFromMessages(ctx.getState().messages),
      persisted: true,
      drawerSessionScope: ctx.config.drawerSessionScope,
    });
  }
}
