// 搭建面板（AppBuilder）的会话状态：原 useFileStore 与 AppBuilder 对面板事件的处理，改为纯函数归约。
// 状态存在会话里，面板卸载 / 后台运行期间事件照常消化，重新挂载直接读到最新状态。
// 每个分支与原监听逐一对应（注释保留原实现的说明）。
import { entryByPath, makeInitialFiles, META_FILE_ENTRIES, parseFile } from '../AppBuilder/fileRegistry';

// 应用元信息文件路径（非 tab）。app.json 里的 planGenerationId 是方案"代次"标识：
// 值变化 = 后端 agent 把整套方案推倒重写（而非局部修订），前端据此清空旧视图重渲染。
export const META_FILE_PATH = META_FILE_ENTRIES[0].file;

// build agent step → 预览跟随的侧栏 tab
const STEP_TO_SIDEBAR_KEY = {
  'step-build-worksheets': 'worksheets',
  // 补表关联仍在工作表上加字段，停留在工作表 tab 让用户看到关联字段陆续出现
  'step-build-relations': 'worksheets',
  // 建页面空壳跳"自定义页面" tab（V5.x：仪表盘/工作台空壳 + 对话机器人合并为并行步
  // step-create-pages-and-chatbots，容器步自身发 workflow-step-start/completed，按容器 id 切 tab）
  'step-create-pages-and-chatbots': 'customPages',
  // V4.3 尾段并行：仪表盘/工作台/角色/工作流四步并发，无法逐个跟随；容器步（step-config-and-design）
  // 起始统一切到"自定义页面"（最直观的产物面），四个分支的 loop-start 不再各自切 tab，避免并发期抖动。
  'step-config-and-design': 'customPages',
};

// 会话归约的面板事件（其余事件只转发给界面订阅方）
export const BUILDER_TOPICS = [
  'file:begin',
  'file:delta',
  'file:end',
  'file:write',
  'file:focus',
  'app:meta',
  'build:phase',
  'builder:generate-accepted',
  'builder:generate-rejected',
  'builder:loading',
  'builder:open-preview',
  'sse:step-progress',
  'sse:custom-pages-created',
  'sse:custom-page-built',
  'sse:worksheet-built',
  'sse:worksheet-views-built',
];

export function createBuilderState() {
  return {
    files: makeInitialFiles(),
    focus: null,
    // 侧栏按文件首次出现的顺序排列，避免后到的文件被 SIDEBAR_ITEMS 固定位插队
    pathOrder: [],
    // 上一次已应用的 planGenerationId；undefined = 尚未见过任何方案。值变化 = 整套方案被推倒重写。
    lastGenId: undefined,
    // app.json 流式累积缓冲：file:delta 逐段拼接后增量解析 planGenerationId。
    appMetaBuf: '',
    // 本轮 app.json 流是否已触发过重置，避免逐 delta 重复 reset。file:begin 时归位。
    regenFired: false,
    // 用户是否主动点过侧栏：置位后流式新产物不再抢焦点，避免正在看的 tab 被自动切走。
    // 解除时机：发起新一轮对话、方案被整套重写、加载历史版本方案——这三种都是"查看对象换了"。
    userPicked: false,
    // 文件开始流的次数：面板据此恢复内容区贴底跟随
    fileBeginSeq: 0,
    appMeta: {
      name: '',
      versionLabel: '',
      appId: '',
      sectionIdByName: {},
      sessionId: '',
      // 当前 plan 产物：拉 build 费用预估用（getAgentBuildEstimate 按 artifactId 取，versionId 变化时重取）
      artifactId: '',
      versionId: '',
    },
    buildPhase: 'idle', // 'idle' | 'building' | 'completed' | 'failed'
    // build 阶段 iframe 跟随的"虚拟 activeKey"，由 sse:step-progress 推动
    previewKey: 'overview',
    // 预览刷新令牌：自定义页面/对话机器人无独立 worksheetId，预览 URL 恒为应用根，完成时 bump 触发重导航
    previewNonce: 0,
    // 方案是否还在流式生成：plan.md 先收流，后面还有一串 jsons 在写，单看某个文件 ready 判不出整份方案完没完
    planStreaming: false,
    // 「生成应用」点击后到搭建真正发起前的过渡态：预检为异步，这段窗口立即禁用按钮
    kickingOff: false,
    // 预览 overlay 显隐：appId 拿到自动开；arrow_back 手动关；buildPhase=completed 自动关
    overlayOpen: false,
    // 本会话已用于搭建的方案版本集合（versionLabel → true）：命中当前版本时「生成应用」转为已搭建态
    builtVersions: {},
    // 正在搭建的版本 label：build 失败时据此回滚 builtVersions，恢复「生成应用」可点
    pendingBuildLabel: '',
    // 点击历史卡片加载已提交版本文件期间：内容区显示骨架屏
    loadingFiles: false,
    // 自定义页面空壳建好后透出的 [{ name, pageId }] 列表（含真实 pageId）
    customPages: [],
    // 预览跳转目标（面板解析 sectionId 后导航）；seq 递增，同一目标再次到达也会触发
    worksheetTarget: null,
    customPageTarget: null,
  };
}

