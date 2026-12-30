import React, { useCallback } from 'react';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { Alert, Col, Flex, Row } from 'ming-ui/antd-components';
import adminApi from '../../api/admin';
import WebsiteAddress from '../../components/WebsiteAddress';
import { useComputeCapabilities } from '../../core/ComputeCapabilities';
import DetailPage, { DetailCard } from '../components/DetailPage';
import Metrics from '../components/Metrics';
import useDetailRequest from '../core/useDetailRequest';
import LifetimeCredits from './LifetimeCredits';
import RuntimeStatus from './RuntimeStatus';

const Content = styled(Flex)`
  .resourceCard {
    position: relative;
    &:hover,
    &:focus-within {
      background: var(--color-primary-transparent-light);
      border-color: var(--color-primary);
    }
    .resourceLink {
      color: var(--color-text-primary);
      &::after {
        content: '';
        position: absolute;
        inset: 0;
      }
    }
    .addressRow a,
    .addressRow button {
      position: relative;
    }
  }
  .resourceIcon {
    display: inline-grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 6px;
    color: var(--color-primary);
    background: var(--color-primary-transparent-light);
  }
`;

const ResourceCard = ({ title, icon, to, children, wide = false }) => (
  <Col xs={24} sm={wide ? 24 : 12} lg={wide ? 12 : 6}>
    <DetailCard vertical gap={10} className="resourceCard">
      <Flex align="center" gap={8}>
        <span className="resourceIcon">
          <Icon icon={icon} className="Font16" />
        </span>
        <Link className="Bold resourceLink" to={to}>
          {title}
        </Link>
      </Flex>
      {children}
    </DetailCard>
  </Col>
);

const SiteAddresses = ({ stages, url }) => {
  const rows = stages
    ? [
        { label: _l('正式'), url: stages.production, empty: _l('未发布正式地址'), copyLabel: _l('复制正式地址') },
        { label: _l('预览'), url: stages.preview, empty: _l('未发布预览地址'), copyLabel: _l('复制预览地址') },
      ]
    : [{ url, empty: _l('尚未部署'), copyLabel: _l('复制访问地址') }];

  return (
    <Flex vertical gap={8}>
      {rows.map(row => (
        <Flex align="center" gap={8} className="addressRow" key={row.copyLabel}>
          {row.label && <span className="textSecondary nowrap">{row.label}</span>}
          {/^https?:\/\//i.test(row.url) ? (
            <WebsiteAddress url={row.url} copyLabel={row.copyLabel} />
          ) : (
            <span className={row.label ? 'textTertiary' : 'textSecondary'}>{row.empty}</span>
          )}
        </Flex>
      ))}
    </Flex>
  );
};

function useStage(app, stage) {
  const load = useCallback(
    (org, options) => adminApi.listStageReleases({ org, app: app.name, stage, currentOnly: true }, options),
    [app.name, stage],
  );
  return useDetailRequest(app.managed ? load : null, { revision: app.managed?.stages?.[stage]?.revision });
}

function authSummary(data) {
  const providers = data?.providers;
  const count = Array.isArray(providers) ? _l('%0 个登录源', providers.length) : '';
  let mode = data?.accessMode;

  if (!['required', 'public'].includes(mode) && Array.isArray(providers)) {
    if (providers.some(item => item.enabled === true)) mode = 'required';
    else if (providers.every(item => item.enabled === false)) mode = 'public';
  }

  if (!['required', 'public'].includes(mode)) return count || '—';
  return (
    <Flex vertical gap={4}>
      <strong className="Font20">{mode === 'required' ? _l('登录访问') : _l('公开访问')}</strong>
      {count && <span className="Font12 textSecondary">{count}</span>}
    </Flex>
  );
}

