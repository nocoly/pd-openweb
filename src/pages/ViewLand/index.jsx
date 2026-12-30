import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import homeAppApi from 'api/homeApp';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import appManagementApi from 'src/api/appManagement';
import worksheet from 'src/api/worksheet';
import MobileSingleView from 'mobile/components/SingleView';
import SingleView from 'worksheet/common/SingleView';
import preall from 'src/common/entries/preall';
import { useWorkflowPushRecordModal } from 'src/pages/workflow/socket/useWorkflowPushRecordModal';
import {
  useImportErrorModal,
  useWorkflowResultModal,
} from 'src/pages/worksheet/components/socket/useWorksheetNoticeModals';
import socketInit from 'src/socket';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { getTranslateInfo } from 'src/utils/services/app';

const Con = styled.div`
  height: 100%;
  background: var(--color-background-primary);
  .SingleViewHeader {
    padding-right: 10px;
    .svgWrap {
      width: 26px;
      height: 26px;
      border-radius: 4px;
    }
  }
  .queryInput .inputCon > i {
    font-size: 20px !important;
    margin-top: 2px;
  }
`;

export default function ViewLand() {
  const { open: openWorkflowPushRecordModal, holder: workflowPushRecordHolder } = useWorkflowPushRecordModal();
  const { open: openImportErrorModal, holder: importErrorHolder } = useImportErrorModal();
  const { open: openWorkflowResultModal, holder: workflowResultHolder } = useWorkflowResultModal();
  $('body').addClass('fixedScreen');
  const pathname = location.pathname.split('/').slice(-3);
  const [appId, worksheetId, viewId] = pathname;
  const [loading, setLoading] = useState(true);
  const [showHeader, setShowHeader] = useState(true);
  const [worksheetInfo, setWorksheetInfo] = useState();
  const isMobile = browserIsMobile();
  const Component = isMobile ? MobileSingleView : SingleView;

  useEffect(() => {
    return socketInit({ openWorkflowPushRecordModal, openImportErrorModal, openWorkflowResultModal });
  }, [openWorkflowPushRecordModal, openImportErrorModal, openWorkflowResultModal]);

  useEffect(() => {
    window.hideColumnHeadFilter = true;

    const loadView = async () => {
      const data = await homeAppApi.getApp({
        appId,
        getLang: true,
      });

      const { langInfo } = data;

      if (langInfo && langInfo.appLangId && langInfo.version !== window[`langVersion-${appId}`]) {
        const lang = await appManagementApi.getAppLangDetail({
          projectId: data.projectId,
          appId,
          appLangId: langInfo.appLangId,
        });
        window[`langData-${appId}`] = lang.items;
        window[`langVersion-${appId}`] = langInfo.version;
      }

      worksheet.getWorksheetInfo({ worksheetId, getViews: true }).then(worksheetInfo => {
        worksheetInfo.name = getTranslateInfo(appId, null, worksheetId).name || worksheetInfo.name;
        worksheetInfo.views.forEach(view => {
          view.name = getTranslateInfo(appId, worksheetId, view.viewId).name || view.name;
        });
        const view = _.find(worksheetInfo.views, v => v.viewId === viewId) || {};
        const isSingleRecordDetailView = _.get(view, 'viewType') === 6 && String(_.get(view, 'childType')) === '1';
        setShowHeader(isMobile ? true : !isSingleRecordDetailView);
        setWorksheetInfo({
          worksheetName: worksheetInfo.name,
          viewName: view.name || '',
          appColor: data.iconColor,
        });
        setLoading(false);
      });
    };

    loadView();

    return () => {
      window.hideColumnHeadFilter = false;
    };
  }, [appId, isMobile, viewId, worksheetId]);

  if (loading) {
    return (
      <>
        {workflowPushRecordHolder}
        {importErrorHolder}
        {workflowResultHolder}
        <LoadDiv />
      </>
    );
  }

  return (
    <>
      {workflowPushRecordHolder}
      {importErrorHolder}
      {workflowResultHolder}
      <Con style={{ '--app-primary-color': _.get(worksheetInfo, 'appColor') }}>
        <Component
          showPageTitle
          showHeader={showHeader}
          headerLeft={
            !!worksheetInfo && (
              <div className={cx('Font16 bold flexRow alignItemsCenter', { mLeft24: !isMobile })}>
                {`${worksheetInfo.worksheetName}-${worksheetInfo.viewName}`}
              </div>
            )
          }
          appId={appId}
          worksheetId={worksheetId}
          viewId={viewId}
        />
      </Con>
    </>
  );
}

const Comp = preall(ViewLand);
const root = createRoot(document.getElementById('app'));

root.render(<Comp />);
