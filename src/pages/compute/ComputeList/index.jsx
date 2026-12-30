import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import moment from 'moment';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Button, Dropdown, Flex, Select } from 'ming-ui/antd-components';
import ComputeTabs from '../components/ComputeTabs';
import { CreatorFilter, KeywordFilter } from '../components/ListFilters';
import ListTable from '../components/ListTable';
import MethodMenu from '../components/MethodMenu';
import StatusTag from '../components/StatusTag';
import WebsiteAddress from '../components/WebsiteAddress';
import { getComputeScopeOptions, getComputeStatusMeta, getDisplayStatus } from '../core/config';
import { getComputeDetailPath, getComputeDetailSearch } from '../core/detailPath';
import ActionDialog from './components/ActionDialog';
import useActionMenu from './useActionMenu';
import useComputeList from './useComputeList';

const Page = styled.main`
  flex: 1;
  min-width: 0;
  overflow: auto;
  scrollbar-gutter: stable;
  .intro {
    box-sizing: content-box;
    min-height: 112px;
    padding: 30px 40px ${({ $showTabs }) => ($showTabs ? '0' : '30px')};
    background: var(--color-background-secondary);
  }
  .scopeHeader {
    --hap-tabs-item-color: var(--color-text-title);
    margin: 0;
    background: var(--color-background-secondary);
    &::before {
      display: none;
    }
  }
  .scopeItem {
    height: 48px;
    padding: 0 10px 4px;
    font-size: 16px;
  }
  .listContent {
    box-sizing: border-box;
    padding: 16px 40px;
  }
  .actionTrigger.hap-dropdown-open {
    color: var(--color-text-primary);
    background-color: var(--color-background-hover);
  }
`;

const emptyValue = <span className="textTertiary">-</span>;