const Summary = ({ app, to }) => {
  const { billingEnabled } = useComputeCapabilities();
  const production = useStage(app, 'production');
  const preview = useStage(app, 'preview');
  const managed = Boolean(app.managed);
  const readyEnvId = !app.envStatus || app.envStatus === 'ready' ? app.envId || undefined : undefined;
  const productionRelease = production.data?.releases?.find(item => item.current)?.id;
  const stage = production.data && !productionRelease ? 'preview' : 'production';
  const serviceStage = stage === 'preview' ? preview : production;
  const release = productionRelease || preview.data?.releases?.find(item => item.current)?.id;
  const loadServices = useCallback(
    async (org, options) => {
      const params = { org, app: app.name };
      if (managed && !release) return 0;
      const resources = managed
        ? await adminApi.listReleaseFunctions({ ...params, stage, release }, options)
        : await adminApi.listAppCloudResources(params, options);
      if (resources.functionsError) throw new Error(resources.functionsError);
      return (resources.functions || []).filter(item => item.purpose !== 'authentication').length;
    },
    [app.name, managed, stage, release],
  );
  const services = useDetailRequest(!managed || serviceStage.data?.managed ? loadServices : null, {
    revision: readyEnvId,
  });
  const loadAuth = useCallback(
    (org, options) => adminApi.listAuthProviders({ org, app: app.name }, options),
    [app.name],
  );
  const auth = useDetailRequest(loadAuth, { revision: readyEnvId });
  const failure = _l('获取失败，请查看详情');
  const pending = _l('环境尚未就绪');
  const addresses = managed && { production: production.data?.url, preview: preview.data?.url };
  return (
    <>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={billingEnabled ? 12 : 24}>
          <RuntimeStatus app={app} />
        </Col>
        {billingEnabled && (
          <Col xs={24} sm={12}>
            <LifetimeCredits app={app} />
          </Col>
        )}
      </Row>
      <Row gutter={[16, 16]}>
        <ResourceCard wide title={_l('网站应用')} icon="web_24dp_E3E3E3" to={to('website')}>
          {production.loading || preview.loading ? (
            <LoadDiv />
          ) : production.error || preview.error ? (
            failure
          ) : (
            <SiteAddresses stages={addresses} url={app.url} />
          )}
        </ResourceCard>
        <ResourceCard title={_l('后端服务')} icon="dns1" to={to('backend')}>
          {serviceStage.loading || services.loading ? (
            <LoadDiv />
          ) : services.error?.code === 'no_env' ? (
            pending
          ) : services.data == null ? (
            failure
          ) : (
            <strong className="Font20">{_l('%0 个服务', services.data)}</strong>
          )}
        </ResourceCard>
        <ResourceCard title={_l('身份认证')} icon="people_5" to={to('auth')}>
          {auth.loading ? (
            <LoadDiv />
          ) : auth.error?.code === 'no_env' ? (
            pending
          ) : auth.error ? (
            failure
          ) : (
            authSummary(auth.data)
          )}
        </ResourceCard>
      </Row>
      <Metrics app={app} />
    </>
  );
};

const Overview = ({ app, canManage, checkingAccess, match, location }) => {
  const to = page => ({
    pathname: `${match.url.replace(/\/$/, '')}/${page}`,
    search: location.search,
    state: location.state,
  });
  const preparing =
    (!app.envId ||
      app.envStatus === 'creating' ||
      (app.task?.kind === 'prewarm' && ['queued', 'running'].includes(app.task.state))) &&
    !['needs_attention', 'reconciling', 'failed'].includes(app.status);
  const loginSetup = app.loginSetup;
  const loginIssue = loginSetup && (loginSetup.legacyUncertain || !['ready', 'not_checked'].includes(loginSetup.state));
  return (
    <DetailPage title={_l('概览')}>
      <Content vertical gap={16}>
        {preparing && <Alert showIcon type="info" title={_l('运行环境尚未就绪，请查看 Compute 的操作状态。')} />}
        {app.status === 'deploying' && (
          <Alert showIcon type="info" title={app.message || _l('部署进行中，完成后本页自动更新。')} />
        )}
        {app.status === 'failed' && app.message && <Alert showIcon type="error" title={app.message} />}
        {['needs_attention', 'reconciling'].includes(app.status) && (
          <Alert
            showIcon
            type="warning"
            title={app.task?.message || _l('操作结果尚未确认')}
            description={app.task?.action}
          />
        )}
        {loginIssue && (
          <Alert
            type="warning"
            showIcon
            title={
              loginSetup.state === 'login_page_not_ready'
                ? _l('登录页面文件缺失，请联系平台管理员处理。')
                : loginSetup.state === 'login_files_unavailable'
                  ? _l('暂时无法读取登录文件，请稍后重新检查。')
                  : _l('登录配置结果尚未确认，请重新检查配置。')
            }
          />
        )}
        {canManage ? (
          <Summary app={app} to={to} />
        ) : checkingAccess ? (
          <LoadDiv />
        ) : (
          <DetailCard vertical gap={8}>
            <span className="textSecondary">{_l('网站应用')}</span>
            <SiteAddresses url={app.url} />
          </DetailCard>
        )}
      </Content>
    </DetailPage>
  );
};

export default Overview;
