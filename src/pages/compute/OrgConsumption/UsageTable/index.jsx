import React from 'react';
import { Link } from 'react-router-dom';
import { Flex } from 'ming-ui/antd-components';
import { formatCredits, formatResource } from '../../components/Consumption/format';
import { CreatorFilter, KeywordInput } from '../../components/ListFilters';
import ListTable from '../../components/ListTable';
import StatusTag from '../../components/StatusTag';
import UsageDates from '../../components/UsageDates';
import { getUsageMetricGroups } from '../../core/config';
import { COMPUTE_CONSUMPTION_PATH, getComputeDetailPath, getComputeDetailSearch } from '../../core/detailPath';
import { getMetricResources, getResourceTotal } from '../../core/usageResources';

const usageKey = row => `${row.compute}/${row.incarnation}`;

const UsageTable = ({ projectId, report, directory, filters, onFilter }) => {
  const { computes, mergedCreditUnits } = report;
  const { keyword, creator } = filters;
  const query = keyword.trim().toLocaleLowerCase();
  const filtered = !!(query || creator);
  const getCreator = row => row.creator?.trim() || directory?.get(row.compute)?.trim();
  const names = [...new Set(computes.map(getCreator).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
  const metrics = getUsageMetricGroups().flatMap(group => group.metrics);

  let rows = computes;

  if (filtered) {
    rows = computes.filter(row => {
      const label = `${row.name || ''} ${row.compute || ''}`.toLocaleLowerCase();
      return label.includes(query) && (!creator || getCreator(row) === creator);
    });
  } else if (computes.some(row => row.pooled) || (mergedCreditUnits != null && mergedCreditUnits !== '0')) {
    rows = [...computes, { merged: true, creditUnits: mergedCreditUnits, resources: [] }];
  }

  const columns = [
    {
      title: _l('Compute'),
      dataIndex: 'name',
      width: 220,
      fixed: 'left',
      render: (name, row) =>
        row.merged ? (
          _l('非活跃 Compute 合并计费')
        ) : (
          <Flex align="center" wrap gap={4}>
            {directory && !directory.has(row.compute) ? (
              <>
                <del className="textSecondary">{name || row.compute}</del>
                <StatusTag>{_l('已删除')}</StatusTag>
              </>
            ) : (
              <Link
                className="textPrimary hoverColorPrimary"
                to={{
                  pathname: getComputeDetailPath(row.compute, COMPUTE_CONSUMPTION_PATH),
                  search: getComputeDetailSearch(projectId),
                }}
              >
                {name || row.compute}
              </Link>
            )}
            <UsageDates dates={row.unconfirmedUsageDates} />
          </Flex>
        ),
    },
    {
      title: _l('创建人'),
      key: 'creator',
      width: 100,
      fixed: 'left',
      render: (_, row) =>
        row.merged
          ? '–'
          : getCreator(row) || (directory === undefined ? _l('读取中') : directory === null ? _l('读取失败') : '–'),
    },
    {
      title: _l('信用点消耗 (信用点)'),
      dataIndex: 'creditUnits',
      align: 'right',
      width: 170,
      fixed: 'left',
      defaultSortOrder: 'descend',
      sorter: (a, b) => Number(BigInt(a.creditUnits ?? -1) - BigInt(b.creditUnits ?? -1)),
      render: (value, row) => (row.pooled ? _l('合并计费') : value == null ? '–' : formatCredits(value)),
    },
    ...metrics.map(({ id, label, unit }) => {
      const getValue = row => getResourceTotal(getMetricResources(row.resources, id));
      return {
        title: _l('%0 (%1)', label, unit),
        key: id,
        width: 195,
        align: 'right',
        sorter: (a, b) => (getValue(a) ?? -1) - (getValue(b) ?? -1),
        render: (_, row) => formatResource(id, getValue(row)),
      };
    }),
  ];
  return (
    <Flex component="section" className="minWidth0" vertical gap={14} aria-label={_l('按 Compute 查看')}>
      <Flex wrap align="center" gap={8}>
        <h2 className="Font15 mp0">{_l('按 Compute 查看')}</h2>
        <span className="textSecondary">{_l('所选期间 · 共 %0 个 Compute', computes.length)}</span>
      </Flex>
      <Flex wrap gap={12}>
        <KeywordInput
          value={keyword}
          placeholder={_l('搜索 Compute 名称')}
          onChange={event => onFilter({ keyword: event.target.value })}
        />
        <CreatorFilter
          value={creator}
          options={names.map(name => ({ value: name, label: name }))}
          onChange={value => onFilter({ creator: value })}
        />
      </Flex>
      <ListTable
        size="small"
        rowKey={row => (row.merged ? 'merged' : usageKey(row))}
        scroll={{ x: columns.reduce((width, column) => width + column.width, 0) }}
        dataSource={rows}
        columns={columns}
        pagination={{ pageSize: 20, showSizeChanger: false, showTotal: total => _l('共 %0 条', total) }}
        emptyText={filtered ? _l('没有符合条件的 Compute') : undefined}
      />
    </Flex>
  );
};

export default UsageTable;
