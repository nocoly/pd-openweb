import React, { useState } from 'react';
import { Icon } from 'ming-ui';
import { Button, Flex, Segmented } from 'ming-ui/antd-components';
import ComputeTabs from '../../components/ComputeTabs';
import DetailPage from '../components/DetailPage';
import Metrics from '../components/Metrics';
import ServiceLogs from '../components/ServiceLogs';
import AccessLogs from './AccessLogs';

const LogManagement = ({ computeId }) => {
  const [type, setType] = useState('access');
  const [revision, setRevision] = useState(0);
  const access = type === 'access';
  const Panel = access ? AccessLogs : ServiceLogs;
  const refreshLabel = access ? _l('刷新网站应用日志') : _l('刷新后端服务日志');
  return (
    <Flex align="center" wrap gap={12}>
      <Segmented
        aria-label={_l('日志类型')}
        value={type}
        onChange={setType}
        options={[
          { value: 'access', label: _l('网站应用日志') },
          { value: 'service', label: _l('后端服务日志') },
        ]}
      />
      <Panel
        computeId={computeId}
        snapshot={revision}
        refreshButton={
          <Button
            icon={<Icon icon="refresh1" />}
            aria-label={refreshLabel}
            title={refreshLabel}
            onClick={() => setRevision(value => value + 1)}
          />
        }
      />
    </Flex>
  );
};

const Logs = ({ computeId, app }) => {
  return (
    <DetailPage title={_l('日志监控')} description={_l('查看网站应用日志、后端服务日志与运行指标')}>
      <ComputeTabs
        destroyOnHidden
        items={[
          { key: 'logs', label: _l('日志管理'), children: <LogManagement computeId={computeId} /> },
          { key: 'monitoring', label: _l('运维监控'), children: <Metrics app={app} /> },
        ]}
      />
    </DetailPage>
  );
};

export default Logs;
