import React, { Component } from 'react';
import cx from 'classnames';
import { pick } from 'lodash';
import agentAjax from 'src/api/agent';
import downloadAjax from 'src/api/download';
import AdminTitle from 'src/pages/Admin/common/AdminTitle';
import { navigateTo } from 'src/router/navigation/navigateTo';
import { downloadBlob } from 'src/utils/platform/browser/download';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import Details from './details';
import { DETAIL_TABS } from './details/config';
import Statistics from './statistics';

const TABS = [
  { key: 'statistics', label: _l('统计') },
  { key: 'details', label: _l('明细') },
];

const getCurrentTab = tab => (TABS.some(item => item.key === tab) ? tab : 'statistics');
const getDetailTab = tab => (DETAIL_TABS.some(item => item.key === tab) ? tab : 'paid');

export function getExportParams(requestParams, tab) {
  if (!requestParams) return null;
  if (tab === 'aiBenefit') {
    return requestParams.projectId ? pick(requestParams, ['projectId', 'scene', 'startDate', 'endDate']) : null;
  }

  if (tab !== 'paid' && ![2, 3].includes(requestParams.transactionType)) return null;

  const params = { ...requestParams };
  delete params.pageIndex;
  delete params.pageSize;

  return {
    ...params,
    ...(tab === 'paid'
      ? { exportType: 0, fileName: _l('支付记录') }
      : {
          fileName: params.transactionType === 2 ? _l('自动扣费') : _l('扣费退回'),
        }),
  };
}

// Agent 请求层处理 HTTP 错误，下载前再排除空文件和以成功状态返回的错误页。
async function exportAIBenefitRecords(params) {
  const { data, headers } = await agentAjax.getAgentBillingTransactionsExport(params, { responseType: 'blob' });
  if (!(data instanceof Blob) || !data.size || /^(application\/json|text\/html)(;|$)/.test(data.type)) return false;

  const fileName = headers['content-disposition']?.match(/(?:^|;)\s*filename="?([^";]+)"?/i)?.[1];
  downloadBlob(data, fileName || 'ai-credits.xlsx');
  return true;
}

export default class Billing extends Component {
  constructor(props) {
    super(props);
    this.state = {
      currentTab: getCurrentTab(props.match.params.tab),
      exportParams: null,
      exporting: false,
    };
    this.requestPending = false;
  }

  componentDidUpdate(prevProps) {
    const previousTab = getCurrentTab(prevProps.match.params.tab);
    const currentTab = getCurrentTab(this.props.match.params.tab);

    if (
      previousTab !== currentTab ||
      prevProps.match.params.projectId !== this.props.match.params.projectId ||
      getDetailTab(prevProps.match.params.detailTab) !== getDetailTab(this.props.match.params.detailTab)
    ) {
      this.setState({ currentTab, exportParams: null });
    }
  }

  // 路由切换前清空导出条件，由新明细实例发布当前查询条件。
  handleDetailTabChange = tab => {
    this.setState({ exportParams: null });
    navigateTo(`/admin/billing/${this.props.match.params.projectId}/details/${tab}`);
  };

  handleRequestParamsChange = (requestParams, tab) => {
    this.setState({ detailTab: tab, exportParams: getExportParams(requestParams, tab) });
  };

  handleExport = () => {
    const { exportParams, detailTab } = this.state;
    if (this.requestPending || !exportParams) return;

    this.requestPending = true;
    this.setState({ exporting: true });
    const request =
      detailTab === 'aiBenefit'
        ? exportAIBenefitRecords(exportParams)
        : detailTab === 'paid'
          ? downloadAjax.exportTransactionRecords(exportParams)
          : downloadAjax.exportCreditPointRecords(exportParams);
    return request
      .then(result => {
        if (!result) alert(_l('导出失败'), 2);
      })
      .catch(error => {
        // 429 由 Agent 请求层统一提示。
        if (detailTab !== 'aiBenefit' || error?.status === 429) return;

        const message =
          error?.status === 403
            ? _l('无账务管理权限')
            : (error?.status === 400 && error.data?.errorMessage) || _l('导出失败');
        alertIfNotUnauthorized(error, message, 2);
      })
      .finally(() => {
        this.requestPending = false;
        this.setState({ exporting: false });
      });
  };

  render() {
    const { currentTab, exporting, exportParams } = this.state;
    const { projectId } = this.props.match.params;
    const detailTab = getDetailTab(this.props.match.params.detailTab);

    return (
      <div className="orgManagementWrap">
        <AdminTitle prefix={_l('组织 - 新账务')} />
        <div className="orgManagementHeader">
          <div className="tabBox">
            {TABS.map(item => (
              <span
                key={item.key}
                className={cx('tabItem', { active: currentTab === item.key })}
                onClick={() => {
                  if (currentTab === item.key) return;

                  this.setState({ currentTab: item.key, exportParams: null });
                  navigateTo(`/admin/billing/${projectId}/${item.key === 'details' ? 'details/paid' : item.key}`);
                }}
              >
                {item.label}
              </span>
            ))}
          </div>
          <div className="billingHeaderActions flexRow Font15">
            <span
              className="colorPrimary adminHoverColor pointer"
              onClick={() => navigateTo(`/admin/billinfo/${projectId}`)}
            >
              {_l('历史账务')}
            </span>
            {currentTab === 'details' && exportParams && (
              <span
                className={cx('mLeft32', exporting ? 'textDisabled' : 'colorPrimary adminHoverColor pointer')}
                aria-disabled={exporting || undefined}
                onClick={exporting ? undefined : this.handleExport}
              >
                {_l('导出')}
              </span>
            )}
          </div>
        </div>
        <div className="orgManagementContent">
          {currentTab === 'statistics' ? (
            <Statistics projectId={projectId} />
          ) : (
            <Details
              key={projectId}
              projectId={projectId}
              activeTab={detailTab}
              onTabChange={this.handleDetailTabChange}
              onRequestParamsChange={this.handleRequestParamsChange}
            />
          )}
        </div>
      </div>
    );
  }
}
