import React, { useCallback, useState } from 'react';
import { Button, Flex, Modal } from 'ming-ui/antd-components';
import adminApi from '../../../../api/admin';
import waitForTask from '../../../../core/waitForTask';
import DeploymentHistoryTable from '../../../components/DeploymentHistoryTable';
import InlineNotice from '../../../components/InlineNotice';
import { managedDeploymentRow, releaseLabel } from '../../../core/deployment';
import { useComputeDetailProjectId } from '../../../core/projectContext';
import useDetailRequest from '../../../core/useDetailRequest';

export default function Versions({ app, name, releaseId, onRestored }) {
  const org = useComputeDetailProjectId();
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const load = useCallback(
    (org, options) =>
      adminApi.listStageReleases({ org, app: app.name, stage: 'production', deploymentHistory: 'functions' }, options),
    [app.name],
  );
  const { data, loading, error } = useDetailRequest(load);
  const releases = data?.releases || [];
  const current = releases.find(row => row.current);
  const sources = releases.find(row => row.deployment?.functionCodeSources)?.deployment.functionCodeSources;
  const running = sources?.[name];
  const included = releases.filter(row => row.deployment?.functionNames?.includes(name));
  const restored = running && included.length && included[0].id !== running;
  const previous = restored && releases.find(row => row.id === running);
  const missingHistory = current && !current.deployment;
  const missingType = current?.deployment && !releases.some(row => row.deployment?.operationType);
  const rows = included.map(row => ({
    ...managedDeploymentRow(row),
    current: sources ? row.id === running : row.current,
  }));
  if (missingHistory && current.id === releaseId) rows.push(managedDeploymentRow(current));
  const canRestore =
    !missingHistory && !missingType && app.incarnation && (data?.currentReleaseId || current?.id) === releaseId;

  const restore = async () => {
    if (!selected || saving || !canRestore) return;
    setSaving(true);
    try {
      const target = { org, app: app.name };
      const options = { silent: true, headers: { 'X-HAP-Compute-Org': org } };
      await waitForTask(
        target,
        'managed.function-restore',
        adminApi.restoreFunctionToProduction(
          { ...target, fn: name, stage: 'production', release: selected.id, currentRelease: releaseId },
          { ...options, headers: { ...options.headers, 'If-Match': JSON.stringify(app.incarnation) } },
        ),
        options,
      );
      setSelected(null);
      alert(_l('函数代码已恢复'));
      onRestored();
    } catch (failure) {
      alert(failure.message, 2);
    } finally {
      setSaving(false);
    }
  };

  const unavailable = missingHistory ? _l('历史版本记录暂不可用') : missingType ? _l('缺少版本信息，暂不可回退') : '';
  return (
    <Flex vertical gap={16}>
      {error && <InlineNotice type="error">{error.message}</InlineNotice>}
      {Boolean(restored) && (
        <InlineNotice>
          {_l('当前函数代码已恢复到%0', releaseLabel(previous?.sequence, running) || _l('较早的发布'))}
        </InlineNotice>
      )}
      <DeploymentHistoryTable
        rows={rows}
        loading={loading}
        emptyText={unavailable || _l('暂无代码版本记录')}
        renderAction={row =>
          unavailable ||
          (canRestore &&
            row.deployment?.operationType === 'release' &&
            row.deployment.status === 'succeeded' &&
            !row.current && (
              <Button type="link" size="small" onClick={() => setSelected(row)}>
                {_l('回退代码')}
              </Button>
            ))
        }
      />
      {selected && (
        <Modal
          open
          title={_l('回退函数代码到%0', selected.label === '—' ? _l('所选版本') : selected.label)}
          okText={_l('回退代码')}
          cancelText={_l('取消')}
          confirmLoading={saving}
          okButtonProps={{ disabled: !canRestore }}
          onCancel={() => !saving && setSelected(null)}
          onOk={restore}
        >
          {_l('只恢复当前函数的代码。网站、其他函数和当前运行配置保持原样。')}
        </Modal>
      )}
    </Flex>
  );
}
