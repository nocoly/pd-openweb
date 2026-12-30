// 方案产物（artifact）文件的拉取与引用归一（由 ChatPanel 原样迁出）。
import { fetchArtifactFile, fetchArtifactFileContent, fetchArtifactFileList } from '../agentService';
import { FILE_ENTRIES } from '../AppBuilder/fileRegistry';
import { readField, stringValue } from '../valueUtils';

// 流式中，artifact-file-written 回写时拉取签名 URL 并 fetch 内容，覆盖 file 状态
export function fetchAndWriteArtifact(bus, data) {
  const artifactId = data.artifactId || data.ArtifactId;
  const versionId = data.versionId || data.VersionId || data.draftVersionId || data.DraftVersionId;

  if (!artifactId || !versionId || !data.path) return Promise.resolve();
  return fetchArtifactFile({ artifactId, versionId, path: data.path })
    .then(meta => {
      if (!meta || !meta.url) throw new Error('missing url');
      return fetch(meta.url).then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      });
    })
    .then(content => bus.emit('file:write', { path: data.path, content }))
    .catch(err => console.error('[agent] fetch artifact failed', data.path, err));
}

// 历史：并行拉取已提交版本的文件，但严格按 FILE_ENTRIES 顺序回写 file:write。
// useFileStore 的侧栏/面板按文件「首次出现」排序（pathOrder），若按并行完成顺序回写会打乱次序，
// 与实时 fence 顺序（plan → roles → worksheets → custom-pages → custom-actions → workflows）对不上。
//
// 先列出该版本「实际存在」的文件（含签名 url），与前端登记表 FILE_ENTRIES 取交集后再拉——避免对不存在的
// 已登记文件（如本应用没有 AI 助手时的 ai-assistants.json）硬拉、并误生成空 tab；列表已带 url，直接拉内容。
// 列举接口异常时回退到逐文件按 path 取 url 再拉的全量模式，不漏文件。
export async function loadCommittedArtifactFiles(bus, artifactId, versionId) {
  let urlByPath = null;

  try {
    const map = await fetchArtifactFileList({ artifactId, versionId });

    if (map instanceof Map) urlByPath = map;
  } catch (err) {
    console.error('[agent] list artifact files failed', err);
  }

  const entries = urlByPath ? FILE_ENTRIES.filter(entry => urlByPath.has(entry.file)) : FILE_ENTRIES;

  const loaded = await Promise.all(
    entries.map(async entry => {
      try {
        const content = await fetchArtifactFileContent({
          artifactId,
          versionId,
          path: entry.file,
          urlByPath,
        });

        return content ? { path: entry.file, content } : null;
      } catch (err) {
        console.error('[agent] fetch artifact failed', entry.file, err);
        return null;
      }
    }),
  );

  // Promise.all 结果与入参同序，按此顺序回写即与实时一致
  loaded.forEach(item => item && bus.emit('file:write', { path: item.path, content: item.content }));
}

export function getArtifactVersionKey(artifactId, versionId) {
  return artifactId && versionId ? `${artifactId}:${versionId}` : '';
}

export function normalizeArtifactRef(artifact) {
  if (!artifact) return null;
  const artifactId = stringValue(readField(artifact, 'artifactId')) || stringValue(readField(artifact, 'id'));
  const versionId =
    stringValue(readField(artifact, 'versionId')) ||
    stringValue(readField(artifact, 'artifactVersionId')) ||
    stringValue(readField(artifact, 'draftVersionId'));

  if (!artifactId || !versionId) return null;

  return {
    artifactId,
    versionId,
    name: stringValue(readField(artifact, 'name')) || stringValue(readField(artifact, 'appName')) || '',
    versionLabel: stringValue(readField(artifact, 'versionLabel')) || '',
    planMarkdown: typeof readField(artifact, 'planMarkdown') === 'string' ? readField(artifact, 'planMarkdown') : '',
  };
}

export function loadCommittedArtifactFilesOnce(ctx, { artifactId, versionId, loading = false, force = false } = {}) {
  const { customLoadCommittedArtifactFiles } = ctx.config;
  const { run, bus } = ctx;

  const key = getArtifactVersionKey(artifactId, versionId);

  if (!key) return Promise.resolve(false);
  if (!force && run.committedFilesFetched.has(key)) {
    return run.committedFilesLoading.get(key) || Promise.resolve(false);
  }

  run.committedFilesFetched.add(key);
  if (loading) bus.emit('builder:loading', true);

  const promise = (
    customLoadCommittedArtifactFiles
      ? customLoadCommittedArtifactFiles({ artifactId, versionId, bus, force })
      : loadCommittedArtifactFiles(bus, artifactId, versionId)
  )
    .then(() => true)
    .finally(() => {
      if (loading) bus.emit('builder:loading', false);
    });

  run.committedFilesLoading.set(key, promise);

  return promise;
}
