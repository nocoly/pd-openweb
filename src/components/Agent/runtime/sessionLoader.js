// 会话加载相关：补捞后端 messageId（由 ChatPanel 迁出）。
import { emitter } from 'src/utils/platform/browser/dom';
import {
  AGENT_HEADER_EVENT,
  createAgentSessionId,
  fetchAgentSessionTitle,
  fetchSessionBuildSnapshot,
  saveHelpAgentSessionId,
} from '../agentService';
import { fetchAgentSessionMessages } from '../agentService';
import { restorePendingConfirmation } from '../streamEvents';
import { loadCommittedArtifactFilesOnce } from './artifacts';
import { normalizeArtifactRef } from './artifacts';
import { forgetDrawerSession, rememberDrawerSession } from './drawerSession';
import { getSessionTitleFromMessages } from './messages';
import { alignMessageIds } from './messages';
import { hideAppBuilder } from './panel';
import { abortTurn } from './runTurn';
import { readStoppedAsk } from './stoppedBlocks';
import { clearUsagePolls } from './usage';

// 补捞会话消息的后端 messageId 回填到本地消息。assistant 那条已由 completed 事件直接回传（V6.4），
// 这里只用于服务端不随流下发 id 的消息（主要是用户提问那条）——按需调用，不再每轮收尾都拉一次。
// 返回补齐后的消息数组（无补齐 / 失败返回 null）：messagesRef 由 effect 同步，await 后读它会是旧值，
// 故调用方需要立即用结果时直接取返回值。
export async function syncMessageIds(ctx, targetSessionId) {
  const { anonymous } = ctx.config;
  const { set } = ctx;

  if (anonymous || !targetSessionId) return null;

  try {
    const history = await fetchAgentSessionMessages(targetSessionId, { includeUsage: false });

    // 会话可能在补捞期间被切走：仅当仍是同一会话时才回填，避免把上一会话的 id 写进新会话
    if (!Array.isArray(history) || !history.length || ctx.getState().sessionId !== targetSessionId) return null;

    // 对齐结果同时写回并返回（调用方需要立即用到补齐后的列表）
    const patched = alignMessageIds(ctx.getState().messages, history);

    if (patched) set.messages(patched);
    return patched;
  } catch (err) {
    console.error('[agent] sync message ids failed', err);
    return null;
  }
}

// 开始新对话：中断在途流（并终止服务端 run）、重置会话上下文与界面状态
export function handleNewConversation(ctx) {
  const { anonymous, initialSessionId, drawerSessionScope } = ctx.config;
  const { sessionId } = ctx.getState();
  const { run, set } = ctx;
  const { focusInput } = ctx.deps;

  if (run.hasHandoffContext) {
    set.hostContext(null);
    run.hasHandoffContext = false;
  }

  abortTurn(run, sessionId);

  // 用户显式开新对话：清掉记住的上次会话，避免重开抽屉时被旧会话覆盖
  if (drawerSessionScope) {
    rememberDrawerSession(drawerSessionScope, '');
  } else if (!anonymous && !initialSessionId) {
    const accountId =
      (window.md && window.md.global && window.md.global.Account && window.md.global.Account.accountId) || '';

    if (accountId) safeLocalStorageSetItem(`md_agent_last_session_${accountId}`, '');
  }

  clearUsagePolls(ctx); // 新会话：清掉上一会话在途的用量轮询
  run.files = {};
  run.appMeta = { name: '', appId: '', sectionIdByName: {} };
  run.startedPaths = new Set();
  run.committedFilesFetched = new Set();
  run.committedFilesLoading = new Map();
  run.selectedVer = null;
  run.latestVerLabel = '';
  run.buildResumable = false;
  run.lastUserMessage = '';
  run.lastRequest = null;
  set.submitting(false);
  set.messages([]);
  set.sessionDeleted(false);
  set.draft('');
  set.draftAttachments([]);
  set.selectedPromptAgent('');
  set.currentAppName('');
  hideAppBuilder(ctx);
  set.historyVisible(false);
  set.interceptError(null); // 新会话清掉上一会话残留的拦截卡
  set.stoppedAskKey('');
  set.selectedMessageIds([]); // 勾选属于上一会话，新会话一并清掉
  set.backendSessionTitle('');
  set.sessionId(createAgentSessionId());
  setTimeout(() => focusInput && focusInput(), 0);
}

