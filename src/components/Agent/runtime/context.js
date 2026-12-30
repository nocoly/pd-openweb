// 请求 context 组装：当前组织、当前应用、方案文件、@ 应用、常用应用兜底、宿主上下文与引用。
import { getWorkspaceEnv } from 'src/utils/platform/runtime/workspaceEnv';
import { fetchAppCandidates } from '../appSource';
import {
  composeAppContext,
  getCurrentAppId,
  getCurrentProjectId,
  hasMeaningfulContext,
  isAppListPage,
} from '../buildContext';
import { takeQuotes } from './host';

export function getContextProjectId(ctx) {
  const { runtimeProjectId } = ctx.config;
  const { selectedProjectId, hostContext } = ctx.getState();

  return (
    (ctx.run.hasHandoffContext && hostContext?.projectId) ||
    runtimeProjectId ||
    selectedProjectId ||
    getCurrentProjectId()
  );
}

// 当前所在应用 id，按可信度取：本会话 build 新建的应用 > URL /app/:appId >
// 运行时环境上报的应用（工作流编辑、字段配置、表单设置、应用管理等地址不含 appId 的页面靠它）。
// 停留在应用列表页（/app/my、/app/lib）时显式判为不在应用下，不让续建会话的 appId 泄漏。
export function resolveCurrentAppId(ctx) {
  const { run } = ctx;

  if (isAppListPage()) return '';

  return run.appMeta.appId || getCurrentAppId() || getWorkspaceEnv().appId || '';
}

// 把当前 plan 文件拼成发给后端的 context。
// 正常 build、"继续"、plan 漂移 confirmation（尤其 rebuild 要按新方案从头建）都靠它带上当前方案数据。
// 当前应用由 composeChatContext 的 currentApp 表达，后端已废弃顶层 defaultAppId，不再传。
export function composeCurrentContext(ctx) {
  const { run } = ctx;

  const composed = composeAppContext({
    files: run.files,
    appName: run.appMeta.name || '',
  });

  return hasMeaningfulContext(composed) ? composed : undefined;
}

// 常用应用列表：非应用内且用户未 @ 任何应用时，带给后端作兜底候选（设计稿 commonApps）。
// 与 @应用浮层共用 appSource：SearchMyApps（最近+命中排序）+ 收藏置顶，模块级缓存（不再每条消息重复拉）。
// context 里只需 { name, id }，截断 20 条避免大列表占 token。
export async function fetchCommonApps(ctx) {
  const candidates = await fetchAppCandidates(getContextProjectId(ctx));

  return candidates.slice(0, 20).map(a => ({ name: a.name, id: a.id }));
}

// 在 build context 之外，按设计稿补充对话上下文：
// mentions（@ 的应用）、currentApp（应用内默认当前应用）、commonApps（非应用内且未 @ 时的常用应用兜底）。
// currentOrganization 暂不处理。
export async function composeChatContext(ctx, mentions, { omitPlanContext = false } = {}) {
  const { run } = ctx;

  // 续建态省略 plan 派生字段（worksheets/groupNames…），只保留对话上下文（当前应用 / @ / 常用应用），
  // 后端据 __original_inputs__ 续建，不触发 plan 漂移判定。
  const base = (!omitPlanContext && composeCurrentContext(ctx)) || {};
  const extra = {};

  const normalizedMentions = (Array.isArray(mentions) ? mentions : [])
    .filter(m => m && m.id)
    .map(m => ({
      type: m.type || 'app',
      name: m.name,
      id: m.id,
      projectId: m.projectId,
      ...(m.appId ? { appId: m.appId } : {}),
    }));

  if (normalizedMentions.length) extra.mentions = normalizedMentions;

  const appId = resolveCurrentAppId(ctx);

  if (appId) {
    // 运行时环境里的应用与应用项信息由各页面上报。必须比对 appId：本会话 build 新建的应用
    // 优先于 URL，此时环境里仍是用户实际停留的那个应用，不比对会把另一个应用的信息挂上来。
    const env = getWorkspaceEnv();
    const envMatchesApp = env.appId === appId;

    // 应用内：默认带当前应用。名称优先取本会话新建应用的名字（build 流程中只有它有值），
    // 其次取环境上报的当前应用名——打开已有应用时前者为空，靠后者补全。
    extra.currentApp = {
      name: run.appMeta.name || (envMatchesApp ? env.appName : '') || undefined,
      appId,
    };

    // 用户当前停留的应用项（工作表 / 自定义页面 / 对话机器人）
    const currentItem =
      envMatchesApp && env.itemId
        ? {
            type: env.itemType,
            id: env.itemId,
            name: env.itemName || undefined,
            // viewId / viewName 仅工作表有效，其余应用项没有视图概念
            ...(env.itemType === 'worksheet' && env.viewId
              ? { viewId: env.viewId, viewName: env.viewName || undefined }
              : {}),
          }
        : null;

    if (currentItem) extra.currentApp.currentItem = currentItem;
  } else {
    // 分组内 AI 创建：应用尚未建出来(无 appId)时带上分组 id，让新应用归入该分组
    if (run.groupId) extra.groupId = run.groupId;

    // 非应用内且未 @ 应用：带常用应用列表兜底
    if (!normalizedMentions.length) {
      const commonApps = await fetchCommonApps(ctx);

      if (commonApps.length) extra.commonApps = commonApps;
    }
  }

  // 宿主引用：并入 mentions（与 @ 应用同一列表，type 区分对象类型）；不参与上面「是否 @ 应用」的常用应用兜底判断
  const quotes = takeQuotes(ctx);

  if (quotes.length) extra.mentions = [...(extra.mentions || []), ...quotes];

  // 宿主上下文最后合并：宿主显式提供的字段（如当前所在视图）优先
  const { hostContext } = ctx.getState();
  const merged = { ...base, ...extra, ...(hostContext || {}) };
  return Object.keys(merged).length ? merged : undefined;
}
