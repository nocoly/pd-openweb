import React, { Component } from 'react';
import { createRoot } from 'react-dom/client';
import homeAppApi from 'api/homeApp';
import { LoadDiv } from 'ming-ui';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import appManagementApi from 'src/api/appManagement';
import MobileChart from 'mobile/CustomPage/ChartContent';
import Chart from 'statistics/Card';
import exportPivotTableSocket from 'statistics/components/socket';
import preall from 'src/common/entries/preall';
import { useImportErrorModal } from 'src/pages/worksheet/components/socket/useWorksheetNoticeModals';
import { socketInit } from 'src/socket';
import customNotice from 'src/socket/customNotice';
import { browserIsMobile, getRequest } from 'src/utils/platform/browser/device';
import './index.less';

const isMobile = browserIsMobile();

export default class EmbedChart extends Component {
  constructor(props) {
    super(props);
    this.state = {
      loading: true,
      appInfo: {},
    };
    const { pageId } = getRequest();
    const pathname = location.pathname.split(/.*\/embed\/chart\/(.*?)\//).filter(o => o);
    const [appId, chartId] = pathname;
    this.appId = appId;
    this.chartId = chartId;
    this.pageId = pageId;
    socketInit();
    exportPivotTableSocket();
    this.cleanupImportNotice = customNotice({ openImportErrorModal: this.props.openImportErrorModal });
  }
  componentDidMount() {
    const { appId } = this;
    homeAppApi
      .getApp({
        appId,
        getLang: true,
      })
      .then(async data => {
        const { langInfo } = data;
        window.appInfo = data;
        if (langInfo && langInfo.appLangId && langInfo.version !== window[`langVersion-${appId}`]) {
          const lang = await appManagementApi.getAppLangDetail({
            projectId: data.projectId,
            appId,
            appLangId: langInfo.appLangId,
          });
          window[`langData-${appId}`] = lang.items;
          window[`langVersion-${appId}`] = langInfo.version;
        }

        this.setState({
          appInfo: data,
          loading: false,
        });
        window[`timeZone_${this.appId}`] = data.timeZone;
      });
  }
  componentWillUnmount() {
    this.cleanupImportNotice?.();
  }
  render() {
    const { loading, appInfo } = this.state;

    if (loading) {
      return <LoadDiv />;
    }

    if (isMobile) {
      return <MobileChart reportId={this.chartId} projectId={appInfo.projectId} />;
    } else {
      return (
        <Chart
          appId={this.appId}
          pageId={this.pageId}
          projectId={appInfo.projectId}
          report={{
            id: this.chartId,
          }}
          sourceType={1}
          isCharge={false}
          onLoad={data => {
            document.title = data.name;
          }}
        />
      );
    }
  }
}

const Comp = preall(withOpeners(EmbedChart, { openImportErrorModal: useImportErrorModal }));
const root = createRoot(document.getElementById('app'));

root.render(<Comp />);
