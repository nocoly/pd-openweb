// 搭建面板（AppBuilder）显隐与首轮自动打开（由 ChatPanel 迁出）。

export function autoOpenInitialBuilderIfNeeded(ctx, { artifactId, versionId, versionLabel, name } = {}) {
  const { disableAppBuilder, isMobile } = ctx.config;
  const { run, bus } = ctx;

  if (!disableAppBuilder && !isMobile && run.autoOpenInitialBuilder && artifactId && versionId) {
    run.autoOpenInitialBuilder = false;
    bus.emit('builder:open', {
      artifactId,
      versionId,
      versionLabel,
      name,
    });
  }
}

export function revealAppBuilder(ctx) {
  const { landingLayout } = ctx.config;
  const { set } = ctx;

  if (!ctx.getState().appBuilderVisible && landingLayout) set.historyScrollSignal(s => s + 1);
  set.appBuilderVisible(true);
}

export function hideAppBuilder(ctx) {
  const { set } = ctx;

  set.appBuilderVisible(false);
}
