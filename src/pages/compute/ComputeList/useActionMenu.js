import { useEffect, useRef, useState } from 'react';
import { once } from 'lodash';
import apps from '../api/apps';
import { useComputeCapabilities } from '../core/ComputeCapabilities';

const useActionMenu = (projectId, { isMember, canManage }) => {
  const { capabilities, billingEnabled } = useComputeCapabilities();
  const [openRow, setOpenRow] = useState(null);
  const [overdue, setOverdue] = useState(null);
  const loadBilling = useRef(null);

  useEffect(() => {
    if (!projectId || !isMember) return;
    const abortController = new AbortController();

    loadBilling.current = once(async () => {
      const billing = await apps
        .getBillingAccount({}, { abortController, silent: true, headers: { 'X-HAP-Compute-Org': projectId } })
        .catch(() => null);
      // 与 Web 一致，查询失败时不把组织判为欠费。
      if (!abortController.signal.aborted) setOverdue(billing?.state === 'overdue');
    });
    return () => abortController.abort();
  }, [projectId, isMember]);

  const canControl = ({ ownEnv, task, status, control, codeReview }) => {
    if (capabilities?.environmentControl !== true || !ownEnv || task || !['new', 'running'].includes(status))
      return false;
    if (control?.state !== 'disabled') return control?.state === 'enabled';
    const { hold, packageSha256, holdSha256 } = codeReview || {};
    return !hold || !packageSha256 || packageSha256.toLowerCase() !== holdSha256?.toLowerCase();
  };

  const needsBilling =
    billingEnabled && openRow?.control?.state === 'disabled' && canManage(openRow) && canControl(openRow);
  useEffect(() => {
    if (needsBilling) loadBilling.current();
  }, [needsBilling, projectId]);

  const getActionItems = row => {
    const manageable = canManage(row);
    const state = row.control?.state;
    const paused = state === 'disabled';
    return [
      { key: 'view', label: _l('查看') },
      { key: 'edit', label: _l('编辑基本信息'), disabled: !manageable },
      {
        key: 'control',
        label: paused ? _l('开启') : state === 'enabled' ? _l('暂停') : _l('暂停 / 开启'),
        title: billingEnabled && paused && overdue ? _l('组织信用点余额不足，充值清欠后可开启') : undefined,
        disabled: !manageable || !canControl(row) || (billingEnabled && paused && overdue !== false),
      },
      {
        key: 'delete',
        label: _l('删除'),
        danger: true,
        disabled:
          !manageable ||
          capabilities?.environmentDestroy !== true ||
          row.status === 'destroying' ||
          (row.task?.kind === 'api.destroy' && row.task.state !== 'needs_attention'),
      },
    ];
  };

  return { getActionItems, setOpenRow };
};

export default useActionMenu;
