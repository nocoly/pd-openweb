import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LoadDiv } from 'ming-ui';
import adminApi from '../../api/admin';
import Consumption, { UsageReport } from '../../components/Consumption';
import { useComputeDetailProjectId } from '../core/projectContext';
import { accessResource, readAccessDays } from './accessCounts';

const loadConsumption = async (params, options) => {
  const data = await adminApi.getAppUsageDetails(params, options);
  if (!Array.isArray(data?.buckets) || !Array.isArray(data.resources)) throw new Error(_l('用量与消费数据异常'));
  return data;
};

const loadAccessDays = async (params, options) =>
  readAccessDays(await adminApi.getAppDailyAccessCounts(params, options), params);

const useUsageRequest = (load, params, lastErrorRef) => {
  const [result, setResult] = useState();
  useEffect(() => {
    lastErrorRef.current = null;
    const abortController = new AbortController();
    load(params, { abortController, silent: true, headers: { 'X-HAP-Compute-Org': params.org } })
      .then(data => {
        if (!abortController.signal.aborted) setResult({ params, data });
      })
      .catch(error => {
        if (abortController.signal.aborted) return;
        if (lastErrorRef.current !== error.message) {
          lastErrorRef.current = error.message;
          alert(error.message, 2);
        }

        setResult({ params, data: null });
      });
    return () => abortController.abort();
  }, [load, params, lastErrorRef]);
  return result?.params === params ? result.data : undefined;
};

const DetailReport = ({ org, app, range, granularity }) => {
  const { from, to } = range;
  const dates = useMemo(() => ({ org, app, from, to }), [org, app, from, to]);
  const query = useMemo(() => ({ ...dates, granularity }), [dates, granularity]);
  // 一次查询可能有两个失败响应，同一错误只提示一次。
  const lastErrorRef = useRef(null);
  const report = useUsageRequest(loadConsumption, query, lastErrorRef);
  const days = useUsageRequest(loadAccessDays, dates, lastErrorRef);
  const data = useMemo(
    () =>
      report && days !== undefined
        ? { ...report, resources: [...report.resources, accessResource(days, granularity)] }
        : report,
    [report, days, granularity],
  );

  if (report === undefined) return <LoadDiv />;
  if (!report) return null;
  return <UsageReport data={data} range={range} granularity={granularity} resourcesLoading={days === undefined} />;
};

const ComputeConsumption = ({ computeId }) => {
  const projectId = useComputeDetailProjectId();
  return (
    <Consumption description={_l('查看资源用量与信用点消耗')}>
      {(range, granularity) =>
        projectId && <DetailReport org={projectId} app={computeId} range={range} granularity={granularity} />
      }
    </Consumption>
  );
};

export default ComputeConsumption;
