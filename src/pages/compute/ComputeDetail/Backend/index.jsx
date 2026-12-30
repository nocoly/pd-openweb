import React, { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { Link, Route, Switch } from 'react-router-dom';
import moment from 'moment';
import { Icon, LoadDiv } from 'ming-ui';
import { Alert, Button, Flex, Input, Modal } from 'ming-ui/antd-components';
import adminApi from '../../api/admin';
import EmptyState from '../../components/EmptyState';
import ListTable from '../../components/ListTable';
import { getServiceType } from '../../core/config';
import { waitForTaskIfAdmitted } from '../../core/waitForTask';
import DetailPage from '../components/DetailPage';
import getCurrentRelease from '../core/getCurrentRelease';
import { useComputeDetailProjectId } from '../core/projectContext';
import useDetailRequest from '../core/useDetailRequest';
import ServiceStatus from './ServiceStatus';

const ServiceDetail = lazy(() => import('./Detail'));

function createdAt(value) {
  // 云函数 AddTime 不带时区时，保留接口返回的时分秒。
  const wallTime = moment.utc(value, 'YYYY-MM-DD HH:mm:ss', true);
  const time = wallTime.isValid() ? wallTime : moment(value, moment.ISO_8601, true).utcOffset(480);
  return time.isValid() ? time.format('YYYY/MM/DD HH:mm:ss') : '—';
}

const ServiceList = ({ app, match, history, location, listed, current, loading, error, envPending, refresh }) => {
  const org = useComputeDetailProjectId();
  const [keyword, setKeyword] = useState('');
  const [removing, setRemoving] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const managed = Boolean(app.managed);
  const label = row => row.cloudName || app.functions?.[row.name]?.cloudName || row.name;
  const query = keyword.trim().toLowerCase();
  const rows = query
    ? listed.filter(row => [row.name, label(row)].some(value => value.toLowerCase().includes(query)))
    : listed;
  const to = row => ({ ...location, pathname: match.url.replace(/\/$/, '') + '/' + encodeURIComponent(row.name) });

  const remove = async () => {
    if (deleting || !removing) return;
    setDeleting(true);
    try {
      const target = { org, app: app.name };
      const options = { timeout: 110000, silent: true, headers: { 'X-HAP-Compute-Org': org } };
      const submission = adminApi.deleteFunction({ ...target, fn: removing.name }, options);
      const result = await waitForTaskIfAdmitted(target, 'admin.function-delete', submission, options);
      if (!result?.admitted && result?.deleted !== true) throw new Error(_l('删除后端服务失败'));
      setRemoving(null);
      alert(_l('后端服务已删除'));
      refresh();
    } catch (failure) {
      alert(failure.message, 2);
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      title: managed ? _l('名称') : _l('服务名称'),
      dataIndex: 'name',
      render: (_, row) => (
        <Link to={to(row)} className="textPrimary hoverColorPrimary">
          {managed ? <strong>{label(row)}</strong> : label(row)}
        </Link>
      ),
    },
    {
      title: _l('状态'),
      dataIndex: 'status',
      width: 120,
      render: status => <ServiceStatus app={app} status={status} />,
    },
    { title: _l('类型'), dataIndex: 'type', width: 100, render: getServiceType },
    { title: _l('运行环境'), dataIndex: 'runtime', width: 140, render: value => value || '—' },
    { title: _l('创建时间'), dataIndex: 'createdAt', width: 200, render: createdAt },
    { title: _l('描述'), dataIndex: 'description', ellipsis: true, render: value => value || '—' },
  ];
  if (!managed)
    columns.push({
      title: _l('操作'),
      width: 120,
      render: (_, row) => (
        <Flex align="center" gap={8}>
          <Link to={to(row)}>{_l('查看')}</Link>
          <Button
            type="text"
            size="small"
            danger
            icon={<Icon icon="trash" />}
            aria-label={_l('删除 %0', label(row))}
            onClick={() => setRemoving(row)}
          />
        </Flex>
      ),
    });
  return (
    <Flex vertical gap={16}>
      <Flex gap={12} justify="space-between" align="center">
        <Input
          style={{ width: 260, maxWidth: '100%' }}
          value={keyword}
          allowClear
          onChange={e => setKeyword(e.target.value)}
          prefix={<Icon icon="search" className="textTertiary" />}
          aria-label={_l('搜索后端服务')}
          placeholder={_l('搜索后端服务')}
        />
        <Button icon={<Icon icon="refresh1" />} aria-label={_l('刷新后端服务')} onClick={refresh} />
      </Flex>
      {error && <Alert type="error" showIcon title={error} />}
      <ListTable
        key={query}
        loading={loading}
        rowKey="name"
        dataSource={rows}
        columns={columns}
        scroll={{ x: 960 }}
        emptyText={
          managed && !loading && !error && !current
            ? _l('还没有可查看的发布版本')
            : envPending
              ? _l('运行环境尚未就绪，请查看 Compute 的操作状态。')
              : listed.length && query
                ? _l('没有符合筛选条件的后端服务')
                : _l('暂无后端服务')
        }
        rowClassName="pointer"
        onRow={row => ({
          onClick: e => {
            if (!e.target.closest('a, button')) history.push(to(row));
          },
        })}
        pagination={{ pageSize: 20, showSizeChanger: false, showTotal: total => _l('共 %0 条', total) }}
      />
      {removing && (
        <Modal
          open
          title={_l('删除后端服务 %0？', label(removing))}
          okText={_l('删除')}
          cancelText={_l('取消')}
          okButtonProps={{ danger: true }}
          confirmLoading={deleting}
          onCancel={() => !deleting && setRemoving(null)}
          onOk={remove}
        >
          {_l('将删除此后端服务及其访问路由。重新部署项目时，可能重新创建该服务。')}
        </Modal>
      )}
    </Flex>
  );
};

const ServiceRoutes = ({ computeId, app, match }) => {
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(value => value + 1);
  const managed = Boolean(app.managed);
  const loadDirectory = useCallback(
    async (org, options) => {
      const params = { org, app: app.name };
      const { managed, current } = await getCurrentRelease(params, options);
      if (!managed) throw new Error(_l('暂时无法确认当前发布版本，请刷新后重试。'));
      if (!current) return { functions: [] };
      const data = await adminApi.listReleaseFunctions(
        { ...params, stage: current.stage, release: current.id },
        options,
      );
      return { current, functions: data.functions || [] };
    },
    [app.name],
  );
  const loadResources = useCallback(
    (org, options) => adminApi.listAppCloudResources({ org, app: app.name }, options),
    [app.name],
  );
  const directory = useDetailRequest(managed ? loadDirectory : null, { revision });
  const readyEnvId = !app.envStatus || app.envStatus === 'ready' ? app.envId : '';
  const resources = useDetailRequest(loadResources, { revision: `${revision}:${readyEnvId || ''}` });
  const current = directory.data?.current;
  const listed = useMemo(() => {
    const live = resources.data?.functions || [];
    const functions = managed ? directory.data?.functions || [] : live;
    const services = functions.filter(fn => fn.purpose !== 'authentication');
    if (!managed) return services;
    const byName = new Map(live.map(fn => [fn.name, fn]));
    return services.map(fn => {
      const cloud = byName.get(fn.cloudName);
      return {
        ...fn,
        status: cloud?.status,
        type: cloud?.type || 'HTTP',
        createdAt: cloud?.createdAt,
        description: cloud?.description,
        runtime: fn.runtime || cloud?.runtime,
      };
    });
  }, [managed, directory.data, resources.data]);
  const envPending = resources.error?.code === 'no_env';
  const error = directory.error?.message || (!envPending && resources.error?.message) || resources.data?.functionsError;

  const directoryProps = {
    listed,
    current,
    envPending,
    error,
    loading: Boolean(resources.loading || directory.loading),
    refresh,
  };
  return (
    <Switch>
      <Route
        exact
        path={match.path + '/:serviceName'}
        render={({ match: serviceMatch, location, history }) => (
          <Suspense fallback={null}>
            <ServiceDetail
              key={JSON.stringify([computeId, serviceMatch.params.serviceName])}
              updateDescription={(name, description) =>
                resources.updateData?.(data => ({
                  ...data,
                  functions: data.functions?.map(fn => (fn.name === name ? { ...fn, description } : fn)),
                }))
              }
              {...directoryProps}
              app={app}
              computeId={computeId}
              history={history}
              name={serviceMatch.params.serviceName}
              back={{ ...location, pathname: match.url }}
            />
          </Suspense>
        )}
      />
      <Route
        exact
        path={match.path}
        render={props => (
          <DetailPage title={_l('后端服务')} description={_l('管理后端服务的配置及运行状态')}>
            <ServiceList {...directoryProps} {...props} app={app} />
          </DetailPage>
        )}
      />
    </Switch>
  );
};

const Backend = ({ computeId, app, canManage, checkingAccess, match }) => {
  if (!canManage)
    return (
      <DetailPage title={_l('后端服务')} description={_l('管理后端服务的配置及运行状态')}>
        {checkingAccess ? <LoadDiv /> : <EmptyState description={_l('无权查看后端服务')} />}
      </DetailPage>
    );
  return <ServiceRoutes key={app.incarnation || computeId} computeId={computeId} app={app} match={match} />;
};

export default Backend;
