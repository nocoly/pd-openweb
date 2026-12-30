import React from 'react';
import { Flex } from 'ming-ui/antd-components';
import ListTable from '../../../components/ListTable';
import StatusTag from '../../../components/StatusTag';

export const DEPLOYMENT_PAGE_SIZE = 20;

const DeploymentHistoryTable = ({ rows, emptyText, renderAction, loading, pagination }) => (
  <ListTable
    size="small"
    rowKey="id"
    dataSource={rows}
    loading={loading}
    scroll={{ x: 640 }}
    pagination={{
      pageSize: DEPLOYMENT_PAGE_SIZE,
      showSizeChanger: false,
      showTotal: total => _l('共 %0 条', total),
      ...pagination,
    }}
    emptyText={emptyText}
    columns={[
      {
        title: _l('版本号'),
        dataIndex: 'label',
        render: (label, row) => (
          <Flex align="center" gap={8}>
            {label}
            {row.current && <StatusTag>{_l('当前生效')}</StatusTag>}
          </Flex>
        ),
      },
      { title: _l('部署时间'), dataIndex: 'timeLabel' },
      {
        title: _l('结果'),
        dataIndex: 'result',
        render: ([tone, text], row) => (
          <Flex align="center" gap={8} wrap>
            <StatusTag tone={tone}>{text}</StatusTag>
            {row.packageMissing && <span className="textSecondary">{_l('未找到该版本的部署包，不能回滚。')}</span>}
          </Flex>
        ),
      },
      { title: _l('操作'), render: (_, row) => renderAction(row) },
    ]}
  />
);

export default DeploymentHistoryTable;
