import React from 'react';
import cx from 'classnames';
import styled from 'styled-components';
import { Icon, UserHead } from 'ming-ui';
import { Button, Flex, Modal, Select, Space, Switch, Tooltip } from 'ming-ui/antd-components';
import PageTableCon from 'src/pages/Admin/components/PageTableCon';
import { getComputeDetailPath, getComputeDetailSearch } from 'src/pages/compute/core/detailPath';
import Search from 'src/pages/workflow/components/Search';
import { formatProjectDate } from 'src/utils/services/projectDate';

const Content = styled(Flex)`
  .searchWrap {
    width: 230px;
    input {
      width: 100%;
    }
  }
  .wMax100 {
    max-width: 100%;
  }
  .sourceSelect {
    min-width: 132px;
  }
  .iconWrap {
    width: 30px;
    height: 30px;
    flex-shrink: 0;
    border-radius: 50%;
    overflow: hidden;
    img {
      width: 100%;
      height: 100%;
    }
  }
  .rowAction {
    height: auto;
    padding: 0;
    font-weight: 400;
  }
`;

// 通过类型区分组织级、平台级的字段和操作，统一维护列表展示与交互。
export default function AppList({
  type,
  projectId,
  dataSource,
  loading,
  failed,
  onRetry,
  onSearch,
  sourceType,
  onSourceChange,
  pendingIds,
  onStatusChange,
  onConfigure,
  onCreate,
  onEdit,
  onDelete,
  keyword = '',
}) {
  const [modal, contextHolder] = Modal.useModal();

  const columns = [
    {
      dataIndex: 'name',
      title: _l('OAuth 应用名称'),
      className: 'flex minWidth120',
      width: 'fit-content',
      minWidth: 200,
      render: (name, item) => (
        <Flex align="center" gap={10}>
          <Flex className="iconWrap" align="center" justify="center">
            {item.iconUrl ? (
              <img src={item.iconUrl} alt={name} />
            ) : (
              <Icon icon="oauth" className="Font24 textTertiary" />
            )}
          </Flex>
          <Flex vertical className="flex minWidth0" gap={4}>
            <div className="ellipsis" title={name}>
              {name}
            </div>
            {type === 'organization' && item.sourceType === 2 && (
              <Flex gap={4} align="center" className="Font12 textSecondary">
                <span className="flexShrink0">{_l('来自 Compute：')}</span>
                <Button
                  className={cx('rowAction ellipsis', {
                    'colorPrimary hoverColorPrimaryLight': item.computeName,
                  })}
                  type="link"
                  disabled={!item.computeName}
                  href={
                    item.computeName
                      ? getComputeDetailPath(item.computeName) + getComputeDetailSearch(projectId)
                      : undefined
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  title={item.sourceName}
                >
                  {item.sourceName || item.computeName || item.sourceId}
                </Button>
              </Flex>
            )}
          </Flex>
        </Flex>
      ),
    },
    {
      dataIndex: 'desc',
      title: _l('说明'),
      width: 200,
      ellipsis: true,
      render: desc => (
        <div className="ellipsis">
          <Tooltip placement="bottom" title={desc} mouseEnterDelay={0.5}>
            <span className="ellipsis InlineBlock wMax100 space">{desc}</span>
          </Tooltip>
        </div>
      ),
    },
    ...(type === 'organization'
      ? [
          {
            title: _l('创建人'),
            dataIndex: 'createAccountId',
            width: 160,
            render: (accountId, { createAccount }) =>
              accountId ? (
                <Flex gap={8} align="center">
                  <UserHead user={{ accountId, userHead: createAccount?.avatar }} projectId={projectId} size={24} />
                  <span className="ellipsis" title={createAccount?.fullname || accountId}>
                    {createAccount?.fullname || accountId}
                  </span>
                </Flex>
              ) : (
                <Flex align="center" gap={8}>
                  <Icon icon="system" className="Font24 textSecondary" />
                  <span>{_l('系统')}</span>
                </Flex>
              ),
          },
          {
            title: _l('创建时间'),
            dataIndex: 'createTime',
            width: 180,
            render: value => formatProjectDate(value, projectId, { timeFormat: 'HH:mm:ss' }),
          },
        ]
      : [
          {
            dataIndex: 'scopeType',
            title: _l('应用范围'),
            width: 150,
            render: scopeType => (scopeType === 1 ? _l('全部应用') : _l('指定应用')),
          },
        ]),
    {
      dataIndex: 'status',
      title: _l('是否启用'),
      width: 150,
      render: (status, item) => (
        <Switch
          checked={status === 1}
          disabled={!onStatusChange || pendingIds?.includes(item.oAuthAppId)}
          loading={pendingIds?.includes(item.oAuthAppId)}
          aria-label={_l('%0 状态', item.name)}
          onClick={(checked, event) => {
            event.stopPropagation();
            modal.confirm({
              width: 480,
              title: checked ? _l('启用 %0 集成应用', item.name) : _l('停用 %0 集成应用', item.name),
              content: checked
                ? _l('启用后，该集成将可以正常访问数据，请确认操作。')
                : _l('停用后，该集成将无法继续访问任何数据，请确认操作。'),
              onOk: () => onStatusChange(item, checked ? 1 : 0),
            });
          }}
        />
      ),
    },
    {
      dataIndex: 'action',
      title: _l('操作'),
      width: type === 'organization' ? 120 : 100,
      fixed: 'right',
      render: (_, item) =>
        type === 'platform' ? (
          <Button
            className={cx('rowAction', { 'colorPrimary hoverColorPrimaryLight': onConfigure })}
            type="link"
            disabled={!onConfigure || pendingIds?.includes(item.oAuthAppId)}
            onClick={() => onConfigure(item)}
          >
            {_l('配置范围')}
          </Button>
        ) : (
          <Space size={20}>
            <Button
              className={cx('rowAction', { 'colorPrimary hoverColorPrimaryLight': onEdit })}
              type="link"
              disabled={!onEdit || pendingIds?.includes(item.oAuthAppId)}
              onClick={() => onEdit(item)}
            >
              {_l('编辑')}
            </Button>
            {item.sourceType !== 2 && (
              <Button
                className="rowAction"
                type="link"
                danger
                disabled={!onDelete || pendingIds?.includes(item.oAuthAppId)}
                aria-label={_l('删除 %0', item.name)}
                onClick={() => onDelete(item)}
              >
                {_l('删除')}
              </Button>
            )}
          </Space>
        ),
    },
  ];

  return (
    <Content className="flex minHeight0" vertical gap={12}>
      {contextHolder}
      <Flex justify="space-between" align="center" gap={16}>
        <Flex gap={12} align="center">
          <Search className="searchWrap" value={keyword} placeholder={_l('搜索应用名称')} handleChange={onSearch} />
          {type === 'organization' && (
            <Select
              className="sourceSelect"
              value={sourceType || undefined}
              onChange={value => onSourceChange(value || 0)}
              allowClear
              placeholder={_l('全部')}
              aria-label={_l('应用来源')}
              options={[
                { value: 1, label: _l('手动创建') },
                { value: 2, label: _l('来自 Compute') },
              ]}
            />
          )}
        </Flex>
        {type === 'organization' && (
          <Button type="primary" shape="round" icon={<Icon icon="add" />} disabled={!onCreate} onClick={onCreate}>
            {_l('OAuth 应用')}
          </Button>
        )}
      </Flex>
      {failed ? (
        <Flex className="flex" vertical align="center" justify="center" gap={16}>
          <div>{_l('加载失败')}</div>
          <Button onClick={onRetry}>{_l('重试')}</Button>
        </Flex>
      ) : (
        <PageTableCon
          loading={loading}
          columns={columns}
          dataSource={dataSource}
          tableSetting={{
            rowKey: 'oAuthAppId',
            locale: {
              emptyText: (
                <Flex vertical className="emptyBox">
                  <div className="emptyIcon">
                    <Icon icon="verify" className="Font40" />
                  </div>
                  {type === 'organization'
                    ? keyword.trim()
                      ? _l('没有找到匹配的应用')
                      : _l('暂无 OAuth 应用')
                    : _l('无数据')}
                </Flex>
              ),
            },
          }}
        />
      )}
    </Content>
  );
}
