import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LoadDiv } from 'ming-ui';
import { Alert, Button, Flex, Form, Input, InputNumber, Select, Space, Switch } from 'ming-ui/antd-components';
import adminApi from '../../../../api/admin';
import CopyButton from '../../../../components/CopyButton';
import EmptyState from '../../../../components/EmptyState';
import ListTable from '../../../../components/ListTable';
import { waitForTaskIfAdmitted } from '../../../../core/waitForTask';
import FixedEgressConfirm from '../../../components/FixedEgressConfirm';
import InlineNotice from '../../../components/InlineNotice';
import { entryRouteUrl } from '../../../core/entryRouteUrl';
import { useComputeDetailProjectId } from '../../../core/projectContext';
import useDetailRequest from '../../../core/useDetailRequest';
import ServiceStatus from '../../ServiceStatus';
import Variables from './Variables';

const Info = ({ label, help, children }) => (
  <Flex gap={16} align="baseline">
    <span style={{ width: 'min(152px, 30%)', flexShrink: 0 }} className="textSecondary">
      {label}
    </span>
    <Flex flex={1} vertical gap={6} className="minWidth0 WordBreak">
      {children}
      {help && <span className="textSecondary">{help}</span>}
    </Flex>
  </Flex>
);

const inputWidth = { width: '100%', maxWidth: 320 };

function maskedValue(value) {
  const chars = [...(value || '')];
  return chars.length < 12 ? '*****' : chars.slice(0, 2).join('') + '*****' + chars.slice(-4).join('');
}

function matchesUpdate(saved, body) {
  const { env } = body;
  if (
    !saved ||
    !['timeout', 'description', 'memorySize', 'fixedEgress'].every(
      key => body[key] === undefined || (key === 'description' ? saved.description || '' : saved[key]) === body[key],
    )
  )
    return false;
  if (!env) return true;
  // 已保存的值由服务端脱敏；空串表示沿用旧值，只核对键是否保留。
  const matchesEnv = actual =>
    Object.keys(actual || {}).length === Object.keys(env).length &&
    Object.entries(env).every(([key, value]) => {
      if (!Object.prototype.hasOwnProperty.call(actual || {}, key)) return false;
      return !value || actual[key] === value || actual[key] === maskedValue(value);
    });
  return matchesEnv(saved.env) && (saved.desiredEnv == null || matchesEnv(saved.desiredEnv));
}

