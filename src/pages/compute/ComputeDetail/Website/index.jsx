import React, { lazy, Suspense, useCallback, useState } from 'react';
import { Icon, LoadDiv } from 'ming-ui';
import { Alert, Button, Descriptions, Flex } from 'ming-ui/antd-components';
import adminApi from '../../api/admin';
import ComputeTabs from '../../components/ComputeTabs';
import EmptyState from '../../components/EmptyState';
import StatusTag from '../../components/StatusTag';
import WebsiteAddress from '../../components/WebsiteAddress';
import { getComputeStatusMeta, getDisplayStatus } from '../../core/config';
import DetailPage from '../components/DetailPage';
import { formatDeploymentTime, releaseLabel } from '../core/deployment';
import getCurrentRelease from '../core/getCurrentRelease';
import { useComputeDetailProjectId } from '../core/projectContext';
import useDetailRequest from '../core/useDetailRequest';
import CommandGuide from './CommandGuide';
import DeploymentHistory from './DeploymentHistory';
import Files from './Files';
import { ordinarySite } from './website';

const ConnectAiDialog = lazy(() => import('src/pages/ConnectAi/ConnectAiDialog'));

const Basic = ({ app, site, managed }) => {
  const projectId = useComputeDetailProjectId();
  const [dialog, setDialog] = useState(null);
  const { current, url, homepageMissing } = site;
  const status = getComputeStatusMeta()[getDisplayStatus(managed ? app : { ...app, ...site })];
  const empty = !managed && !url;
  const deploying = (site.status || app.status) === 'deploying';
  const failed = (site.status || app.status) === 'failed';
  const showHistory = managed ? current?.stage === 'production' : !empty || homepageMissing || failed || deploying;
  const noRelease = _l('还没有可查看的发布版本');
  const guideButton = (
    <Button type="link" icon={<Icon icon="url" />} onClick={() => setDialog('guide')}>
      {_l('使用命令行部署')}
    </Button>
  );
  const items = [
    { key: 'id', label: _l('标识'), children: app.name },
    {
      key: 'url',
      label: _l('访问地址'),
      children: /^https?:\/\//i.test(url) ? (
        <WebsiteAddress url={url} copyLabel={_l('复制访问地址')} />
      ) : current ? (
        _l('还没有访问地址。')
      ) : (
        noRelease
      ),
    },
    managed
      ? {
          key: 'version',
          label: _l('版本%26121'),
          children: current ? releaseLabel(current.sequence, current.id) || '—' : noRelease,
        }
      : { key: 'path', label: _l('路径'), children: site.path },
    {
      key: 'status',
      label: _l('状态'),
      children: <StatusTag tone={status?.color}>{status?.text || _l('状态未知')}</StatusTag>,
    },
  ];
  if (!managed)
    items.push({
      key: 'date',
      label: _l('上次部署时间'),
      children: formatDeploymentTime(site.lastDeploy || app.lastDeploy) || '—',
    });
  const history = <DeploymentHistory app={app} current={current} />;
  return (
    <Flex vertical gap={16}>
      {empty ? (
        <Flex vertical align="center" justify="center" gap={12} style={{ minHeight: 420 }}>
          <Icon icon="web_24dp_E3E3E3" className="textTertiary" style={{ fontSize: 56 }} />
          <strong className="Font16">
            {homepageMissing
              ? _l('网站首页未挂上')
              : failed
                ? _l('网站应用尚未部署成功')
                : deploying
                  ? _l('部署进行中')
                  : _l('尚未部署网站应用')}
          </strong>
          <span className="textSecondary">
            {homepageMissing
              ? _l('首页路径不存在。重新部署或回退一次网站后，访问地址会恢复。')
              : showHistory
                ? _l('查看下方部署记录，了解部署进展与结果')
                : _l('先通过「连接 AI 开发」完成安装，再在 AI 对话中提出网站开发或部署需求。')}
          </span>
          {!homepageMissing && projectId && window.md?.global?.SysSettings?.enableAIConnector !== false && (
            <Button type="primary" onClick={() => setDialog('connect')}>
              {_l('连接 AI 开发')}
            </Button>
          )}
          {guideButton}
        </Flex>
      ) : (
        <Flex vertical gap={32}>
          <Flex vertical gap={16}>
            <strong className="Font14">{_l('基本信息')}</strong>
            <Descriptions
              column={1}
              size="large"
              colon={false}
              styles={{ label: { width: 120, marginInlineEnd: 16 }, content: { minWidth: 0 } }}
              items={items}
            />
          </Flex>
          {showHistory && history}
          {!managed && guideButton}
        </Flex>
      )}
      {empty && showHistory && history}
      {dialog === 'guide' && <CommandGuide onCancel={() => setDialog(null)} />}
      {dialog === 'connect' && (
        <Suspense fallback={null}>
          <ConnectAiDialog projectId={projectId} onCancel={() => setDialog(null)} />
        </Suspense>
      )}
    </Flex>
  );
};

const Website = ({ app, canManage, checkingAccess }) => {
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(value => value + 1);
  const managed = Boolean(app.managed);
  const load = useCallback(
    async (org, options) => {
      const params = { org, app: app.name };
      return managed
        ? getCurrentRelease(params, options)
        : ordinarySite(await adminApi.getOrgAppOverview(params, options));
    },
    [app.name, managed],
  );
  const site = useDetailRequest(canManage ? load : null, { revision: `${app.status}:${revision}` });
  const status = site.data?.status || app.status;
  const message = site.data?.message || app.message;
  return (
    <DetailPage title={_l('网站应用')} description={_l('查看网站应用的基础信息与部署记录')}>
      {canManage ? (
        <>
          {status === 'failed' && message && (
            <Alert type="error" showIcon title={_l('最近一次部署失败：%0', message)} />
          )}
          {status === 'deploying' && <Alert type="info" showIcon title={_l('操作进行中，完成后将自动更新。')} />}
          {site.error && (
            <Alert
              type="error"
              showIcon
              title={site.error.message}
              action={
                <Button size="small" onClick={refresh}>
                  {_l('刷新')}
                </Button>
              }
            />
          )}
          <ComputeTabs
            key={app.incarnation}
            destroyOnHidden
            items={[
              {
                key: 'basic',
                label: _l('基础'),
                children: site.loading ? (
                  <LoadDiv />
                ) : (
                  site.data && <Basic app={app} site={site.data} managed={managed} />
                ),
              },
              {
                key: 'files',
                label: _l('文件'),
                children: (
                  <Files
                    app={app}
                    current={site.data?.current}
                    pending={managed && site.loading}
                    refreshVersion={refresh}
                  />
                ),
              },
            ]}
          />
        </>
      ) : checkingAccess ? (
        <LoadDiv />
      ) : (
        <EmptyState description={_l('无权查看网站应用')} />
      )}
    </DetailPage>
  );
};

export default Website;
