import { findLastIndex } from 'lodash';

export const RESOURCE = {
  standardCalls: 'Gateway/Gateway/CloudDevelopmentStandardCallsInvocation',
  secureCalls: 'Gateway/Gateway/CloudDevelopmentSecureCallsInvocation',
  dataCompute: 'Database/PostgreSQL/HourlyCU',
  dataStorage: 'Database/PostgreSQL/HourlyStorage',
  siteStorage: 'HOSTING/HOSTING/EnvAllocatedCapacity',
  outflow: 'Function/SCF/Outflow',
  memoryUse: 'Function/SCF/MemoryUse',
};

export const getMetricResources = (resources, id) =>
  (id === 'visits' ? [RESOURCE.standardCalls, RESOURCE.secureCalls] : [id]).flatMap(key =>
    resources.filter(resource => resource.key === key),
  );

const scaleToMB = { Byte: 1 / 1048576, B: 1 / 1048576, KB: 1 / 1024, GB: 1024 };

// 服务端按 key 和原始单位分别返回序列，同一指标可能同时有 KB 和 MB。
export const getResourceValue = (resources, index) => {
  if (!resources.length) return null;
  let sum = 0;

  for (const { total, points, unit } of resources) {
    const value = index === undefined ? total : points?.[index]?.value;
    if (value == null) return null;
    sum += Number(value) * (scaleToMB[unit] ?? 1);
  }

  return sum;
};

export const getResourceTotal = resources => {
  if (resources[0]?.key !== RESOURCE.siteStorage) return getResourceValue(resources);
  // 网站存储展示最近一次完整的容量快照，接口 total 是期间累加值。
  const index = findLastIndex(resources[0].points, (_, i) => resources.every(r => r.points?.[i]?.value != null));
  return getResourceValue(resources, index);
};