function tryParse(entry, content) {
  try {
    return parseFile(entry, content);
  } catch {
    return undefined;
  }
}

// 从（可能半截的）app.json 文本里尽力取 planGenerationId；取不到返回 undefined。
function readGenId(content) {
  const parsed = tryParse(entryByPath(META_FILE_PATH), content);

  return parsed && typeof parsed === 'object' ? parsed.planGenerationId : undefined;
}

function updateFile(state, path, mutator) {
  const entry = entryByPath(path);

  if (!entry) return state;
  const cur = state.files[path] || { content: '', parsed: null, status: 'idle' };
  const next = mutator(entry, cur);

  return next ? { ...state, files: { ...state.files, [path]: next } } : state;
}

function track(state, path) {
  return state.pathOrder.includes(path) ? state : { ...state, pathOrder: [...state.pathOrder, path] };
}

// 全量重写：除 app.json（本轮新元信息正在写入）外的全部文件回到初始态，清空侧栏与焦点，
// 让本轮随后流入的文件从零重渲染；旧方案连同用户选中的 tab 一起作废，恢复跟随新一版的流式产物
function resetForRegen(state) {
  const fresh = makeInitialFiles();

  fresh[META_FILE_PATH] = state.files[META_FILE_PATH] || fresh[META_FILE_PATH];
  return {
    ...state,
    files: fresh,
    pathOrder: state.pathOrder.filter(p => p === META_FILE_PATH),
    focus: null,
    userPicked: false,
  };
}

// app.json 流式增量到达：比对 planGenerationId，值变化（且非首次）即判定整套方案重写并清空旧视图。
// 只在流式（file:begin/file:delta，历史加载不发这两类事件）触发，故不会误伤切换历史版本。
function trackAppMetaGen(state) {
  if (state.regenFired) return state;
  const genId = readGenId(state.appMetaBuf);

  if (!genId) return state;
  const prevGenId = state.lastGenId;
  const next = { ...state, lastGenId: genId };

  if (prevGenId !== undefined && genId !== prevGenId) return resetForRegen({ ...next, regenFired: true });
  return next;
}

// 清掉待搭建/已搭建标记，让「生成应用」恢复可点。用于：搭建失败（撤销 building 时打的「已搭建」），
// 以及预检拦截、搭建未发起（此时仅清待搭建版本，尚未标「已搭建」）。
function rollbackPendingBuild(state) {
  const label = state.pendingBuildLabel;

  if (!label) return state;
  const builtVersions = { ...state.builtVersions };

  delete builtVersions[label];
  return { ...state, pendingBuildLabel: '', builtVersions };
}

