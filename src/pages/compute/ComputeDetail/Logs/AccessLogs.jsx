import React, { useCallback, useMemo, useState } from 'react';
import { Flex, Select } from 'ming-ui/antd-components';
import adminApi from '../../api/admin';
import { KeywordFilter } from '../../components/ListFilters';
import LogTable from '../components/LogTable';
import { useComputeDetailProjectId } from '../core/projectContext';
import useDetailRequest from '../core/useDetailRequest';
import { createAccessPager, PAGE_SIZE } from './accessPagination';

const AccessTable = ({ org, app, range, query, page, bucket, onPageChange }) => {
  const pager = useMemo(() => createAccessPager(org, app, range), [org, app, range]);
  // 只有按“网站应用”搜索时，分页匹配才依赖资源名称映射。
  const websiteLabel = _l('网站应用');
  const matchingBucket = query && websiteLabel.toLowerCase().includes(query.toLowerCase()) ? bucket : null;
  const load = useCallback(
    (_, options) => pager(page, query, matchingBucket, options),
    [pager, page, query, matchingBucket],
  );
  const waiting = matchingBucket === undefined;
  const { data, loading, error } = useDetailRequest(waiting ? null : load);
  return (
    <LogTable
      key={JSON.stringify([query, page])}
      access
      rows={(data?.rows || []).map(row =>
        bucket && row.resource === bucket ? { ...row, resourceLabel: websiteLabel } : row,
      )}
      loading={waiting || loading}
      emptyText={error?.message || (query ? _l('没有符合条件的网站应用日志') : _l('暂无网站应用日志'))}
      pagination={{
        current: page,
        total: data ? data.count + (data.complete ? 0 : 1) : 0,
        pageSize: PAGE_SIZE,
        showSizeChanger: false,
        showTotal: () => (data?.complete ? _l('共 %0 条', data.count) : _l('已加载 %0 条', data?.count || 0)),
        onChange: onPageChange,
      }}
    />
  );
};

const AccessLogs = ({ computeId, snapshot, refreshButton }) => {
  const projectId = useComputeDetailProjectId();
  const loadBucket = useCallback(
    async (org, options) => {
      const resources = await adminApi.listAppCloudResources({ org, app: computeId }, options);
      const name = resources?.static?.bucket;
      return name && !resources.functions?.some(fn => fn.name === name) ? name : null;
    },
    [computeId],
  );
  const resources = useDetailRequest(loadBucket);
  const [range, setRange] = useState('1h');
  const [target, setTarget] = useState({ query: '', page: 1 });
  const source = `${range}:${snapshot}`;
  const search = useCallback(({ keyword }) => setTarget({ query: keyword, page: 1, source }), [source]);
  return (
    <>
      <Flex align="center" justify="end" flex="1 1 auto" wrap gap={8}>
        <Select
          aria-label={_l('网站应用日志时间范围')}
          style={{ width: 132 }}
          value={range}
          onChange={value => {
            setRange(value);
            setTarget({ query: '', page: 1 });
          }}
          options={[
            { value: '1h', label: _l('最近 %0 小时', 1) },
            { value: '24h', label: _l('最近 %0 小时', 24) },
            { value: 'today', label: _l('今天') },
            { value: '7d', label: _l('最近 %0 天', 7) },
          ]}
        />
        <KeywordFilter
          key={range}
          keyword={target.query}
          onFilter={search}
          autoComplete="off"
          aria-label={_l('检索网站应用日志')}
          placeholder={_l('检索内容、资源名称或请求 ID')}
          style={{ width: 268, maxWidth: '100%', height: 'var(--hap-control-height)' }}
        />
        {refreshButton}
      </Flex>
      <div style={{ width: '100%' }}>
        <AccessTable
          key={source}
          org={projectId}
          app={computeId}
          range={range}
          bucket={resources.loading ? undefined : (resources.data ?? null)}
          query={target.query}
          page={target.source === source ? target.page : 1}
          onPageChange={page => setTarget({ ...target, page, source })}
        />
      </div>
    </>
  );
};

export default AccessLogs;
