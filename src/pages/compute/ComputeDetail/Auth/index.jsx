import React, { useCallback, useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import { Alert, Button, Col, Flex, Modal, Radio, Row, Space, Spin, Switch } from 'ming-ui/antd-components';
import adminApi from '../../api/admin';
import appsApi from '../../api/apps';
import { copyTextToClipboard } from 'src/utils/platform/browser/clipboard';
import CopyButton from '../../components/CopyButton';
import EmptyState from '../../components/EmptyState';
import StatusTag from '../../components/StatusTag';
import { useComputeCapabilities } from '../../core/ComputeCapabilities';
import { waitForTaskIfAdmitted } from '../../core/waitForTask';
import DetailPage from '../components/DetailPage';
import FixedEgressConfirm from '../components/FixedEgressConfirm';
import { useComputeDetailProjectId } from '../core/projectContext';
import useDetailRequest from '../core/useDetailRequest';
import { accessMode, callbackAddresses, initializationState, upsertSource } from './authConfig';
import Sources from './Sources';

const AccessOption = styled(Radio)`
  width: 100%;
  min-height: 88px;
  align-items: flex-start;
  padding: 14px 16px;
  border: 1px solid var(${({ $selected }) => ($selected ? '--color-primary' : '--color-border-primary')});
  border-radius: 6px;
  background: var(
    ${({ $selected, disabled }) =>
      $selected
        ? '--color-primary-transparent-light'
        : disabled
          ? '--color-background-tertiary'
          : '--color-background-card'}
  );
`;

const AuthSettings = ({ app, updateApp, projectId, initialized }) => {
  const [network, setNetwork] = useState('');
  const [policyRevision, setPolicyRevision] = useState(0);
  const [networkRevision, setNetworkRevision] = useState(0);
  const [bindingRequest, setBindingRequest] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const writing = useRef(null);
  useEffect(() => () => writing.current?.abort(), []);
  const loadPolicy = useCallback(
    async (org, options) => {
      const data = await adminApi.listAuthProviders({ org, app: app.name }, options);
      if (!Array.isArray(data?.providers)) throw new Error(_l('登录方式列表无效'));
      return data;
    },
    [app.name],
  );
  const { capabilities, isLocal } = useComputeCapabilities();
  const fixedEgressDisabled = isLocal && capabilities?.fixedEgress === false;
  const loadNetwork = useCallback(
    (org, options) => adminApi.getAuthFunctionFixedEgress({ org, app: app.name }, options),
    [app.name],
  );
  const policyTask = ['managed.access', 'admin.self-auth-access', 'admin.self-auth-mingdao-enable'].includes(
    app.task?.kind,
  )
    ? app.task
    : undefined;
  const policy = useDetailRequest(initialized ? loadPolicy : null, {
    revision: `${policyRevision}:${policyTask?.id || ''}:${policyTask?.state || ''}`,
  });
  const canLoadNetwork = initialized && (!isLocal || (capabilities && !fixedEgressDisabled));
  const egress = useDetailRequest(canLoadNetwork ? loadNetwork : null, {
    revision: networkRevision,
  });
  const updatePolicy = policy.updateData;
  const loadBinding = useCallback(
    async (org, options) => {
      const target = { org, app: app.name };
      const { managedOAuth } = await appsApi.getAppDetails(target, options);
      if (options.abortController.signal.aborted) return;
      if (
        !managedOAuth?.sourceId ||
        !managedOAuth.appId ||
        (bindingRequest.id && bindingRequest.id !== managedOAuth.sourceId)
      )
        throw new Error(_l('无法读取明道云登录绑定信息'));
      if (!bindingRequest.id) {
        const source = await adminApi.getAuthProviderConfig({ ...target, id: managedOAuth.sourceId }, options);
        if (options.abortController.signal.aborted) return;
        if (!source?.configured || source.id !== managedOAuth.sourceId) throw new Error(_l('无法读取明道云登录配置'));
        updatePolicy(data => ({ ...data, providers: upsertSource(data.providers, source) }));
      }

      updateApp(data => ({ ...data, managedOAuth }));
      bindingRequest.onReady?.();
      setBindingRequest(null);
    },
    [app.name, bindingRequest, updateApp, updatePolicy],
  );
  const binding = useDetailRequest(bindingRequest && updatePolicy ? loadBinding : null);

  const saving = pendingAction !== null || binding.loading;
  const refreshPolicy = () => setPolicyRevision(value => value + 1);
  const refreshNetwork = () => setNetworkRevision(value => value + 1);
  const auth = {
    mode: initialized ? policy.data && accessMode(app, policy.data) : 'public',
    sources: policy.data?.providers || [],
    managedOAuth: app.managedOAuth,
    callbacks: callbackAddresses(app.url, policy.data?.callbackURLs),
    siteUrl: policy.data?.callbackURLs?.production || app.url,
    hideFixedEgress: fixedEgressDisabled || (isLocal && egress.data?.supported === false),
    fixedEgress: egress.data?.fixedEgress,
    egressIp: egress.data?.egressIPs?.join(', '),
  };
  const canSetMode = Boolean(policy.data?.accessEditable && app.incarnation && !policyTask && !saving);
  const canSetNetwork = Boolean(
    !auth.hideFixedEgress && app.incarnation && typeof auth.fixedEgress === 'boolean' && !saving,
  );

  const submit = async (method, args, { kind, match, message, onSuccess, action = 'submit' } = {}) => {
    if (writing.current) return false;
    const abortController = new AbortController();
    writing.current = abortController;
    setPendingAction(action);
    const target = { org: projectId, app: app.name };
    const options = { silent: true, abortController, headers: { 'X-HAP-Compute-Org': projectId } };

    try {
      const submission = method(
        { ...target, ...args },
        match ? { ...options, headers: { ...options.headers, 'If-Match': JSON.stringify(app.incarnation) } } : options,
      );
      const result = await waitForTaskIfAdmitted(target, kind, submission, options);

      if (
        !result?.admitted &&
        (typeof args.body?.auth === 'boolean' ? result?.auth !== args.body.auth : result?.ok !== true)
      ) {
        throw new Error(_l('操作响应异常，请刷新后核对'));
      }

      if (abortController.signal.aborted) return false;
      await onSuccess(target, options);
      if (abortController.signal.aborted) return false;
      if (message) alert(message);
      return true;
    } catch (error) {
      if (!abortController.signal.aborted) alert(error.message, 2);
      return false;
    } finally {
      writing.current = null;
      if (!abortController.signal.aborted) setPendingAction(null);
    }
  };

  const changeMode = mode =>
    submit(
      adminApi.setAppAccessMode,
      { body: { auth: mode === 'required' } },
      {
        kind: app.managed || app.versioned ? 'managed.access' : 'admin.self-auth-access',
        action: mode,
        match: true,
        onSuccess: () => policy.updateData(data => ({ ...data, accessMode: mode })),
        message: policy.data?.accessPendingPublication
          ? _l('访问方式已保存，首次正式发布时生效')
          : _l('访问方式已生效'),
      },
    );
  const setFixedEgress = enabled =>
    canSetNetwork &&
    submit(
      adminApi.setAuthFunctionFixedEgress,
      { body: { fixedEgress: enabled } },
      { kind: 'admin.self-auth-fixed-egress', match: true, onSuccess: refreshNetwork, message: _l('配置已保存') },
    );
  const showNetwork = () => setNetwork(auth.fixedEgress ? 'detail' : 'confirm');
  const networkSwitch = size => (
    <Switch
      size={size}
      aria-label={_l('固定出口 IP')}
      disabled={!canSetNetwork}
      checked={auth.fixedEgress}
      onChange={checked => (checked ? setNetwork('confirm') : setFixedEgress(false))}
    />
  );
  const enabledCount = auth.sources.filter(source => source.enabled).length;

  const copyInstruction = async () => {
    const text = [
      _l('请为 Compute「%0」初始化认证服务。', app.displayName || app.name),
      md.global.Config?.ComputeWebUrl && _l('服务地址：%0', md.global.Config.ComputeWebUrl),
      _l('目标组织 ID：%0', projectId),
      _l('Compute 标识：%0', app.name),
      _l(
        '执行前请核对 CLI 当前环境、服务地址、组织和 Compute 标识。确认没有进行中或结果未确认的初始化后，再执行初始化。',
      ),
    ]
      .filter(Boolean)
      .join('\n');
    if (await copyTextToClipboard(text)) alert(_l('已复制'));
    else alert(_l('复制失败，请重试'), 2);
  };

  return (
    <>
      <Flex vertical gap={36}>
        <Flex vertical gap={16}>
          <Flex justify="space-between" align="center">
            <strong className="Font17">{_l('访问方式')}</strong>
            {!auth.hideFixedEgress && (
              <Space>
                <Button type="text" size="small" disabled={!canSetNetwork} onClick={showNetwork}>
                  {_l('固定出口 IP')}
                </Button>
                {networkSwitch('small')}
              </Space>
            )}
          </Flex>
          <Radio.Group aria-label={_l('访问方式')} value={auth.mode} onChange={e => changeMode(e.target.value)}>
            <Row gutter={[14, 12]}>
              {[
                ['public', _l('公开访问'), _l('任何人都可直接访问，无需登录')],
                ['required', _l('登录访问'), initialized ? _l('至少开启一种登录方式') : _l('需先初始化认证服务')],
              ].map(([mode, title, help]) => (
                <Col xs={24} sm={12} key={mode}>
                  <AccessOption
                    value={mode}
                    $selected={auth.mode === mode}
                    onClick={() => {
                      if (
                        canSetMode &&
                        !policy.data.accessMode &&
                        auth.mode === mode &&
                        (mode === 'public' || enabledCount)
                      )
                        changeMode(mode);
                    }}
                    disabled={!canSetMode || (mode === 'required' && !enabledCount)}
                  >
                    <Flex vertical gap={6}>
                      <Space>
                        <strong className="Font15">{title}</strong>
                        {auth.mode === mode && (
                          <StatusTag tone="processing">
                            {policy.data?.accessMode && policy.data.accessPendingPublication
                              ? _l('已保存')
                              : _l('当前生效')}
                          </StatusTag>
                        )}
                      </Space>
                      <Flex align="center" gap={6}>
                        {pendingAction === mode && <Spin size="small" />}
                        <span className="textSecondary">{help}</span>
                      </Flex>
                    </Flex>
                  </AccessOption>
                </Col>
              ))}
            </Row>
          </Radio.Group>
          {initialized && policy.data && !auth.mode && (
            <span className="textSecondary">{_l('当前没有统一的访问方式，请核对发布阶段的配置。')}</span>
          )}
        </Flex>
        {egress.error && (
          <Alert
            type="error"
            showIcon
            title={egress.error.message}
            action={
              <Button size="small" onClick={refreshNetwork}>
                {_l('刷新')}
              </Button>
            }
          />
        )}
        {policy.error ? (
          <Alert
            type="error"
            showIcon
            title={policy.error.message}
            action={
              <Button size="small" onClick={refreshPolicy}>
                {_l('刷新')}
              </Button>
            }
          />
        ) : policy.loading ? (
          <LoadDiv />
        ) : initialized ? (
          <Sources
            auth={auth}
            enabledCount={enabledCount}
            projectId={projectId}
            saving={saving}
            submit={submit}
            onSourcesChange={update => policy.updateData(data => ({ ...data, providers: update(data.providers) }))}
            canEnableMingdao={Boolean(app.incarnation) && app.task?.kind !== 'admin.self-auth-mingdao-enable'}
            binding={binding}
            onReadBinding={(id, onReady) => setBindingRequest({ id, onReady })}
            onOpenNetwork={canSetNetwork ? () => setNetwork('guideConfirm') : undefined}
          />
        ) : (
          <Flex vertical align="center" gap={12}>
            <strong>{_l('认证服务尚未初始化')}</strong>
            <span className="textSecondary">
              {projectId
                ? _l('将指令发送给 AI 开发工具，完成登录认证初始化。')
                : _l('暂时无法生成初始化指令，请刷新页面后重试。')}
            </span>
            <Button type="primary" disabled={!projectId} onClick={copyInstruction}>
              {_l('复制指令')}
            </Button>
          </Flex>
        )}
      </Flex>
      {!auth.hideFixedEgress && (network === 'confirm' || network === 'guideConfirm') && (
        <FixedEgressConfirm
          zIndex={1300}
          confirmLoading={saving}
          onCancel={() => !saving && setNetwork('')}
          onOk={async () => {
            if (await setFixedEgress(true)) setNetwork(network === 'guideConfirm' ? '' : 'detail');
          }}
        />
      )}
      {!auth.hideFixedEgress && network === 'detail' && (
        <Modal open zIndex={1300} title={_l('固定出口 IP')} footer={null} onCancel={() => setNetwork('')}>
          <Flex vertical gap={16}>
            <Flex align="start" gap={16}>
              <span className="textSecondary">
                {_l('开启后，认证服务使用固定 IP 地址访问身份源，可将该 IP 加入身份源的白名单。每天消耗 2 信用点。')}
              </span>
              {networkSwitch()}
            </Flex>
            {auth.fixedEgress && (
              <Space>
                {_l('出口 IP')}
                {auth.egressIp}
                <CopyButton text={auth.egressIp} label={_l('复制出口 IP')} />
              </Space>
            )}
          </Flex>
        </Modal>
      )}
    </>
  );
};

const Auth = ({ app, updateApp, canManage, checkingAccess, reloadApp }) => {
  const projectId = useComputeDetailProjectId();
  const state = initializationState(app);
  return (
    <DetailPage title={_l('身份认证')} description={_l('设置网站访问规则和登录方式')}>
      {checkingAccess && !canManage ? (
        <LoadDiv />
      ) : !canManage ? (
        <EmptyState description={_l('无权查看身份认证')} />
      ) : ['ready', 'not_initialized'].includes(state) ? (
        <AuthSettings
          updateApp={updateApp}
          key={app.incarnation || app.name}
          projectId={projectId}
          app={app}
          initialized={state === 'ready'}
        />
      ) : (
        <Alert
          showIcon
          type={state === 'initializing' ? 'info' : 'warning'}
          title={
            state === 'initializing'
              ? _l('认证服务正在初始化')
              : state === 'unconfirmed'
                ? _l('认证服务初始化结果尚未确认')
                : _l('无法读取认证服务初始化状态')
          }
          action={
            <Button size="small" onClick={reloadApp}>
              {_l('刷新')}
            </Button>
          }
        />
      )}
    </DetailPage>
  );
};

export default Auth;