const ComputeList = ({ history, projectId, access }) => {
  const { query, setScope, updateQuery, reload, data, loading } = useComputeList(projectId);
  const [action, setAction] = useState(null);
  const { getActionItems, setOpenRow } = useActionMenu(projectId, access);
  const detailLocation = id => ({
    pathname: getComputeDetailPath(id),
    search: getComputeDetailSearch(projectId),
    state: { fromComputeList: true },
  });
  const { createdByMe, status, creatorId } = query;
  const scope = createdByMe ? 'mine' : 'all';
  const statusMeta = getComputeStatusMeta();
  const sortColumn = field => ({
    sorter: true,
    sortOrder: query.sortBy === field ? (query.sortOrder === 'asc' ? 'ascend' : 'descend') : null,
  });

  const getEmptyDescription = () => {
    if (!data) return '';
    if (query.keyword || status || creatorId) return _l('没有符合条件的 Compute');
    if (!access.canCreate) return _l('暂无 Compute');
    return createdByMe
      ? _l('你还没有创建 Compute。可通过「创建 Compute」安装工具并描述要创建的应用。')
      : _l('尚无 Compute。可通过「创建 Compute」安装工具并描述要创建的应用。');
  };

  const columns = [
    {
      title: _l('名称'),
      dataIndex: 'name',
      width: 180,
      ellipsis: true,
      render: (name, row) => (
        <Link to={detailLocation(row.name)} className="Bold textPrimary hoverColorPrimary">
          {row.displayName || name}
        </Link>
      ),
    },
    {
      title: _l('网站应用地址'),
      dataIndex: 'url',
      width: 330,
      ellipsis: true,
      render: url => (/^https?:\/\//i.test(url) ? <WebsiteAddress url={url} /> : emptyValue),
    },
    { title: _l('说明'), dataIndex: 'description', ellipsis: true },
    {
      title: _l('创建人'),
      dataIndex: 'creator',
      width: 100,
      ellipsis: true,
      ...sortColumn('creator'),
      render: creator => creator?.name || creator?.accountId || _l('未记录'),
    },
    {
      title: _l('状态'),
      dataIndex: 'status',
      width: 160,
      ...sortColumn('status'),
      render: (_, row) => {
        const displayStatus = getDisplayStatus(row);
        const meta = statusMeta[displayStatus];

        let reason;

        if (displayStatus === 'exception') {
          reason = row.task?.message || row.statusReason || _l('操作未完成，请查看相关记录。');
        } else if (displayStatus === 'review_rejected') {
          reason = [row.statusReason, _l('未通过审核暂停的项无法开启。')].filter(Boolean).join(' ');
        }

        return (
          <StatusTag tone={meta?.color} reason={reason}>
            {meta?.text || _l('状态未知')}
          </StatusTag>
        );
      },
    },
    {
      title: _l('上次部署'),
      dataIndex: 'lastDeploy',
      width: 160,
      ...sortColumn('lastDeploy'),
      render: value => (value ? moment(value).utcOffset(8).format('YYYY/MM/DD HH:mm:ss') : emptyValue),
    },
    {
      title: _l('操作'),
      key: 'actions',
      width: 72,
      fixed: 'right',
      render: (_, row) => (
        <Dropdown
          trigger={['click']}
          onOpenChange={open => setOpenRow(open ? row : null)}
          menu={{
            items: getActionItems(row),
            onClick: ({ key }) => {
              if (key === 'view') history.push(detailLocation(row.name));
              else setAction({ type: key, row });
            },
          }}
        >
          <Button
            type="text"
            size="small"
            className="actionTrigger"
            aria-label={_l('%0的操作', row.name)}
            icon={<Icon icon="more_horiz" />}
          />
        </Dropdown>
      ),
    },
  ];

  const content = (
    <Flex vertical gap={16} className="listContent">
      <Flex justify="space-between" align="center" wrap gap={12}>
        <Flex align="center" wrap gap={12}>
          <KeywordFilter keyword={query.keyword} placeholder={_l('搜索名称或标识')} onFilter={updateQuery} />
          <Select
            style={{ width: 130 }}
            aria-label={_l('状态')}
            placeholder={_l('全部状态')}
            allowClear
            value={status}
            options={Object.entries(statusMeta).map(([value, meta]) => ({ value, label: meta.text }))}
            onChange={value => updateQuery({ status: value })}
          />
          {scope === 'all' && (
            <CreatorFilter
              value={creatorId}
              options={(data?.creators || []).map(({ accountId, name }) => ({
                value: accountId,
                label: name || accountId,
              }))}
              onChange={value => updateQuery({ creatorId: value || '' })}
            />
          )}
        </Flex>
        {access.canCreate && <MethodMenu projectId={projectId} />}
      </Flex>
      <ListTable
        loading={loading}
        rowKey="name"
        rowClassName="pointer"
        onRow={row => ({
          onClick: event => {
            const { target, currentTarget } = event;
            if (
              !currentTarget.contains(target) ||
              target.closest('a, button, [role="menuitem"]') ||
              window.getSelection()?.toString()
            )
              return;
            history.push(detailLocation(row.name));
          },
        })}
        tableLayout="fixed"
        showSorterTooltip={{ title: _l('点击切换升序、降序或默认顺序') }}
        scroll={{ x: 1056 }}
        columns={columns}
        dataSource={data?.apps || []}
        emptyText={getEmptyDescription()}
        onChange={(pagination, _, sorter, extra) => {
          if (extra.action === 'paginate') updateQuery({ page: pagination.current });
          if (extra.action === 'sort')
            updateQuery({
              sortBy: sorter.order ? sorter.field : 'createdAt',
              sortOrder: sorter.order === 'ascend' ? 'asc' : 'desc',
            });
        }}
        pagination={
          data && data.total > 0
            ? {
                current: data.page ?? query.page,
                pageSize: query.pageSize,
                total: data.total,
                showSizeChanger: false,
                showTotal: total => _l('共 %0 条', total),
              }
            : false
        }
      />
    </Flex>
  );

  return (
    <Page $showTabs={access.canManageOrg} aria-label={_l('Compute')}>
      <Flex component="header" className="intro textPrimary" vertical justify="center">
        <h1 className="Bold Font24">{_l('Compute')}</h1>
        <p className="Font15 mp0">{_l('Compute 提供 AI 扩展开发的部署环境')}</p>
      </Flex>
      {access.canManageOrg ? (
        <ComputeTabs
          centered
          tabBarGutter={36}
          activeKey={scope}
          classNames={{ header: 'scopeHeader', item: 'scopeItem' }}
          styles={{ indicator: { height: 4 } }}
          onChange={setScope}
          items={getComputeScopeOptions().map(({ value, label }) => ({
            key: value,
            label,
            children: value === scope ? content : null,
          }))}
        />
      ) : (
        content
      )}
      {action && <ActionDialog {...action} projectId={projectId} reload={reload} onCancel={() => setAction(null)} />}
    </Page>
  );
};

export default ComputeList;