export function reduceBuilderEvent(state, topic, payload = {}) {
  const data = payload || {};

  switch (topic) {
    case 'file:begin': {
      const { path } = data;
      let next = state;

      if (path === META_FILE_PATH) next = { ...next, appMetaBuf: '', regenFired: false };
      next = updateFile(next, path, (entry, cur) => ({
        ...cur,
        content: '',
        parsed: entry.type === 'markdown' ? '' : cur.parsed || null,
        status: 'streaming',
      }));
      next = track(next, path);
      if (!next.userPicked) next = { ...next, focus: path };
      // 方案正在流式写入：任一方案文件开始流即置位（搭建轮不发 file:begin；历史版本走 file:write 不置位）
      return { ...next, planStreaming: true, fileBeginSeq: next.fileBeginSeq + 1 };
    }

    case 'file:delta': {
      const { path, delta } = data;
      let next = state;

      if (path === META_FILE_PATH) next = trackAppMetaGen({ ...next, appMetaBuf: next.appMetaBuf + (delta || '') });
      return updateFile(next, path, (entry, cur) => {
        const content = (cur.content || '') + (delta || '');
        const parsed = entry.type === 'markdown' ? content : tryParse(entry, content) || cur.parsed;

        return { ...cur, content, parsed, status: 'streaming' };
      });
    }

    case 'file:end':
      return updateFile(state, data.path, (entry, cur) => {
        const parsed = tryParse(entry, cur.content);

        return { ...cur, parsed: parsed !== undefined ? parsed : cur.parsed, status: 'ready' };
      });
    case 'file:write': {
      // 历史版本加载 / 流式最终权威写都走此路径：仅同步 app.json 代次基线，不触发重置
      // （重置只由流式 file:delta 负责；历史加载不发 file:delta，借此天然区分两种场景）。
      const { path, content } = data;
      let next = state;

      if (path === META_FILE_PATH) {
        const genId = readGenId(content);

        if (genId) next = { ...next, lastGenId: genId };
      }

      next = updateFile(next, path, (entry, cur) => {
        const parsed = tryParse(entry, content);

        return { ...cur, content, parsed: parsed !== undefined ? parsed : cur.parsed, status: 'ready' };
      });
      return track(next, path);
    }

    case 'file:focus':
      // restore=true 是加载历史版本方案后的定位（换了查看对象），解除锁定并跟随；
      // 其余（流式产物到达）在用户点过侧栏后不再抢焦点。
      if (data.restore) return { ...state, userPicked: false, focus: data.path };
      return state.userPicked ? state : { ...state, focus: data.path };
    case 'app:meta': {
      const { name, versionLabel, appId, sectionIdByName, sessionId, artifactId, versionId, built } = data;
      const prev = state.appMeta;
      let next = {
        ...state,
        appMeta: {
          name: name || prev.name,
          versionLabel: versionLabel || prev.versionLabel,
          // built 为显式布尔（打开历史卡片：已搭建 true / 未搭建 false）时，用本次 appId 覆盖（空串即清残留）；
          // 仅实时流式（built===undefined）维持「有则取、无则保留」语义
          appId: built === undefined ? appId || prev.appId : appId || '',
          sectionIdByName: sectionIdByName || prev.sectionIdByName,
          sessionId: sessionId || prev.sessionId,
          artifactId: artifactId || prev.artifactId,
          versionId: versionId || prev.versionId,
        },
      };

      if (appId) next = { ...next, overlayOpen: true };
      // 历史会话还原「已搭建」完成态：标记该版本已搭建 + 切完成态；停在标签视图（不自动展开预览 overlay）
      if (built === true && versionLabel) {
        next = {
          ...next,
          builtVersions: { ...next.builtVersions, [versionLabel]: true },
          buildPhase: 'completed',
          overlayOpen: false,
        };
      } else if (built === false) {
        // 切回未搭建版本：清掉残留的完成态，恢复「生成应用」可点
        next = { ...next, buildPhase: 'idle' };
      }

      return next;
    }

    case 'build:phase': {
      const phase = payload;

      if (!phase) return state;
      let next = { ...state, buildPhase: phase };

      if (phase === 'completed') next = { ...next, overlayOpen: false };
      // 搭建失败：撤销该版本的已搭建标记，让「生成应用」恢复可点以便重试
      if (phase === 'failed') next = rollbackPendingBuild(next);
      return next;
    }

    case 'builder:generate-accepted': {
      // 预检通过、搭建消息已发送：此刻起把按钮文案切成「已使用 v* 搭建」（禁用）
      const label = state.pendingBuildLabel;

      return label ? { ...state, builtVersions: { ...state.builtVersions, [label]: true } } : state;
    }

    case 'builder:generate-rejected':
      // 预检拦截：搭建未发起，解除发起中过渡态让按钮恢复可点，并清掉待搭建标记
      return rollbackPendingBuild({ ...state, kickingOff: false });
    case 'builder:loading':
      return { ...state, loadingFiles: !!payload };
    case 'builder:open-preview':
      // 点对话里的方案便签重新打开搭建预览：只要已拿到 appId 就允许重开，无 appId 时无可预览不处理
      return state.appMeta.appId ? { ...state, overlayOpen: true } : state;
    case 'sse:step-progress': {
      // build 进度自动跟随：把 iframe 拉到刚被建造的实体页
      const key = STEP_TO_SIDEBAR_KEY[data.stepId];

      if (!key) return state;
      let next = state;

      if (data.status === 'running') next = { ...next, previewKey: key };
      // 自定义页面/对话机器人这类产物建好后，预览 URL 不会变，需主动 bump nonce 触发重导航刷新
      if (key === 'customPages' && data.status === 'completed') next = { ...next, previewNonce: next.previewNonce + 1 };
      return next;
    }

    case 'sse:custom-pages-created':
      // 自定义页面空壳建好：缓存 [{ name, pageId }] 列表，供配置完成时按 index 取页导航
      return Array.isArray(data.pages) ? { ...state, customPages: data.pages } : state;
    case 'sse:custom-page-built': {
      // 单个自定义页面真实配置完成：按 index 取出被配置页面的真实 pageId，交给面板把预览精确导航过去
      const list = state.customPages || [];
      const page = list[data.index || 0] || list[0];

      if (!page || !page.pageId) return state;
      const seq = state.customPageTarget ? state.customPageTarget.seq + 1 : 1;

      return { ...state, customPageTarget: { pageId: page.pageId, seq } };
    }

    case 'sse:worksheet-built':
    case 'sse:worksheet-views-built': {
      // 单个 worksheet 建好（不切 tab，已由步骤进度切过）/ 视图配完（切回工作表 tab）：交给面板解析 sectionId 后跳转
      if (!data.worksheetId) return state;
      const seq = state.worksheetTarget ? state.worksheetTarget.seq + 1 : 1;

      return {
        ...state,
        worksheetTarget: {
          worksheetId: data.worksheetId,
          name: data.name,
          switchTab: topic === 'sse:worksheet-views-built',
          seq,
        },
      };
    }

    default:
      return state;
  }
}

