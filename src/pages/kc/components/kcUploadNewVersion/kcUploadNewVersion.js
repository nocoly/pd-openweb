import React, { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { Flex, Input, Progress } from 'ming-ui/antd-components';
import kcAjax from 'src/api/kc';
import { formatFileSize } from 'src/utils/core/file';
import { getClassNameByExt } from 'src/utils/domain/file/classification';
import RegExpValidator from 'src/utils/domain/validation/expression';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { getUrlByBucketName } from '../../utils';
import './style.less';

function FilePreview({ file, ext }) {
  const [preview, setPreview] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!RegExpValidator.fileIsPicture('.' + ext)) return;
    const nativeFile = file.getNative?.();
    if (!(nativeFile instanceof Blob)) return;
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result);
    reader.onerror = () => setFailed(true);
    reader.readAsDataURL(nativeFile);
    return () => {
      reader.onload = null;
      reader.onerror = null;
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, [file, ext]);

  return (
    <Flex vertical align="center" gap={8}>
      {preview && !failed ? (
        <img className="versionThumbnail" src={preview} alt={file.name} onError={() => setFailed(true)} />
      ) : (
        <span className={`versionFileIcon ${getClassNameByExt('.' + ext)}`} />
      )}
      <span className="versionFileSize">{formatFileSize(file.size || 0)}</span>
    </Flex>
  );
}

function UploadVersionContent({ file, ext, store }) {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const nameId = useId();
  const descriptionId = useId();
  return (
    <Flex vertical gap={24} className="uploadVersionContent">
      <Flex align="center" justify="center" className="versionPreview">
        {state.filePath ? (
          <FilePreview file={file} ext={ext} />
        ) : (
          <Progress className="versionProgress" percent={state.percent} />
        )}
      </Flex>
      <Flex align="center" gap={16} className="versionField">
        <label htmlFor={nameId}>{_l('名称')}</label>
        <Input
          id={nameId}
          value={state.name}
          disabled={state.saving}
          placeholder={_l('名称')}
          onChange={event => store.update({ name: event.target.value })}
        />
      </Flex>
      <Flex align="flex-start" gap={16} className="versionField">
        <label htmlFor={descriptionId}>{_l('添加说明')}</label>
        <Input.TextArea
          id={descriptionId}
          value={state.description}
          disabled={state.saving}
          rows={4}
          placeholder={_l('对此版本添加说明， 可在属性-日志中查看')}
          onChange={event => store.update({ description: event.target.value })}
        />
      </Flex>
    </Flex>
  );
}

export default function openUploadNewVersion(item, file, callback, openConfirm) {
  const dot = file.name.lastIndexOf('.');
  const ext = dot > -1 ? file.name.slice(dot + 1).toLowerCase() : '';
  let snapshot = {
    name: dot > -1 ? file.name.slice(0, dot) : file.name,
    description: '',
    percent: 0,
    filePath: '',
    saving: false,
  };
  const listeners = new Set();
  let closed = false;
  let saving;
  const store = {
    getSnapshot: () => snapshot,
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    update: patch => {
      if (closed) return;
      snapshot = { ...snapshot, ...patch };
      listeners.forEach(listener => listener());
    },
  };

  const submit = () => {
    if (saving) return saving;
    const name = snapshot.name.trim();
    const versionDes = snapshot.description.trim();

    if (!snapshot.filePath) {
      alert(_l('正在上传中，无法执行此操作'), 3);
      return false;
    }

    if (!name) {
      alert(_l('请输入新版本文件名'), 3);
      return false;
    }

    if (/[/\\:*?"<>|]/.test(name) || /[/\\:*?"<>|]/.test(versionDes)) {
      alert(_l('名称和详情描述里不能包含以下字符：') + '\\ / : * ? " < > |', 3);
      return false;
    }

    store.update({ saving: true });
    saving = Promise.resolve()
      .then(() =>
        kcAjax.addMultiVersionFile({
          id: item.id,
          name,
          ext: ext ? '.' + ext : undefined,
          versionDes,
          filePath: snapshot.filePath,
          size: file.size || 0,
        }),
      )
      .then(data => {
        if (!data) throw new Error();
        alert(_l('已上传为新版本'));
        callback?.(data);
      })
      .catch(error => {
        alertIfNotUnauthorized(error, _l('上传新版本失败，请稍后重试'), 3);
        throw error;
      })
      .finally(() => {
        saving = null;
        store.update({ saving: false });
      });
    return saving;
  };

  openConfirm({
    wrapClassName: 'kcUploadVersionDialog',
    width: 540,
    title: _l('上传新版本'),
    content: <UploadVersionContent file={file} ext={ext} store={store} />,
    onOk: submit,
    afterClose: () => {
      closed = true;
      listeners.clear();
    },
  });
  return {
    setProcess: percent => store.update({ percent: Math.min(100, Math.max(0, Math.ceil(percent || 0))) }),
    uploaded: info => store.update({ filePath: getUrlByBucketName(info.bucket) + info.key, percent: 100 }),
  };
}
