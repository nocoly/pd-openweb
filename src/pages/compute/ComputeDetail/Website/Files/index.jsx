import React, { useCallback, useState } from 'react';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Alert, Breadcrumb, Button, Flex, Input, Modal, Tooltip, Upload } from 'ming-ui/antd-components';
import adminApi from '../../../api/admin';
import { downloadBlob } from 'src/utils/platform/browser/download';
import ListTable from '../../../components/ListTable';
import { getDisplayStatus } from '../../../core/config';
import waitForTask from '../../../core/waitForTask';
import { formatDeploymentTime } from '../../core/deployment';
import { useComputeDetailProjectId } from '../../core/projectContext';
import useDetailRequest from '../../core/useDetailRequest';

const DirectoryLink = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font: inherit;
  cursor: pointer;
  &:hover {
    text-decoration: underline;
  }
  &:focus-visible {
    outline: 1px solid currentColor;
    outline-offset: 2px;
  }
`;

function directoryRows(data, path) {
  if (!path)
    return (data?.directories || [])
      .map(name => ({ name, path: name, directory: true }))
      .sort((a, b) => a.name.localeCompare(b.name));
  const entries = new Map();

  for (const file of data?.files || []) {
    if (!file.startsWith(path + '/')) continue;
    const rest = file.slice(path.length + 1);
    const [name] = rest.split('/');
    if (name) entries.set(name, { name, path: path + '/' + name, directory: rest !== name });
  }

  return [...entries.values()].sort(
    (a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name),
  );
}

function fileContent(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(new Error(_l('读取上传文件失败')));
    reader.readAsDataURL(file);
  });
}

const Files = ({ app, current, pending, refreshVersion }) => {
  const org = useComputeDetailProjectId();
  const [path, setPath] = useState('');
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [remove, setRemove] = useState(null);
  const parts = path ? path.split('/') : [];
  const business = parts[0] === app.name;
  const prefix = business && parts.length > 1 ? parts.slice(1).join('/') + '/' : '';
  const managed = Boolean(app.managed);
  const stage = business ? current?.stage : undefined;
  const release = business ? current?.id : undefined;
  const version = current && current.stage + '/' + current.id;
  const [previousVersion, setPreviousVersion] = useState(version);

  if (previousVersion !== version) {
    setPreviousVersion(version);
    if (business) {
      setPath(app.name);
      setSearch('');
    }
  }

  const getFiles = managed ? adminApi.getReleaseWebsiteFiles : adminApi.getWebsiteFiles;
  const blocked = app.envStatus === 'disabled';
  const load = useCallback(
    (org, options) => {
      const params = { org, app: app.name };
      if (!business)
        return path
          ? adminApi.getWebsiteFileTree({ ...params, path }, options)
          : adminApi.listWebsiteRoots(params, options);
      return getFiles({ ...params, stage, release, path: prefix }, options);
    },
    [app.name, business, path, getFiles, stage, release, prefix],
  );
  const { data, loading, error } = useDetailRequest(blocked || (business && managed && !release) ? null : load, {
    revision,
  });
  const entries = business ? data?.files || [] : directoryRows(data, path);
  const reload = () => setRevision(value => value + 1);

  const navigate = next => {
    setPath(next.replace(/\/$/, ''));
    setSearch('');
    setRemove(null);
  };

  const canUpload = business && managed && release && app.incarnation && !blocked && !loading && !error && !busy;
  const options = { silent: true, headers: { 'X-HAP-Compute-Org': org } };

  const upload = async file => {
    if (!canUpload) return Upload.LIST_IGNORE;
    const limit = data?.limits?.fileBytes || 20 * 1024 * 1024;

    if (file.size > limit) {
      alert(_l('单个文件不能超过 %0 MB', Number((limit / 1024 / 1024).toFixed(2))), 2);
      return Upload.LIST_IGNORE;
    }

    if (entries.some(row => row.directory && row.name === file.name)) {
      alert(_l('存在同名文件夹'), 2);
      return Upload.LIST_IGNORE;
    }

    setBusy(true);
    try {
      const content = await fileContent(file);
      const target = { org, app: app.name };
      await waitForTask(
        target,
        'managed.website-upload',
        adminApi.uploadReleaseWebsiteFile(
          { ...target, stage, release, path: prefix + file.name, body: { content } },
          { ...options, headers: { ...options.headers, 'If-Match': JSON.stringify(app.incarnation) } },
        ),
        options,
      );
      reload();
      alert(_l('文件已上传并生效'));
    } catch (failure) {
      alert(failure.message, 2);
    } finally {
      setBusy(false);
    }

    return Upload.LIST_IGNORE;
  };

  const download = async row => {
    try {
      const blob = await getFiles({ org, app: app.name, stage, release, path: row.path, download: true }, options);
      downloadBlob(blob, row.name);
    } catch (failure) {
      alert(failure.message, 2);
    }
  };

  const deleteAsset = async () => {
    if (busy || !remove || blocked || managed) return;
    setBusy(true);
    try {
      const result = await adminApi.deleteWebsiteAsset(
        { org, app: app.name, path: remove.path.slice('__assets/'.length) },
        { ...options, timeout: 110000 },
      );
      if (result?.ok !== true) throw new Error(_l('尚未确认文件删除结果'));
      setRemove(null);
      reload();
      alert(_l('文件已删除'));
    } catch (failure) {
      alert(failure.message, 2);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      title: _l('文件名'),
      dataIndex: 'name',
      render: (name, row) =>
        row.directory ? (
          <Button
            type="link"
            size="small"
            onClick={() => navigate(business ? app.name + '/' + row.path : row.path)}
            icon={<Icon icon="dns1" />}
          >
            {name}/
          </Button>
        ) : (
          name
        ),
    },
    {
      title: _l('路径'),
      dataIndex: 'path',
      render: value => '/' + value,
    },
  ];

  if (business) {
    columns.push(
      {
        title: _l('大小'),
        width: 110,
        render: (_, row) => (row.directory ? '—' : (row.bytes / 1024).toFixed(1) + ' KB'),
      },
      { title: _l('更新时间'), width: 180, render: (_, row) => formatDeploymentTime(row.updatedAt) || '—' },
      {
        title: _l('操作'),
        width: 90,
        render: (_, row) => (
          <Tooltip title={row.directory ? _l('文件夹不支持下载') : _l('下载')}>
            <span>
              <Button
                type="text"
                size="small"
                aria-label={_l('下载 %0', row.name)}
                disabled={row.directory}
                icon={<Icon icon="download" />}
                onClick={() => download(row)}
              />
            </span>
          </Tooltip>
        ),
      },
    );
  } else if (parts[0] === '__assets' && !managed) {
    columns.push({
      title: _l('操作'),
      width: 90,
      render: (_, row) =>
        !row.directory &&
        row.path !== '__assets/compute-access.json' &&
        !row.path.split('/').includes('__auth') && (
          <Button
            type="text"
            danger
            aria-label={_l('删除 %0', row.name)}
            icon={<Icon icon="trash" />}
            onClick={() => setRemove(row)}
          />
        ),
    });
  }

  const emptyText = blocked
    ? getDisplayStatus(app) === 'review_rejected'
      ? _l('此 Compute 未通过审核，文件目录无法打开。')
      : _l('此 Compute 已暂停，文件目录无法打开。')
    : business && managed && !release
      ? current === null
        ? _l('此阶段没有可查看的版本')
        : '—'
      : _l('当前目录暂无文件');
  return (
    <Flex vertical gap={12}>
      <Flex align="center" justify="space-between" wrap gap={12}>
        <strong className="Font15">{_l('文件目录')}</strong>
        <Flex gap={8}>
          {business && (
            <Upload showUploadList={false} disabled={!canUpload} beforeUpload={upload}>
              <Button disabled={!canUpload}>{_l('上传文件')}</Button>
            </Upload>
          )}
          <Button
            icon={<Icon icon="refresh1" />}
            aria-label={_l('刷新文件目录')}
            title={_l('刷新文件目录')}
            onClick={business && managed && !release ? refreshVersion : reload}
          />
        </Flex>
      </Flex>
      {business && !managed && (
        <Alert
          type="info"
          showIcon
          title={_l('原地上传和删除已停用。可以查看和下载现有文件，不能从这里更换网站文件。')}
        />
      )}
      {error && <Alert type="error" showIcon title={error.message} />}
      <Input
        allowClear
        aria-label={_l('搜索文件')}
        placeholder={_l('搜索文件')}
        prefix={<Icon icon="search" className="textTertiary" />}
        value={search}
        onChange={event => setSearch(event.target.value)}
        style={{ width: 240, maxWidth: '100%' }}
      />
      {path && (
        <Breadcrumb
          aria-label={_l('文件目录路径')}
          styles={{ root: { boxShadow: 'none' }, separator: { marginInline: 8 } }}
          items={['', ...parts].map((part, index) => ({
            title:
              index === parts.length ? (
                <span aria-current="page" className="textPrimary" style={{ fontWeight: 500 }}>
                  {part}
                </span>
              ) : (
                <DirectoryLink type="button" onClick={() => navigate(parts.slice(0, index).join('/'))}>
                  {index === 0 && <Icon icon="home" className="Font14" aria-hidden="true" />}
                  {part || _l('根目录')}
                </DirectoryLink>
              ),
          }))}
        />
      )}
      <ListTable
        key={path + ':' + search}
        rowKey="path"
        loading={loading || busy || (business && pending)}
        scroll={{ x: 720 }}
        columns={columns}
        dataSource={entries.filter(row => row.name.toLowerCase().includes(search.trim().toLowerCase()))}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        emptyText={emptyText}
      />
      {remove && (
        <Modal
          open
          title={_l('删除文件')}
          okText={_l('删除')}
          cancelText={_l('取消')}
          okButtonProps={{ danger: true }}
          confirmLoading={busy}
          onCancel={() => !busy && setRemove(null)}
          onOk={deleteAsset}
        >
          {_l('确认删除 %0？删除后无法恢复。', remove.path)}
        </Modal>
      )}
    </Flex>
  );
};

export default Files;