// 会话进入 / 退出生成态（原 chat:submitting 监听）：
// 发起新一轮对话 → 恢复自动跟随、清掉「生成应用」过渡态；收流 → 方案文件不会再有新产物，解除「方案生成中」
export function applySubmitting(state, submitting) {
  if (submitting) return { ...state, userPicked: false, kickingOff: false };
  return { ...state, planStreaming: false };
}

// 用户主动点侧栏切 tab：锁住焦点，后续流式产物不再自动跳走
export function focusByUser(state, path) {
  return { ...state, userPicked: true, focus: path };
}

// 点击「生成应用」：记录待搭建的方案版本，并立即进入发起中过渡态（文案仍是「生成应用」）
export function startGenerate(state) {
  return { ...state, pendingBuildLabel: state.appMeta.versionLabel || '', kickingOff: true };
}

export function setOverlayOpen(state, open) {
  return { ...state, overlayOpen: !!open };
}

export function setPreviewKey(state, previewKey) {
  return { ...state, previewKey };
}

// 预览解析到工作表所在分组后回写 name → sectionId（分组首页兜底 + 后续按名复用）
export function rememberSection(state, name, sectionId) {
  return {
    ...state,
    appMeta: { ...state.appMeta, sectionIdByName: { ...(state.appMeta.sectionIdByName || {}), [name]: sectionId } },
  };
}
