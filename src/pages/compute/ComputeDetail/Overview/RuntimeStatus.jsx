import React, { useCallback } from 'react';
import moment from 'moment';
import { LoadDiv } from 'ming-ui';
import { Flex, Tooltip } from 'ming-ui/antd-components';
import adminApi from '../../api/admin';
import StatusTag from '../../components/StatusTag';
import { getComputeStatusMeta, getDisplayStatus } from '../../core/config';
import { DetailCard } from '../components/DetailPage';
import useDetailRequest from '../core/useDetailRequest';

export default function RuntimeStatus({ app }) {
  const load = useCallback((org, options) => adminApi.getAppRuntimeStatus({ org, app: app.name }, options), [app.name]);
  const { data, loading, error } = useDetailRequest(load, { poll: 30000 });
  const cloud = error?.code === 'no_env' ? 'pending' : data?.status;
  const lifecycle = getDisplayStatus(app);
  const listed =
    !error &&
    ((cloud === 'ready' && lifecycle !== 'running') || ['reviewing', 'review_rejected'].includes(lifecycle)) &&
    getComputeStatusMeta()[lifecycle];
  const status = listed ||
    {
      ready: { text: _l('正常'), color: 'success' },
      pending: { text: _l('准备中'), color: 'processing' },
      paused: { text: _l('已暂停'), color: 'warning' },
      degraded: { text: _l('资源异常'), color: 'error' },
    }[cloud] || { text: _l('状态未知') };
  const failure = error?.code === 'no_env' ? '' : error?.message || data?.error;
  return (
    <DetailCard vertical align="start" gap={8}>
      <Tooltip
        title={
          listed
            ? _l('与列表状态一致：%0。', status.text)
            : _l('根据环境、路由与后端服务的资源状态汇总，每 30 秒更新。')
        }
      >
        <span className="textSecondary">{_l('运行状态')}</span>
      </Tooltip>
      <Flex align="center" gap={8} wrap>
        {loading ? <LoadDiv /> : <StatusTag tone={status.color}>{status.text}</StatusTag>}
        <span className="Font12 textSecondary">
          {_l(
            '上次部署 %0',
            app.lastDeploy ? moment(app.lastDeploy).utcOffset(480).format('YYYY/MM/DD HH:mm:ss') : '—',
          )}
        </span>
      </Flex>
      {failure && <span className="textSecondary">{failure}</span>}
    </DetailCard>
  );
}
