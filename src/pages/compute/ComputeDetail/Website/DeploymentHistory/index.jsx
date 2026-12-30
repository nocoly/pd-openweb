import React, { useCallback, useState } from 'react';
import { LoadDiv } from 'ming-ui';
import { Alert, Button, Flex, Modal } from 'ming-ui/antd-components';
import adminApi from '../../../api/admin';
import waitForTask from '../../../core/waitForTask';
import DeploymentHistoryTable, { DEPLOYMENT_PAGE_SIZE } from '../../components/DeploymentHistoryTable';
import { formatDeploymentTime, managedDeploymentRow, releaseLabel } from '../../core/deployment';
import { useComputeDetailProjectId } from '../../core/projectContext';
import useDetailRequest from '../../core/useDetailRequest';

function deploymentResult(row, finished) {
  const status = (row.status || '').trim().toUpperCase();
  if (
    [
      'BUILDING',
      'PENDING',
      'QUEUED',
      'WAITING',
      'RUNNING',
      'DEPLOYING',
      'CREATING',
      'INITIALIZING',
      'UPDATING',
      'PROCESSING',
      'IN_PROGRESS',
    ].includes(status)
  )
    return ['processing', _l('部署中')];
  if (['FAILED', 'FAIL', 'FAILURE', 'ERROR', 'CANCELED', 'CANCELLED', 'TIMEOUT', 'TIMED_OUT'].includes(status))
    return ['error', _l('部署失败')];
  if (status === 'SUCCESS' && row.ok === true) return ['success', _l('部署成功')];
  if (!status && typeof row.version === 'number') {
    if (row.ok === true && finished) return ['success', _l('部署成功')];
    if (row.ok !== true && !finished) return ['processing', _l('部署中')];
    if (row.ok === false) return ['error', _l('部署失败')];
  }

  return [undefined, _l('状态未知')];
}

const DeployLog = ({ name, version, onCancel }) => {
  const load = useCallback(
    (org, options) => adminApi.getAppDeployment({ org, app: name, version }, options),
    [name, version],
  );
  const { data, loading, error } = useDetailRequest(load);
  return (
    <Modal open title={_l('版本 %0 的部署日志', version)} footer={null} onCancel={onCancel}>
      {loading ? (
        <LoadDiv />
      ) : error ? (
        <Alert type="error" showIcon title={error.message} />
      ) : (
        <>
          {data?.logError && <Alert type="warning" showIcon title={data.logError} />}
          <pre className="WordBreak">{data?.log || (!data?.logError && _l('此版本暂无部署日志。'))}</pre>
        </>
      )}
    </Modal>
  );
};

const DeploymentHistory = ({ app, current }) => {
  const org = useComputeDetailProjectId();
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const managed = Boolean(app.managed);
  const load = useCallback(
    (org, options) => {
      const params = { org, app: app.name };
      return managed
        ? adminApi.listStageReleases(
            { ...params, stage: 'production', deploymentHistory: true, page, pageSize: DEPLOYMENT_PAGE_SIZE },
            options,
          )
        : adminApi.listAppDeployments(params, options);
    },
    [app.name, managed, page],
  );
  const { data, loading, error } = useDetailRequest(load, { revision });
  const pagination = data?.pagination;
  const unavailable =
    managed && data && (pagination?.pageSize !== DEPLOYMENT_PAGE_SIZE || data.releases?.length > DEPLOYMENT_PAGE_SIZE);
  const entries = managed ? data?.releases?.filter(row => row.deployment) : data?.deploys;
  const rows = (entries || []).map(row => {
    if (managed) return managedDeploymentRow(row);
    const started = formatDeploymentTime(row.startedAt);
    const finished = formatDeploymentTime(row.finishedAt);
    const source = { local: _l('开始'), cloud_build: _l('云端构建') }[row.startedAtSource] || _l('时间类型未知');
    return {
      ...row,
      id: row.version,
      label: row.version,
      timeLabel: started ? _l('%0（%1）', started, source) : finished ? _l('%0（完成）', finished) : '—',
      result: deploymentResult(row, finished),
    };
  });

  const canRestore =
    app.incarnation && current?.id && selected?.currentRelease === current.id && data?.currentReleaseId === current.id;

  const restore = async () => {
    if (saving || !canRestore) return;
    setSaving(true);
    try {
      const target = { org, app: app.name };
      const options = { silent: true, headers: { 'X-HAP-Compute-Org': org } };
      await waitForTask(
        target,
        'managed.website-restore',
        adminApi.restoreWebsiteToProduction(
          { ...target, stage: 'production', release: selected.id, currentRelease: selected.currentRelease },
          { ...options, headers: { ...options.headers, 'If-Match': JSON.stringify(app.incarnation) } },
        ),
        options,
      );
      setSelected(null);
      alert(_l('网站文件已恢复'));
      setRevision(value => value + 1);
    } catch (failure) {
      alert(failure.message, 2);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Flex vertical gap={12}>
      <strong className="Font14">{_l('部署记录')}</strong>
      {data?.websiteSource && (
        <Alert
          showIcon
          type="info"
          title={_l(
            '当前网站文件已恢复到%0',
            releaseLabel(data.websiteSourceSequence, data.websiteSource) || data.websiteSource,
          )}
        />
      )}
      {error && <Alert showIcon type="error" title={error.message} />}
      <DeploymentHistoryTable
        rows={unavailable ? [] : rows}
        loading={loading}
        pagination={managed && pagination && { current: pagination.page, total: pagination.total, onChange: setPage }}
        emptyText={unavailable ? _l('当前版本暂不支持查看部署记录。') : _l('暂无部署记录')}
        renderAction={row =>
          (!managed || (row.deployment.canRestoreWebsite && app.incarnation)) && (
            <Button
              size="small"
              type="link"
              disabled={managed && data.currentReleaseId !== current?.id}
              onClick={() => setSelected({ ...row, currentRelease: current?.id })}
            >
              {managed ? _l('回退版本') : _l('查看日志')}
            </Button>
          )
        }
      />
      {selected &&
        (managed ? (
          <Modal
            open
            title={_l('回退到%0', selected.label)}
            okText={_l('回退网站文件')}
            cancelText={_l('取消')}
            confirmLoading={saving}
            okButtonProps={{ disabled: !canRestore }}
            onCancel={() => !saving && setSelected(null)}
            onOk={restore}
          >
            {_l('将恢复所选版本的网站文件并立即应用到正式网站。当前后端服务、数据库和登录配置保持原样。')}
          </Modal>
        ) : (
          <DeployLog name={app.name} version={selected.id} onCancel={() => setSelected(null)} />
        ))}
    </Flex>
  );
};

export default DeploymentHistory;
