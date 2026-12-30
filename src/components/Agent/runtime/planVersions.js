// 方案版本与搭建面板事件：打开历史版本、应用元信息、plan-card 图标回填（由 ChatPanel 迁出）。
import { fetchArtifactAppMeta } from '../agentService';
import { reduceBuilderEvent } from '../builder/builderState';
import { loadCommittedArtifactFilesOnce } from './artifacts';
import { revealAppBuilder } from './panel';

// 点对话里的方案便签（SchemePill）重看搭建预览：此前面板可能被整个关掉（appBuilderVisible=false，
// AppBuilder 渲染 null），仅靠 AppBuilder 内部开浮层看不到。这里先把面板显出来，再由 AppBuilder
// 自身的 builder:open-preview 监听打开预览浮层（两个监听挂同一事件，互不影响）。
// 同时打开预览浮层（已有 appId 时；原 AppBuilder 自身对 builder:open-preview 的监听）
export function openPreview(ctx) {
  const { disableAppBuilder } = ctx.config;

  if (!disableAppBuilder) {
    revealAppBuilder(ctx);
    ctx.set.builder(builder => reduceBuilderEvent(builder, 'builder:open-preview'));
  }
}

export function openPlanVersion(ctx, payload = {}) {
  const { disableAppBuilder, customLoadCommittedArtifactFiles, deferCommittedAppMetaUntilFilesLoaded, isMobile } =
    ctx.config;
  const { run, bus } = ctx;

  const { artifactId, versionId, name, versionLabel, source, appId, built } = payload || {};
  let loadFilesPromise = Promise.resolve();
  // 历史已搭建版本：透传 appId + built，让 AppBuilder 还原完成态（Sidebar「打开应用」/ Header「已使用 v* 搭建」）；
  // built 为显式布尔，切回未搭建版本时（built=false）由 AppBuilder 清掉残留的 appId / 完成态
  const appMetaPayload = { name, versionLabel, artifactId, versionId, appId, built };
  const shouldDeferAppMeta =
    deferCommittedAppMetaUntilFilesLoaded && artifactId && versionId && !!customLoadCommittedArtifactFiles;

  // 历史卡片点击：带 artifact 引用时，把已提交版本的 5 个文件灌进 AppBuilder 再打开；
  // 实时流式没有引用（文件已在 store 里），直接打开即可。
  if (artifactId && versionId) {
    // 记下当前查看的版本，作为下一轮"继续对话"的基线（点回旧版本即基于旧版本调整）
    run.selectedVer = { artifactId, versionId, versionLabel: versionLabel || '' };
    if (!shouldDeferAppMeta) bus.emit('app:meta', appMetaPayload);
    loadFilesPromise = loadCommittedArtifactFilesOnce(ctx, {
      artifactId,
      versionId,
      loading: true,
      force: !!customLoadCommittedArtifactFiles && source === 'plan-card',
    });
    if (shouldDeferAppMeta) loadFilesPromise.finally(() => bus.emit('app:meta', appMetaPayload));
  }

  if (isMobile) {
    loadFilesPromise.finally(() => bus.emit('mobile:open-overview', payload));
    return;
  }

  if (!disableAppBuilder) revealAppBuilder(ctx);
}

export function applyAppMeta(ctx, { name, versionLabel } = {}) {
  const { run, set } = ctx;

  if (name) {
    run.appMeta.name = name;
    set.currentAppName(name);
  }

  // 激活版本切换（实时提交 / 点击历史卡片打开版本）时更新，驱动 plan-card 选中态
  if (versionLabel) set.activeVersionLabel(versionLabel);
}

export function applyPlanCardMeta(ctx, { artifactId, versionId, appIcon, appColor, appName } = {}) {
  const { set } = ctx;

  if (!artifactId || !versionId) return;

  set.messages(cur =>
    cur.map(m => ({
      ...m,
      parts: (m.parts || []).map(p =>
        p.kind === 'plan-card' && p.artifactId === artifactId && p.versionId === versionId
          ? {
              ...p,
              appMetaResolved: true,
              appIcon: appIcon || p.appIcon || '',
              appColor: appColor || p.appColor || '',
              name: appName || p.name || '',
            }
          : p,
      ),
    })),
  );
}

// 历史还原 / 修改已有应用的已提交 plan 卡片缺少真实图标主色（还原时未带 appIcon/appColor）：
// 不阻塞首屏，异步从该版本的 /jsons/app.json 拉取并回填（与 AppBuilder 读的是同一份）。
// 拉到前卡片图标区留空（见 PlanCard 的 showPlaceholder），拉到后才落真实图标；
// 无论成功/失败都标 appMetaResolved，让卡片不再重复拉取。
export function resolvePlanCardMeta(ctx) {
  const { disableArtifactMetaFetch } = ctx.config;
  const { messages } = ctx.getState();
  const { run, set } = ctx;

  if (disableArtifactMetaFetch) return;

  const targets = [];

  messages.forEach(m =>
    (m.parts || []).forEach(p => {
      if (
        p.kind === 'plan-card' &&
        p.status === 'committed' &&
        p.artifactId &&
        p.versionId &&
        !p.appIcon &&
        !p.appColor &&
        !p.appMetaResolved
      ) {
        targets.push({ artifactId: p.artifactId, versionId: p.versionId });
      }
    }),
  );

  targets.forEach(({ artifactId, versionId }) => {
    const key = `${artifactId}:${versionId}`;

    if (run.planMetaFetched.has(key)) return;
    run.planMetaFetched.add(key);

    const resolve = meta =>
      set.messages(cur =>
        cur.map(m => ({
          ...m,
          parts: (m.parts || []).map(p =>
            p.kind === 'plan-card' && p.artifactId === artifactId && p.versionId === versionId
              ? {
                  ...p,
                  appMetaResolved: true,
                  appIcon: p.appIcon || (meta && meta.appIcon) || '',
                  appColor: p.appColor || (meta && meta.appColor) || '',
                }
              : p,
          ),
        })),
      );

    fetchArtifactAppMeta({ artifactId, versionId })
      .then(resolve)
      .catch(err => {
        console.error('[agent] fetch plan-card app meta failed', key, err);
        resolve(null);
      });
  });
}
