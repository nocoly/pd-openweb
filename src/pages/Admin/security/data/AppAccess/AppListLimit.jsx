import React, { useEffect, useState } from 'react';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { useDialogSelectApp } from 'ming-ui/functions/dialogSelectApp';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import AuthAppList from 'src/pages/Admin/components/AuthAppList';

const AppListLimitContainer = styled.div`
  .noDataContent {
    height: 50px;
    line-height: 50px;
  }
  .appList {
    height: unset !important;
    max-height: 300px;
  }
`;

function AppListLimit({ projectId, appList = [], onChange = () => {}, openDialogSelectApp }) {
  const [authApps, setAuthApps] = useState(appList || []);

  useEffect(() => {
    setAuthApps(appList || []);
  }, [appList]);

  return (
    <AppListLimitContainer>
      <span
        className="colorPrimary Hand"
        onClick={() => {
          openDialogSelectApp({
            projectId,
            useProjectDateFormat: true,
            title: _l('添加应用'),
            onOk: selectedApps => {
              const newAuthApps = _.uniqBy(authApps.concat(selectedApps), 'appId');
              setAuthApps(newAuthApps);
              onChange(newAuthApps);
            },
          });
        }}
      >
        <Icon icon="add" />
        <span className="bold mLeft4">{_l('添加应用')}</span>
      </span>
      <AuthAppList
        projectId={projectId}
        className="appListLimit mTop10"
        authApps={authApps}
        onRemove={id => {
          const apps = authApps.filter(app => app.appId !== id);
          setAuthApps(apps);
          onChange(apps);
        }}
      />
    </AppListLimitContainer>
  );
}

export default withOpeners(AppListLimit, { openDialogSelectApp: useDialogSelectApp });