// 加载历史会话：拉取消息还原对话，并把后续请求切到该 sessionId
export async function loadSession(ctx, targetSessionId, options = {}) {
  const {
    anonymous,
    onRetryIntercept,
    deferCommittedAppMetaUntilFilesLoaded,
    helpMode,
    rememberHelpSession,
    isMobile,
    isSingleMingoPlan,
    drawerSessionScope,
  } = ctx.config;
  const { sessionId, historyLoading } = ctx.getState();
  const { run, set, bus } = ctx;

  if (!targetSessionId || historyLoading) return;
  if (run.hasHandoffContext) {
    set.hostContext(null);
    run.hasHandoffContext = false;
  }

  const shouldAutoOpenInitialBuilder = !!options.autoOpenBuilder;
  const initialPlanArtifactRef = normalizeArtifactRef(options.initialPlanArtifact);

  abortTurn(run, sessionId);
  clearUsagePolls(ctx); // 切换会话：清掉上一会话在途的用量轮询，避免写进已切走的消息
  run.lastRequest = null;
  set.historyLoading(true);
  set.sessionDeleted(false); // 重新尝试加载会话即离开「会话已删除」终态
  set.interceptError(null); // 切换会话清掉上一会话残留的拦截卡
  set.stoppedAskKey(readStoppedAsk(targetSessionId)); // 该会话此前被停掉的提问卡，刷新/切回来后不再弹
  set.selectedMessageIds([]); // 勾选的 messageId 属于上一会话，切走即失效
  set.backendSessionTitle('');
  try {
    const isAnonymousMingoPlan = anonymous && isSingleMingoPlan;
    // build 快照与历史消息并行拉：续建态只活在内存 ref 里，刷新/切会话后会退回 false，
    // 导致下一条「继续」重传整份 plan context → 与首建 hash 对不上 → 误弹 plan 漂移；
    // 挂起中的意图弹层同样只是一次性 SSE 事件，刷新即丢，逃生口 none_of_these 随之消失。
    // 匿名态无 build 续建语义，跳过该请求。失败按空快照处理（内部已吞异常）。
    const [history, buildSnapshot] = await Promise.all([
      fetchAgentSessionMessages(targetSessionId, {
        includeUsage: !isAnonymousMingoPlan,
        includeAnonymousPlanArtifact: isAnonymousMingoPlan,
        rawItems: options.initialHistoryMessages,
      }),
      anonymous
        ? Promise.resolve({ resumable: false, pendingConfirmation: null, appId: '' })
        : fetchSessionBuildSnapshot(targetSessionId),
    ]);

    // 回填用户最后一条原始 message：意图弹层选"都不是"(none_of_these)时须原样带回后端供重路由。
    // 不回填的话刷新后该值退化成字面量"继续"，后端重路由失据、大概率又路由回 build-app。
    const lastUserMsg = [...history].reverse().find(m => m.role === 'user' && m.rawText);
    run.lastUserMessage = (lastUserMsg && lastUserMsg.rawText) || '';

    // 匿名智能客服页（/public/mingo/help）：本地记着「问过」就会直进对话，但服务端会话可能已被清空。
    // 这种情况接口是成功返回空列表、没有 error 可 catch，不拦就会停在空白对话区。
    // 按加载失败同样的回退语义静默回帮助首页（入口页在 BACK_TO_WELCOME 里清坏会话并重新签发），
    // 但不弹「加载会话失败」——这不是失败。optional 恢复（带首条提问进入、会话尚未创建）仍按原逻辑跳过。
    if (helpMode && anonymous && !options.optional && !(history && history.length)) {
      set.historyVisible(false);
      emitter.emit(AGENT_HEADER_EVENT.BACK_TO_WELCOME);
      return;
    }

    run.files = {};
    // appId 取自 build 快照：该会话若已建出应用（含搭建中途中断的），续建轮据此打开 iframe 预览。
    // 此处只落 ref 不广播 app:meta——切回历史会话不该径直弹出预览浮层，等用户真的续建时再广播。
    run.appMeta = { name: '', appId: buildSnapshot.appId || '', sectionIdByName: {} };
    run.startedPaths = new Set();
    run.committedFilesFetched = new Set();
    run.committedFilesLoading = new Map();
    // 还原版本基线：历史里最后一张 plan-card 即最新版本，作为"是否最新"的判定基准
    const planCards = history.flatMap(m => (m.parts || []).filter(p => p.kind === 'plan-card' && p.versionId));
    const latestCard = planCards[planCards.length - 1] || null;

    // 续建态：服务端说有未完成搭建 **且** 最新方案确实是那次搭建用的那份。
    // built 由 markBuiltPlanCards 按「plan-card 紧邻的下一条 assistant 消息是否 build-app-agent」判定。
    // 若最新方案尚未搭建过（用户在上次 build 失败/中断后又改出了新方案），就不能标续建态——否则下一条
    // 「搭建」会 omitPlanContext，后端按 __original_inputs__ 的旧方案建，用户既拿不到新方案，
    // 也失去 plan 漂移弹层这个纠正机会。此时照常传新 plan，让后端算出不同 hash 正常弹层由用户定夺。
    // （不刷新时无此问题：每轮 completed 都会重设该 ref，产出新方案那轮自然把它清成 false。）
    run.buildResumable = buildSnapshot.resumable && !(latestCard && !latestCard.built);
    const restoreCard = latestCard || initialPlanArtifactRef;
    const shouldCheckInitialSessionOverview = isMobile && run.autoOpenInitialOverview && !run.initialOverviewOpened;
    const initialSessionOverviewCard = shouldCheckInitialSessionOverview
      ? planCards.find(card => card.artifactId && card.versionId)
      : null;

    if (shouldCheckInitialSessionOverview) {
      run.initialOverviewOpened = true;
    }

    run.selectedVer = latestCard
      ? {
          artifactId: latestCard.artifactId,
          versionId: latestCard.versionId,
          versionLabel: latestCard.versionLabel || '',
        }
      : restoreCard
        ? {
            artifactId: restoreCard.artifactId,
            versionId: restoreCard.versionId,
            versionLabel: restoreCard.versionLabel || '',
          }
        : null;
    run.latestVerLabel = (restoreCard && restoreCard.versionLabel) || '';
    set.submitting(false);
    set.draft('');
    set.draftAttachments([]);
    set.selectedPromptAgent('');
    set.currentAppName(run.appMeta.name || '');
    set.activeVersionLabel(run.latestVerLabel);
    hideAppBuilder(ctx);
    set.messages(restorePendingConfirmation(history, buildSnapshot.pendingConfirmation));
    set.sessionId(targetSessionId);
    set.historyVisible(false);
    // 历史消息渲染后滚到底部，定位到最新一条
    set.historyScrollSignal(s => s + 1);
    // 恢复/续接会话也要广播激活：否则 Mingo 头部 agentSessionId 为空，会话内「新窗口打开」漏带会话 id
    // 先用本地首条消息标题即时广播（会话切换 / URL 需尽快落地）
    emitter.emit(AGENT_HEADER_EVENT.SESSION_ACTIVE, {
      sessionId: targetSessionId,
      title: getSessionTitleFromMessages(history),
      // 从服务端加载而来，必然已落库（也必然已在左栏列表里）
      persisted: true,
      drawerSessionScope,
    });
    // 再异步取后端会话标题（firstMessage，含重命名）优先覆盖：取到且仍是同一会话才回填并再次广播。
    // 匿名会话不在 agent/sessions 里，跳过。
    if (!anonymous) {
      fetchAgentSessionTitle(targetSessionId).then(backendTitle => {
        if (!backendTitle || ctx.getState().sessionId !== targetSessionId) return;
        set.backendSessionTitle(backendTitle);
        emitter.emit(AGENT_HEADER_EVENT.SESSION_ACTIVE, {
          sessionId: targetSessionId,
          title: backendTitle,
          persisted: true,
          drawerSessionScope,
        });
      });
    }

    if (anonymous && isSingleMingoPlan && restoreCard && restoreCard.artifactId && restoreCard.versionId) {
      const shouldOpenInitialBuilder = (isSingleMingoPlan || shouldAutoOpenInitialBuilder) && !isMobile;
      const appMetaPayload = {
        name: restoreCard.name || run.appMeta.name || '',
        versionLabel: run.latestVerLabel,
        artifactId: restoreCard.artifactId,
        versionId: restoreCard.versionId,
      };

      if (!shouldOpenInitialBuilder) {
        if (!deferCommittedAppMetaUntilFilesLoaded) bus.emit('app:meta', appMetaPayload);
        const loadFilesPromise = loadCommittedArtifactFilesOnce(ctx, {
          artifactId: restoreCard.artifactId,
          versionId: restoreCard.versionId,
          loading: !isMobile && (isSingleMingoPlan || shouldAutoOpenInitialBuilder),
        });

        if (deferCommittedAppMetaUntilFilesLoaded) loadFilesPromise.finally(() => bus.emit('app:meta', appMetaPayload));
      }
    }

    // 历史含 plan-card：官网单页 plan 与官网免登录 PC 承接页自动打开 AppBuilder。
    if ((isSingleMingoPlan || shouldAutoOpenInitialBuilder) && !isMobile && restoreCard) {
      bus.emit('builder:open', {
        artifactId: restoreCard.artifactId,
        versionId: restoreCard.versionId,
        versionLabel: run.latestVerLabel,
        name: restoreCard.name || run.appMeta.name || '',
        // 自动打开的最新版本若已搭建，同样还原完成态
        appId: restoreCard.builtAppId || '',
        built: !!restoreCard.built,
      });
    }

    if (initialSessionOverviewCard) {
      bus.emit('builder:open', {
        artifactId: initialSessionOverviewCard.artifactId,
        versionId: initialSessionOverviewCard.versionId,
        versionLabel: initialSessionOverviewCard.versionLabel || '',
        name: initialSessionOverviewCard.name || '',
      });
    }
  } catch (err) {
    console.error('[agent] load session failed', err);
    // 可选恢复（帮助单会话带首条消息进入，固定会话可能尚未创建）：静默跳过，按新会话继续发起
    if (options.optional) return;
    // 会话已不存在（如在其它端被删，404）：不再只是 alert——重置为全新会话，对话区显示「会话已删除」终态。
    // 帮助模式（固定会话回帮助首页）与官网匿名承接（重试拦截）各有回退语义，仍走下方原有流程
    const sessionNotFound = !!err && (err.status === 404 || (err.data && err.data.errorCode === 'session_not_found'));

    if (sessionNotFound && !helpMode && !(anonymous && isSingleMingoPlan)) {
      // 显式清掉记住的会话：handleNewConversation 在带 initialSessionId 进入（如 /mingo/chat/:id）时不清
      const deletedAccountId =
        (window.md && window.md.global && window.md.global.Account && window.md.global.Account.accountId) || '';

      if (drawerSessionScope) {
        forgetDrawerSession(targetSessionId);
        ctx.actions.handleNewConversation();
        emitter.emit(AGENT_HEADER_EVENT.BACK_TO_WELCOME, { drawerSessionScope });
        return;
      }

      if (deletedAccountId) safeLocalStorageSetItem(`md_agent_last_session_${deletedAccountId}`, '');
      ctx.actions.handleNewConversation();
      set.sessionDeleted(true);
      return;
    }

    // 帮助模式记录的会话已不存在（如在其它端被删）：清本地记录，回首页后不再直进对话。
    // 该记录按 accountId 存，仅站内登录态适用；匿名帮助页有自己的会话标记，由入口页在 BACK_TO_WELCOME 时清理
    if (helpMode && !anonymous && rememberHelpSession) saveHelpAgentSessionId('');
    // 加载失败（会话已删除 / 异常）：清掉记住的会话并回到 MingoWelcome 首页，避免停留在坏会话
    const accountId =
      (window.md && window.md.global && window.md.global.Account && window.md.global.Account.accountId) || '';

    if (drawerSessionScope) rememberDrawerSession(drawerSessionScope, '');
    else if (accountId) safeLocalStorageSetItem(`md_agent_last_session_${accountId}`, '');
    set.historyVisible(false);
    emitter.emit(AGENT_HEADER_EVENT.BACK_TO_WELCOME, { drawerSessionScope });
    if (anonymous && isSingleMingoPlan && onRetryIntercept) {
      setTimeout(onRetryIntercept, 1200);
    }
  } finally {
    set.historyLoading(false);
  }
}

