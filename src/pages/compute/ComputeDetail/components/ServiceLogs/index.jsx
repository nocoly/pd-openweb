import React, { useCallback, useState } from 'react';
import { LoadDiv } from 'ming-ui';
import { Flex, Segmented, Select } from 'ming-ui/antd-components';
import adminApi from '../../../api/admin';
import EmptyState from '../../../components/EmptyState';
import getCurrentRelease from '../../core/getCurrentRelease';
import useDetailRequest from '../../core/useDetailRequest';
import InlineNotice from '../InlineNotice';
import LogTable from '../LogTable';

function functionLog({ time, content: raw }) {
  let fields;

  if (raw?.trimStart().startsWith('{')) {
    try {
      fields = JSON.parse(raw);
    } catch {
      // 函数也可以输出普通文本。
    }
  }

  const field = (...keys) => {
    const value = keys.map(key => fields?.[key]).find(item => item != null);
    return typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');
  };

  return {
    time,
    raw,
    message: field('SCF_Message', 'message', 'msg', 'log', 'content') || raw,
    level: field('SCF_Level', 'level', 'severity'),
    resource: field('SCF_FunctionName', 'functionName', 'function_name', 'resourceName'),
    requestId: field('SCF_RequestId', 'SCF_RequestID', 'requestId', 'request_id'),
    memoryLimit:
      (fields?.SCF_Type === 'Platform' && String(fields.SCF_StatusCode) === '434') ||
      (fields?.src === 'system' && String(fields.status_code) === '434'),
  };
}

export function useFunctionLogs(app, fn, current, range, snapshot) {
  const stage = current?.stage;
  const release = current?.id;
  const load = useCallback(
    async (org, options) => {
      const params = { org, app, fn, range };
      const data = release
        ? await adminApi.getStageFunctionLogs({ ...params, stage, release }, options)
        : await adminApi.getFunctionLogs(params, options);
      return data.available ? { rows: (data.logs || []).map(functionLog) } : { reason: data.reason };
    },
    [app, stage, release, fn, range],
  );
  return useDetailRequest(fn ? load : null, { revision: snapshot });
}

const ServiceLogs = ({ computeId: app, name, current, snapshot, refreshButton, todayRequest, initialRange = '1h' }) => {
  // 只复用选择“今天”时仍在进行的详情预查；下次选择时重新判断。
  const selectRange = range => ({ range, shareToday: range === 'today' && todayRequest?.loading });
  const [{ range, shareToday }, setSelection] = useState(() => selectRange(initialRange));
  const [selected, setSelected] = useState('');
  const loadDirectory = useCallback(
    async (org, options) => {
      const params = { org, app };
      const { current, managed } = await getCurrentRelease(params, options);
      const { id: release, stage } = current || {};
      if (managed && !release) return { awaitingRelease: true };
      const directory = release
        ? await adminApi.listReleaseFunctions({ ...params, stage, release }, options)
        : await adminApi.listAppCloudResources(params, options);
      if (directory.functionsError) throw new Error(directory.functionsError);
      return { current, services: directory.functions || [] };
    },
    [app],
  );
  // 详情页已解析函数和版本，只有日志监控入口需要查询目录。
  const directory = useDetailRequest(name ? null : loadDirectory, { revision: snapshot });
  const services = directory.data?.services;
  const fn = name || services?.find(item => item.name === selected)?.name || services?.[0]?.name;
  const logs = useFunctionLogs(app, shareToday ? null : fn, name ? current : directory.data?.current, range, snapshot);
  const { data, loading, error } = shareToday ? todayRequest : logs;
  const rangeOptions = [
    { value: '1h', label: _l('最近 %0 小时', 1) },
    { value: 'today', label: _l('今天') },
  ];
  const rangeProps = {
    'aria-label': _l('日志时间范围'),
    options: rangeOptions,
    value: range,
    onChange: value => setSelection(selectRange(value)),
  };
  let content;

  if (directory.loading) content = <LoadDiv />;
  else if (directory.error || directory.data?.awaitingRelease || !fn) {
    const description = directory.error
      ? directory.error.code === 'no_env'
        ? _l('运行环境尚未就绪，请查看 Compute 的操作状态。')
        : directory.error.message
      : directory.data?.awaitingRelease
        ? _l('此阶段没有可查看的版本')
        : _l('暂无后端服务');
    content = <EmptyState description={description} />;
  } else {
    content = error ? (
      <InlineNotice type="error">{error.message}</InlineNotice>
    ) : (
      <LogTable
        key={JSON.stringify([fn, range])}
        rows={data?.rows || []}
        loading={loading}
        emptyText={data?.reason || _l('暂无日志数据')}
      />
    );
  }

  if (refreshButton) {
    return (
      <>
        <Flex align="center" justify="end" flex="1 1 auto" wrap gap={8}>
          <Select
            aria-label={_l('选择后端服务')}
            placeholder={_l('选择后端服务')}
            style={{ width: 176 }}
            showSearch={{ optionFilterProp: 'label' }}
            value={fn}
            disabled={!services?.length}
            onChange={setSelected}
            options={services?.map(item => ({
              value: item.name,
              label: item.purpose === 'authentication' ? _l('认证服务') : item.cloudName || item.name,
            }))}
          />
          <Select {...rangeProps} style={{ width: 132 }} />
          {refreshButton}
        </Flex>
        <div style={{ width: '100%' }}>{content}</div>
      </>
    );
  }

  return (
    <Flex vertical gap={16}>
      {fn && (
        <Flex align="center" justify="space-between" wrap gap={12}>
          <Segmented {...rangeProps} />
          <span className="textSecondary">{_l('最多显示最近 %0 条日志', 100)}</span>
        </Flex>
      )}
      {content}
    </Flex>
  );
};

export default ServiceLogs;
