import React, { useCallback, useState } from 'react';
import { generatePath, Link, matchPath, Redirect, Route, Switch } from 'react-router-dom';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { Alert, Flex, Skeleton, Tag } from 'ming-ui/antd-components';
import adminApi from '../api/admin';
import appsApi from '../api/apps';
import { addSubPathOfRoute } from 'src/utils/platform/navigation/path';
import { useWorkspaceEnv } from 'src/utils/platform/runtime/useWorkspaceEnv';
import MethodMenu from '../components/MethodMenu';
import Sidebar from '../components/Sidebar';
import { BillingGate, useComputeCapabilities } from '../core/ComputeCapabilities';
import { COMPUTE_CONSUMPTION_PATH, getComputeDetailPath, getComputeDetailSearch } from '../core/detailPath';
import useComputeAccess from '../core/useComputeAccess';
import { getComputeDetailRoutes } from '../routes';
import { ComputeDetailProjectContext, useComputeDetailProjectId } from './core/projectContext';
import useDetailRequest from './core/useDetailRequest';

const Header = styled(Flex)`
  min-height: 52px;
  flex-shrink: 0;
  padding-inline: 16px;
  border-bottom: 1px solid var(--color-border-secondary);

  @media (max-width: 800px) {
    flex-wrap: wrap;
    row-gap: 0;
    .previewNotice {
      order: 1;
      width: 100%;
      padding-bottom: 8px;
      text-align: center;
      white-space: normal;
    }
  }
`;

const refreshInterval = app =>
  ['deploying', 'reconciling', 'destroying'].includes(app.status) ||
  app.envStatus === 'creating' ||
  (app.ownEnv && !app.envId)
    ? 5000
    : 0;

const ComputeDetail = ({ match, location }) => {
  const [revision, setRevision] = useState(0);
  const { computeId } = match.params;
  const projectId = useComputeDetailProjectId();
  const { isMember, canManage, loading: checkingAccess } = useComputeAccess(projectId);
  const load = useCallback(
    (org, options) => {
      const request = isMember
        ? appsApi.getAppDetails({ app: computeId }, options)
        : adminApi.getOrgAppOverview({ org, app: computeId }, options);
      return request.catch(error => {
        if (
          !options.abortController.signal.aborted &&
          (error.code === 'not_found' || (!error.code && error.status === 404))
        ) {
          // 跳转期间停止详情轮询，保留当前画面直到 404 页面接管。
          options.abortController.abort();
          window.location.replace(md.global.Config.PlatformUrl + '404');
          return;
        }

        throw error;
      });
    },
    [computeId, isMember],
  );
  const {
    data: app,
    updateData: updateApp,
    loading,
    error,
  } = useDetailRequest(load, { revision, poll: refreshInterval, keepDataOnRefreshError: true });
  const { billingEnabled } = useComputeCapabilities();
  const manageable = app && canManage(app);
  const stages = app?.managed?.stages;
  const previewOnly = stages?.preview?.releaseId && !stages.production?.releaseId;
  const fromComputeList =
    !billingEnabled ||
    (location.state?.fromComputeList ??
      !matchPath(location.pathname, { path: addSubPathOfRoute(COMPUTE_CONSUMPTION_PATH), exact: true }));
  const routes = getComputeDetailRoutes();
  const items = routes
    .filter(({ requiresBilling }) => !requiresBilling || billingEnabled)
    .map(({ path, icon, label, exact }) => ({
      path: generatePath(path, { computeId }),
      icon,
      label,
      exact,
    }));

  return (
    <Flex vertical className="h100 bgPrimary">
      <Header component="header" align="center" gap="0 10px">
        <Flex align="center" gap={10} flex={1} className="minWidth0" style={{ minHeight: 51 }}>
          <Flex
            component={Link}
            align="center"
            justify="center"
            style={{ width: 32, height: 32, flexShrink: 0 }}
            to={addSubPathOfRoute(fromComputeList ? '/compute/apps' : '/compute/consumption')}
            className="textPrimary hoverColorPrimary"
            aria-label={fromComputeList ? _l('返回 Compute 列表') : _l('返回组织用量与消费')}
          >
            <Icon icon="backspace" className="Font18" />
          </Flex>
          <Icon icon="Compute" className="colorPrimary Font24" />
          {loading ? (
            <div role="status" aria-label={_l('正在加载 Compute')} style={{ width: 160 }}>
              <Skeleton active title={{ width: '100%' }} paragraph={false} />
            </div>
          ) : (
            <strong className="flex ellipsis Font16">{app?.displayName || app?.name || computeId}</strong>
          )}
        </Flex>
        {previewOnly && (
          <div className="previewNotice">
            <Tag color="warning" variant="outlined" closable={false} style={{ whiteSpace: 'inherit' }}>
              {_l('当前为预览版本，尚未正式发布。如需发布正式版，请返回原开发位置操作')}
            </Tag>
          </div>
        )}
        <Flex justify="end" flex={previewOnly ? 1 : undefined}>
          {manageable && (
            <MethodMenu mode="edit" projectId={projectId} computeId={app.incarnation} createSource={app.createSource} />
          )}
        </Flex>
      </Header>
      <Flex flex={1} style={{ minHeight: 0 }}>
        <Sidebar
          items={items}
          label={_l('Compute 详情')}
          storageKey="hap-compute-detail-nav"
          search={location.search}
          state={{ fromComputeList }}
        />
        {error ? (
          <Alert type="error" showIcon title={error.message} />
        ) : loading || !app ? (
          <LoadDiv />
        ) : (
          <Switch key={JSON.stringify([projectId, computeId])}>
            {routes.map(({ path, exact = true, component: Page, requiresBilling }) => (
              <Route
                key={path}
                exact={exact}
                path={path}
                render={props => {
                  const page = (
                    <Page
                      {...props}
                      computeId={computeId}
                      app={app}
                      updateApp={updateApp}
                      reloadApp={() => setRevision(value => value + 1)}
                      canManage={manageable}
                      checkingAccess={checkingAccess}
                    />
                  );
                  return requiresBilling ? (
                    <BillingGate redirectTo={{ ...location, pathname: getComputeDetailPath(computeId) }}>
                      {page}
                    </BillingGate>
                  ) : (
                    page
                  );
                }}
              />
            ))}
          </Switch>
        )}
      </Flex>
    </Flex>
  );
};

function LegacyComputeDetailRedirect({ location }) {
  const { projectId: currentProjectId } = useWorkspaceEnv();
  if (!currentProjectId) return <LoadDiv />;

  return <Redirect to={{ ...location, search: getComputeDetailSearch(currentProjectId, location.search) }} />;
}

export default function ComputeDetailRoute(props) {
  const { location } = props;
  const projectId = new URLSearchParams(location.search).get('projectId')?.trim();
  if (!projectId) return <LegacyComputeDetailRedirect location={location} />;

  return (
    <ComputeDetailProjectContext.Provider value={projectId}>
      <ComputeDetail key={projectId} {...props} />
    </ComputeDetailProjectContext.Provider>
  );
}
