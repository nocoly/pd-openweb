import React, { useEffect } from 'react';
import { matchPath, Redirect, Route, Switch } from 'react-router-dom';
import DocumentTitle from 'react-document-title';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import { Flex } from 'ming-ui/antd-components';
import { emitter } from 'src/utils/platform/browser/dom';
import { addSubPathOfRoute } from 'src/utils/platform/navigation/path';
import { useWorkspaceEnv } from 'src/utils/platform/runtime/useWorkspaceEnv';
import { getWorkspaceEnv } from 'src/utils/platform/runtime/workspaceEnv';
import { getCurrentProject } from 'src/utils/services/project';
import Sidebar from './components/Sidebar';
import ComputeDetail from './ComputeDetail';
import ComputeList from './ComputeList';
import { BillingGate, ComputeCapabilitiesProvider, useComputeCapabilities } from './core/ComputeCapabilities';
import { COMPUTE_DETAIL_PATH, getComputeDetailSearch } from './core/detailPath';
import useComputeAccess from './core/useComputeAccess';
import OrgConsumption from './OrgConsumption';

const NAV_STORAGE_KEY = 'hap-compute-console-nav';

const Workspace = styled(Flex)`
  height: 100%;
  background: var(--color-background-primary);
`;

const ComputeWorkspace = ({ history, location }) => {
  const listPath = addSubPathOfRoute('/compute/apps');
  const { projectId: currentProjectId } = useWorkspaceEnv();
  const queryProjectId = new URLSearchParams(location.search).get('projectId');
  const requestedProject =
    queryProjectId &&
    matchPath(location.pathname, { path: listPath, exact: true }) &&
    getCurrentProject(queryProjectId.trim());
  const projectId = requestedProject?.projectId || currentProjectId;

  useEffect(() => {
    if (!requestedProject?.projectId || requestedProject.projectId === getWorkspaceEnv().projectId) return;
    safeLocalStorageSetItem('currentProjectId', requestedProject.projectId);
    emitter.emit('CHANGE_CURRENT_PROJECT', requestedProject);
  }, [requestedProject]);

  useEffect(() => {
    if (queryProjectId === null) return;
    const updateProjectLink = project => {
      if (!project?.projectId || project.projectId === queryProjectId) return;
      history.replace({ ...location, search: getComputeDetailSearch(project.projectId, location.search) });
    };

    emitter.on('CHANGE_CURRENT_PROJECT', updateProjectLink);
    return () => emitter.off('CHANGE_CURRENT_PROJECT', updateProjectLink);
  }, [history, location, queryProjectId]);

  const { billingEnabled } = useComputeCapabilities();
  const access = useComputeAccess(projectId);
  const waitingForProject = !projectId && md.global.Account?.projects?.length > 0;
  const consumption = addSubPathOfRoute('/compute/consumption');
  const items = [{ path: listPath, icon: 'Compute', label: _l('Compute') }];
  if (access.canManageOrg && billingEnabled)
    items.push({ path: consumption, icon: 'stats_bar_chart', label: _l('用量与消费') });
  return (
    <Workspace>
      <Sidebar items={items} label={_l('Compute')} storageKey={NAV_STORAGE_KEY} search={location.search} />
      <Switch>
        <Route
          exact
          path={listPath}
          render={({ history }) => (
            <ComputeList
              key={`${projectId}:${md.global.Account?.accountId}:${access.isMember}`}
              projectId={projectId}
              history={history}
              access={access}
            />
          )}
        />
        <Route exact path={consumption}>
          {waitingForProject || access.loading ? (
            <LoadDiv />
          ) : access.canManageOrg ? (
            <BillingGate redirectTo={{ pathname: listPath, search: location.search }}>
              <OrgConsumption />
            </BillingGate>
          ) : (
            <Redirect to={{ pathname: listPath, search: location.search }} />
          )}
        </Route>
      </Switch>
    </Workspace>
  );
};

const Compute = () => (
  <ComputeCapabilitiesProvider>
    <DocumentTitle title={_l('Compute')}>
      <Switch>
        <Route path={addSubPathOfRoute(COMPUTE_DETAIL_PATH)} component={ComputeDetail} />
        <Route component={ComputeWorkspace} />
      </Switch>
    </DocumentTitle>
  </ComputeCapabilitiesProvider>
);

export default Compute;
