import React, { useEffect, useReducer, useState } from 'react';
import { LoadDiv } from 'ming-ui';
import adminApi from '../api/admin';
import { useWorkspaceEnv } from 'src/utils/platform/runtime/useWorkspaceEnv';
import Consumption, { UsageReport } from '../components/Consumption';
import EmptyState from '../components/EmptyState';
import UsageTable from './UsageTable';
import useAppDirectory from './useAppDirectory';

const OrgReport = ({ projectId, range, granularity, children }) => {
  const [report, setReport] = useState();
  useEffect(() => {
    const abortController = new AbortController();
    adminApi
      .getOrgUsageSummary(
        { org: projectId, ...range, granularity },
        { abortController, silent: true, headers: { 'X-HAP-Compute-Org': projectId } },
      )
      .then(data => {
        if (abortController.signal.aborted) return;
        if (!Array.isArray(data?.computes) || !Array.isArray(data.buckets) || !Array.isArray(data.resources)) {
          throw new Error(_l('用量与消费数据异常'));
        }

        setReport(data);
      })
      .catch(error => {
        if (abortController.signal.aborted) return;
        if (error.status === 403 && error.message.includes('还没有 Compute')) {
          setReport({ empty: _l('该组织还没有 Compute') });
        } else {
          alert(error.message, 2);
          setReport(null);
        }
      });
    return () => abortController.abort();
  }, [projectId, range, granularity]);

  if (report === undefined) return <LoadDiv />;
  if (!report) return null;
  if (report.empty) return <EmptyState description={report.empty} />;
  if (
    !report.computes.length &&
    report.status === 'no_usage' &&
    (report.totalCreditUnits == null || report.totalCreditUnits === '0')
  ) {
    return <EmptyState description={_l('所选期间暂无用量数据')} />;
  }

  return (
    <UsageReport data={report} range={range} granularity={granularity}>
      {children(report)}
    </UsageReport>
  );
};

const OrgUsage = ({ projectId }) => {
  const [filters, onFilter] = useReducer((state, changes) => ({ ...state, ...changes }), { keyword: '' });
  const directory = useAppDirectory(projectId);
  return (
    <Consumption description={_l('查看组织内各 Compute 的资源用量与信用点消耗')}>
      {(range, granularity) => (
        <OrgReport
          key={`${range.from}/${range.to}/${granularity}`}
          projectId={projectId}
          range={range}
          granularity={granularity}
        >
          {report => (
            <UsageTable
              projectId={projectId}
              report={report}
              directory={directory}
              filters={filters}
              onFilter={onFilter}
            />
          )}
        </OrgReport>
      )}
    </Consumption>
  );
};

const OrgConsumption = () => {
  const { projectId } = useWorkspaceEnv();
  return projectId ? <OrgUsage key={projectId} projectId={projectId} /> : null;
};

export default OrgConsumption;
