// 方案文件流事件。
import { forwardFileEvent } from '../../streamEvents';
import { readField, stringValue } from '../../valueUtils';
import { fetchAndWriteArtifact } from '../artifacts';
import { autoOpenInitialBuilderIfNeeded, revealAppBuilder } from '../panel';

// 方案文件流：artifact-file-* 转发、应用名、单页 plan 的版本提交
export function applyArtifactFileEvent(ctx, assistantId, event, data) {
  const { disableAppBuilder, disableArtifactFileFetch, isSingleMingoPlan } = ctx.config;
  const { sessionId } = ctx.getState();
  const { run, set, bus } = ctx;

  if (!disableAppBuilder && event.eventName === 'artifact-file-writing' && !data.skipped && data.path) {
    revealAppBuilder(ctx);
  }

  if (!disableAppBuilder && event.eventName === 'artifact-file-content-delta' && data.path) {
    revealAppBuilder(ctx);
  }

  if (event.eventName === 'artifact-file-content-delta' && data.path) {
    if (!run.startedPaths.has(data.path)) {
      run.startedPaths.add(data.path);
      bus.emit('file:begin', { path: data.path });
      bus.emit('file:focus', { path: data.path });
    }
  }

  if (!disableArtifactFileFetch && event.eventName === 'artifact-file-written' && data.path) {
    fetchAndWriteArtifact(bus, data);
  }

  // artifact-file-* 事件既要驱动 AppBuilder 文件流（bus），也要驱动 plan-card 状态（appendEventToParts）
  forwardFileEvent(event, bus);

  // plan 流：服务端在 artifact-draft-started 就把 fence 上的 name 透出，提前一整轮写入即可拿到 appName
  if (event.eventName === 'artifact-draft-started') {
    const earlyName = stringValue(readField(event.payload.data, 'name'));

    if (earlyName && earlyName !== run.appMeta.name) {
      run.appMeta.name = earlyName;
      set.currentAppName(earlyName);
      bus.emit('app:meta', { name: earlyName, sessionId });
    }
  }

  if (isSingleMingoPlan && event.eventName === 'artifact-version-committed') {
    const name = stringValue(readField(data, 'name'));
    const versionLabel = stringValue(readField(data, 'versionLabel'));
    const committedArtifactId = stringValue(readField(data, 'artifactId')) || stringValue(readField(data, 'id'));
    const committedVersionId =
      stringValue(readField(data, 'versionId')) ||
      stringValue(readField(data, 'artifactVersionId')) ||
      stringValue(readField(data, 'draftVersionId'));

    if (name) {
      run.appMeta.name = name;
      set.currentAppName(name);
    }

    if (committedArtifactId && committedVersionId) {
      run.selectedVer = {
        artifactId: committedArtifactId,
        versionId: committedVersionId,
        versionLabel,
      };
      if (versionLabel) run.latestVerLabel = versionLabel;
    }

    if (name || versionLabel || committedArtifactId || committedVersionId) {
      bus.emit('app:meta', {
        name,
        versionLabel,
        artifactId: committedArtifactId,
        versionId: committedVersionId,
        sessionId,
      });
    }

    autoOpenInitialBuilderIfNeeded(ctx, {
      artifactId: committedArtifactId,
      versionId: committedVersionId,
      versionLabel,
      name,
    });
  }
}