const Configuration = ({ service, app, release, saving, onSavingChange, onDirtyChange, updateDescription }) => {
  const org = useComputeDetailProjectId();
  const stage = release?.stage;
  const releaseId = release?.id;
  const load = useCallback(
    (org, options) => {
      const target = { org, app: app.name, fn: service.name };
      return releaseId
        ? adminApi.getReleaseFunctionConfig({ ...target, stage, release: releaseId }, options)
        : adminApi.getFunctionConfig(target, options);
    },
    [app.name, service.name, releaseId, stage],
  );
  const request = useDetailRequest(load);
  const config = request.data;
  const loadRoutes = useCallback(
    (org, options) => adminApi.getOrgAppOverview({ org, app: app.name }, options),
    [app.name],
  );
  const routeRequest = useDetailRequest(app.entries !== undefined || app.routesError ? null : loadRoutes);
  const routeDetail = routeRequest.data || app;
  const routeError = routeRequest.error?.message || routeDetail.routesError;
  const routes = (routeDetail.entries || []).flatMap(({ domain, routes }) =>
    (routes || [])
      .filter(route => route.type !== 'STATIC_STORE' && route.name === (service.cloudName || service.name))
      .map(route => ({ ...route, url: entryRouteUrl(domain, route.path, routeDetail.url || app.url) }))
      .filter(route => route.url),
  );
  const variables = Object.entries(config?.desiredEnv ?? config?.env ?? {}).map(([key, value]) => ({
    key,
    value: /^.{2}\*{5}.{4}$/su.test(value) ? value : maskedValue(value),
  }));
  const readOnly = releaseId && (!config?.editable || !app.incarnation);
  const writing = useRef(null);
  useEffect(
    () => () => {
      writing.current?.abort();
      onSavingChange(false);
      onDirtyChange(false);
    },
    [onSavingChange, onDirtyChange],
  );
  const [editing, setEditing] = useState('');
  const [form] = Form.useForm();
  const [error, setError] = useState('');
  const runtime = editing === 'runtime';

  const close = () => {
    setEditing('');
    setError('');
    onDirtyChange(false);
  };

  const edit = section => {
    form.resetFields();
    form.setFieldsValue(
      section === 'runtime'
        ? { description: config.description || '', memorySize: config.memorySize, timeout: config.timeout }
        : { variables: variables.map(({ key }) => ({ key, originalKey: key, value: '' })) },
    );
    setEditing(section);
  };

  const submit = async (body, message) => {
    if (readOnly || writing.current) return;
    const controller = new AbortController();
    writing.current = controller;
    onSavingChange(true);
    const options = {
      silent: true,
      abortController: controller,
      timeout: 110000,
      headers: { 'X-HAP-Compute-Org': org },
    };
    const target = { org, app: app.name, fn: service.name };

    try {
      // 环境变量更新必须携带当前超时，但版本号必须来自开始编辑时的配置。
      if (body.env) body.timeout = (await load(org, options)).timeout;
      const submission = releaseId
        ? adminApi.updateReleaseFunctionConfig(
            { ...target, stage, release: releaseId, body },
            { ...options, headers: { ...options.headers, 'If-Match': JSON.stringify(app.incarnation) } },
          )
        : adminApi.updateFunctionConfig({ ...target, body }, options);
      const result = await waitForTaskIfAdmitted(
        target,
        releaseId ? 'managed.function-config' : 'admin.function-config',
        submission,
        options,
      );
      const saved = result?.admitted ? await load(org, options) : result;
      if (controller.signal.aborted) return;
      if (!matchesUpdate(saved, body)) throw new Error(_l('配置尚未核对一致，请刷新后查看'));
      request.updateData(() => saved);
      if (body.description !== undefined) updateDescription(service.cloudName || service.name, saved.description);
      close();
      alert(message);
    } catch (failure) {
      if (!controller.signal.aborted) alert(failure.message, 2);
    } finally {
      writing.current = null;
      if (!controller.signal.aborted) onSavingChange(false);
    }
  };

  const save = values => {
    if (runtime) {
      const { description, memorySize, timeout } = values;
      const body = { timeout };
      if (description !== (config.description || '')) body.description = description || '';
      if (memorySize !== config.memorySize) body.memorySize = memorySize;
      if (timeout === config.timeout && body.description === undefined && body.memorySize === undefined) return close();
      return submit(body, _l('运行配置已保存'));
    }

    const rows = values.variables || [];
    const env = Object.fromEntries(rows.map(({ key, value }) => [key, value || '']));
    if (Object.keys(env).length !== rows.length) return setError(_l('变量名称重复'));
    if (new Blob(Object.entries(env).flat()).size > 4096) return setError(_l('全部变量总大小上限为 4KB'));
    return submit({ env, envRevision: config.envRevision }, _l('环境变量已保存'));
  };

  const actions = (section, label) =>
    readOnly ? null : editing === section ? (
      <Space>
        <Button type="primary" loading={saving} onClick={() => form.submit()}>
          {_l('保存')}
        </Button>
        <Button disabled={saving} onClick={close}>
          {_l('取消')}
        </Button>
      </Space>
    ) : (
      <Button aria-label={label} disabled={!!editing || saving} onClick={() => edit(section)}>
        {_l('编辑')}
      </Button>
    );

  if (request.loading) return <LoadDiv />;
  if (request.error?.status === 404)
    return <EmptyState description={_l('后端服务不存在，可能已被删除或重新部署后更名')} />;
  const routeSection = (
    <Flex vertical gap={12}>
      <strong>{_l('访问路由')}</strong>
      <span className="textSecondary">
        {_l('以下地址为后端服务的路由前缀，具体接口路径和请求方法由代码定义，直接访问前缀地址可能返回 404。')}
      </span>
      {routeError && <Alert type="error" showIcon title={routeError} />}
      <ListTable
        loading={routeRequest.loading}
        size="small"
        rowKey="url"
        scroll={{ x: 640 }}
        pagination={false}
        columns={[
          {
            title: _l('路由前缀地址'),
            dataIndex: 'url',
            render: url => (
              <Flex align="center" gap={6}>
                <code>{url}</code>
                <CopyButton text={url} label={_l('复制路由前缀地址')} />
              </Flex>
            ),
          },
          { title: _l('路由前缀'), dataIndex: 'path', width: 160 },
          { title: _l('需要登录'), dataIndex: 'auth', width: 110, render: value => (value ? _l('是') : _l('否')) },
        ]}
        dataSource={routes}
        emptyText={_l('暂无访问路由')}
      />
    </Flex>
  );

  if (request.error?.code === 'environment_paused') {
    return (
      <Flex vertical gap={12}>
        <InlineNotice type="warning">{request.error.message}</InlineNotice>
        {routeSection}
      </Flex>
    );
  }

  if (request.error) return <Alert type="error" showIcon title={request.error.message} />;

  return (
    <Form
      form={form}
      component={false}
      disabled={saving}
      onFinish={save}
      onValuesChange={() => {
        setError('');
        onDirtyChange(true);
      }}
    >
      <Flex vertical gap={32}>
        {config.editUnavailable && <Alert type="info" showIcon title={config.editUnavailable} />}
        <Flex vertical gap={16}>
          <Flex align="center" justify="space-between">
            <strong>{_l('基本信息')}</strong>
            {actions('runtime', _l('编辑基本信息和运行配置'))}
          </Flex>
          <Info label={_l('运行环境')}>{service.runtime || '—'}</Info>
          <Info label={_l('状态')}>
            <span>
              <ServiceStatus app={app} status={service.status} />
            </span>
          </Info>
          <Info label={_l('描述')}>
            {runtime ? (
              <Form.Item name="description" style={{ maxWidth: 480, margin: 0 }}>
                <Input.TextArea aria-label={_l('描述')} maxLength={1000} showCount rows={6} />
              </Form.Item>
            ) : (
              config.description || '—'
            )}
          </Info>
          <Info label={_l('调用方式')}>{service.type === 'HTTP' ? _l('HTTP 网关') : 'SDK / API'}</Info>
        </Flex>
        <Flex vertical gap={16}>
          <strong>{_l('运行配置')}</strong>
          <Info label={_l('内存（MB）')} help={_l('函数运行时最大能使用的内存，同时更大内存会提供更大 CPU 规格。')}>
            {runtime ? (
              <Form.Item name="memorySize" style={{ margin: 0 }}>
                <Select
                  aria-label={_l('内存（MB）')}
                  style={inputWidth}
                  options={Array.from(
                    new Set([config.memorySize, ...Array.from({ length: 23 }, (_, i) => (i + 2) * 128)]),
                  )
                    .sort((a, b) => a - b)
                    .map(value => ({ value, label: value + ' MB' }))}
                />
              </Form.Item>
            ) : (
              config.memorySize + ' MB'
            )}
          </Info>
          <Info
            label={_l('超时（秒）')}
            help={_l('函数可运行的最大时长；在运行达到超时后，函数会被自动中断，并暂停子进程、线程等。')}
          >
            {runtime ? (
              <Form.Item
                name="timeout"
                style={{ margin: 0 }}
                rules={[
                  { required: true, type: 'integer', min: 1, max: 900, message: _l('请输入 1 至 900 之间的整数') },
                ]}
              >
                <InputNumber aria-label={_l('超时（秒）')} style={inputWidth} min={1} max={900} />
              </Form.Item>
            ) : (
              _l('%0 秒', config.timeout)
            )}
          </Info>
        </Flex>
        {!readOnly && (
          <Flex vertical gap={16}>
            <strong>{_l('网络配置')}</strong>
            <Info
              label={_l('固定出口 IP')}
              help={_l(
                '开启后，系统访问外部服务时将使用固定的 IP 地址，适用于需要配置 IP 白名单的场景。每天消耗 2 信用点。',
              )}
            >
              {typeof config.fixedEgress === 'boolean' ? (
                <Switch
                  aria-label={_l('固定出口 IP')}
                  style={{ alignSelf: 'flex-start' }}
                  disabled={!!editing || saving}
                  checked={config.fixedEgress}
                  onChange={checked =>
                    checked ? setEditing('network') : submit({ fixedEgress: false }, _l('网络配置已保存'))
                  }
                />
              ) : (
                _l('状态未确认')
              )}
            </Info>
            {config.fixedEgress && config.egressIPs?.length > 0 && (
              <Info label={_l('出口 IP')}>
                {config.egressIPs.map(ip => (
                  <Flex key={ip} align="center" gap={8}>
                    {ip}
                    <CopyButton text={ip} label={_l('复制出口 IP')} />
                  </Flex>
                ))}
              </Info>
            )}
          </Flex>
        )}
        <Flex vertical gap={12}>
          <Flex align="center" justify="space-between">
            <strong>{_l('环境变量')}</strong>
            {actions('env', _l('编辑环境变量'))}
          </Flex>
          <span className="textSecondary">
            {_l('保存后立即应用，并在重新部署后保留。平台保留变量由系统管理；全部变量总大小上限为 4KB')}
          </span>
          {config.envPending && (
            <Alert
              type="info"
              showIcon
              title={_l('应用环境变量包含尚未应用到此函数的变更。保存环境变量或重新部署后生效。')}
            />
          )}
          <Variables editing={editing === 'env'} variables={variables} saving={saving} />
          {error && (
            <span role="alert" className="textError">
              {error}
            </span>
          )}
        </Flex>
        {routeSection}
        {editing === 'network' && (
          <FixedEgressConfirm
            confirmLoading={saving}
            onCancel={() => !saving && close()}
            onOk={() => submit({ fixedEgress: true }, _l('网络配置已保存'))}
          />
        )}
      </Flex>
    </Form>
  );
};

export default Configuration;
