// 会话运行时测试脚手架：可编排的 agent 接口桩 + 由真实会话对象组装的 ctx。
// 每次 agentExecuteStream 依次取一份脚本：{ text }（SSE 文本）/ { error }（非 2xx 响应）/ { hang: true }（挂起直到中止）。
const { EventEmitter } = require('events');
const { createLoader } = require('./loadModule');

function sseBlock(eventType, payload = {}) {
  return `event: ${eventType}\ndata: ${JSON.stringify({ EventType: eventType, ...payload })}\n\n`;
}

function createAgentApi() {
  const api = {
    streamCalls: [],
    cancelCalls: [],
    scripts: [],
    sessionMessages: [],
    usage: { settled: true, credits: 2 },
    agentExecuteStream(args, { abortController } = {}) {
      // 与真实 fetch 一致：signal 已中止时立即以 AbortError 失败
      if (abortController && abortController.signal.aborted) {
        const error = new Error('The operation was aborted');

        error.name = 'AbortError';
        return Promise.reject(error);
      }

      api.streamCalls.push(args);
      const script = api.scripts.shift() || { text: sseBlock('completed', { Data: {} }) };

      if (script.error) return Promise.resolve(script.error);
      const encoder = new TextEncoder();
      const chunks = script.hang ? [] : [script.text];
      const body = new ReadableStream({
        start(controller) {
          if (!abortController) return;
          abortController.signal.addEventListener('abort', () => {
            const error = new Error('BodyStreamBuffer was aborted');

            error.name = 'AbortError';
            try {
              controller.error(error);
            } catch {
              /* 已关闭 */
            }
          });
        },
        pull(controller) {
          if (script.hang) return new Promise(() => {});
          if (!chunks.length) {
            controller.close();
            return undefined;
          }

          controller.enqueue(encoder.encode(chunks.shift()));
          return undefined;
        },
      });

      return Promise.resolve({ ok: true, status: 200, body });
    },
    agentCancel(args) {
      api.cancelCalls.push(args.sessionId);
      return Promise.resolve();
    },
    getAgentSessionsMessages: () => Promise.resolve({ messages: api.sessionMessages, totalCount: 0 }),
    getAgentSessions: () => Promise.resolve({ sessions: [] }),
    getArtifactsVersionsFiles: () => Promise.resolve({ files: [] }),
    getArtifactsVersionsFilesByPath: () => Promise.resolve({}),
    getAgentBillingUsage: () =>
      Promise.resolve({
        accountStatus: api.usage.settled ? 'settled' : 'pending_aggregate',
        credits: api.usage.credits,
      }),
  };

  api.reset = () => {
    api.streamCalls = [];
    api.cancelCalls = [];
    api.scripts = [];
    api.sessionMessages = [];
  };

  return api;
}

function failure(errorCode, status = 400) {
  return { error: { ok: false, status, text: () => Promise.resolve(JSON.stringify({ errorCode })) } };
}

function installBrowserGlobals() {
  global.alerts = [];
  global.alert = (...args) => global.alerts.push(args);
  global.platformENV = { isPlatform: true };
  global.location = { pathname: '/mingo', href: '' };
  global.md = { global: { Account: { accountId: 'account-1', projects: [{ projectId: 'project-1' }] } } };
  // 非 iframe 环境：window.parent 即自身
  global.parent = global;
}

function createRuntimeLoader(agentApi, extraStubs = {}) {
  installBrowserGlobals();
  const emitter = new EventEmitter();

  const load = createLoader({
    'src/api/agent': agentApi,
    'src/api/project': { getProjectLimitationInfo: () => Promise.resolve({ limitWorksheetCount: 2147483647 }) },
    'src/components/Mingo/permission': { getDefaultMingoProjectId: projectId => projectId || 'project-1' },
    'src/utils/platform/browser/device': { browserIsMobile: () => false },
    'src/utils/platform/browser/dom': { emitter },
    'src/utils/platform/runtime/workspaceEnv': { getWorkspaceEnv: () => ({}) },
    'src/utils/platform/navigation/path': { getPathWithoutSubPath: p => p, pathCompletion: p => p },
    '../appSource': { fetchAppCandidates: () => Promise.resolve([]) },
    '../debug': { logSseEvent: () => {}, IS_DEBUG: false },
    ...extraStubs,
  });

  return { load, emitter };
}

function createBus() {
  const events = [];

  return { events, emit: (topic, payload) => events.push([topic, payload]) };
}

// 用真实会话对象组装 ctx：config 为本次运行参数，actions 为容器动作（测试里记录调用）
function createTestCtx(load, { config = {}, deps = {}, actions = {}, initialSessionId = 'session-1' } = {}) {
  const { createSession } = load('runtime/session.js');
  const session = createSession({
    initialSessionId,
    initialAppBuilderVisible: false,
    selectedProjectId: 'project-1',
    autoOpenInitialOverview: false,
    autoOpenInitialBuilder: false,
  });
  const bus = createBus();
  const calls = [];
  const ctx = {
    getState: session.store.getState,
    set: session.set,
    run: session.run,
    bus,
    config: { mentionEnabled: true, isMobile: false, isSingleMingoPlan: false, ...config },
    deps,
    actions: {
      handleNewConversation: () => calls.push(['handleNewConversation']),
      loadSession: (...args) => {
        calls.push(['loadSession', ...args]);
        return Promise.resolve();
      },
      ...actions,
    },
  };

  return { ctx, session, bus, calls };
}

const tick = () => new Promise(resolve => setTimeout(resolve, 0));

async function waitFor(predicate, message, timeout = 2000) {
  const start = Date.now();

  while (!predicate()) {
    if (Date.now() - start > timeout) throw new Error(`等待超时：${message}`);
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}

module.exports = { createAgentApi, createBus, createRuntimeLoader, createTestCtx, failure, sseBlock, tick, waitFor };