// 会话被删除：清掉记住的会话（避免重开抽屉再恢复已删会话）；若删的是当前正在查看的会话，回到 MingoWelcome 首页
export function handleSessionDeleted(ctx, deletedSessionId) {
  const { helpMode, rememberHelpSession, drawerSessionScope } = ctx.config;
  const { sessionId } = ctx.getState();

  if (!deletedSessionId) return;
  if (drawerSessionScope) forgetDrawerSession(deletedSessionId);
  const accountId =
    (window.md && window.md.global && window.md.global.Account && window.md.global.Account.accountId) || '';
  const key = accountId ? `md_agent_last_session_${accountId}` : '';

  if (key && (window.localStorage.getItem(key) || '').trim() === deletedSessionId) {
    safeLocalStorageSetItem(key, '');
  }

  if (deletedSessionId === sessionId) {
    // 帮助模式删除当前会话：清本地记录的帮助会话，回帮助首页且下次进面板不再直进对话
    if (helpMode && rememberHelpSession) saveHelpAgentSessionId('');
    if (drawerSessionScope) ctx.actions.handleNewConversation();
    emitter.emit(AGENT_HEADER_EVENT.BACK_TO_WELCOME, { drawerSessionScope });
  }
}

// 记住当前会话：关闭 Mingo 抽屉会卸载本面板，重开默认新会话。仅在会话已有消息时持久化 sessionId
// （避免回写从未提交到后端的空会话，重开恢复时触发 404）；匿名 / 产品续建模式不参与。
// session-bot- 为单轮 bot 工具调用会话，不可续接（已从历史列表排除），同样不记作"上次会话"。
// 帮助模式（智能客服）会话不记作"上次会话"（避免通用抽屉重开被恢复进未钉 agent 的对话），
// 改按人记录帮助会话 id：下次进帮助面板直接进对话详情恢复该会话。
export function rememberCurrentSession(ctx) {
  const { anonymous, initialSessionId, helpMode, rememberHelpSession, drawerSessionScope } = ctx.config;
  const { sessionId, messages } = ctx.getState();

  if (helpMode) {
    if (rememberHelpSession && !anonymous && sessionId && messages.length) saveHelpAgentSessionId(sessionId);
    return;
  }

  if (anonymous || initialSessionId || !sessionId || !messages.length || sessionId.startsWith('session-bot-')) {
    return;
  }

  if (drawerSessionScope) {
    rememberDrawerSession(drawerSessionScope, sessionId);
    return;
  }

  const accountId =
    (window.md && window.md.global && window.md.global.Account && window.md.global.Account.accountId) || '';

  if (accountId) safeLocalStorageSetItem(`md_agent_last_session_${accountId}`, sessionId);
}
