import React, { lazy, Suspense, useState } from 'react';
import styled from 'styled-components';
import { v4 as uuid } from 'uuid';
import { Icon } from 'ming-ui';
import { Button, Dropdown, Flex, Modal, Switch, Tooltip } from 'ming-ui/antd-components';
import adminApi from '../../../api/admin';
import DrawerLayout from 'src/pages/Admin/integration/oauth/config/components/DrawerLayout';
import { getAuthProviders } from '../../../core/config';
import InlineNotice from '../../components/InlineNotice';
import { sourceIcon, upsertSource } from '../authConfig';
import SourceDialog from '../SourceDialog';
import SourcePickerDialog from '../SourcePickerDialog';

const AppConfig = lazy(() => import('src/pages/Admin/integration/oauth/config'));
const SOURCE_DRAG_TYPE = 'application/x-compute-source';

const SourceRow = styled(Flex)`
  min-height: 60px;
  border-bottom: 1px solid var(--color-border-secondary);
  &:hover {
    background: var(--color-background-hover);
  }
  &[data-drag-target] {
    position: relative;
    background: var(--color-background-secondary);
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 1;
      border: 2px solid var(--color-primary);
      pointer-events: none;
    }
  }
  .dragHandle {
    flex: 0 0 32px;
    height: 52px;
    padding: 0;
    color: var(--color-text-tertiary);
    cursor: grab;
    &:active {
      cursor: grabbing;
    }
  }
  .sourceLogo {
    flex: none;
    width: 36px;
    height: 36px;
    border-radius: 6px;
    background: var(--color-primary-transparent-light);
    &:first-child {
      margin-inline-start: 44px;
    }
  }
`;

const Sources = ({
  auth,
  enabledCount,
  projectId,
  saving,
  submit,
  onSourcesChange,
  binding,
  canEnableMingdao,
  onReadBinding,
  onOpenNetwork,
}) => {
  const [choosing, setChoosing] = useState(false);
  const [editing, setEditing] = useState(null);
  const [dragTarget, setDragTarget] = useState(null);
  const [oauthOpen, setOAuthOpen] = useState(false);
  const oauthAppId = auth.managedOAuth?.appId;
  const [modal, contextHolder] = Modal.useModal();
  const providers = getAuthProviders();
  const { sources } = auth;
  const unconfigured = !sources.some(s => s.provider === 'mingdao');
  const rows = unconfigured ? [{ provider: 'mingdao' }, ...sources] : sources;

  const getProvider = ({ provider, defaultIcon }) => {
    const item = providers[provider] || { name: provider };
    if (provider !== 'mingdao' || typeof defaultIcon !== 'string') return item;
    const logo = sourceIcon(defaultIcon.trim(), auth.siteUrl);
    return logo ? { ...item, logo } : item;
  };

  const save = (source, message) => {
    const { id, provider, name, description, config, enabled } = source;
    return submit(
      adminApi.saveAuthProviderConfig,
      { id, body: { id, provider, name, description, enabled, config } },
      {
        kind: 'admin.self-auth-config',
        message,
        onSuccess: async (target, options) => {
          const { secret, ...publicConfig } = config || {};
          const saved = { ...source, config: publicConfig, hasSecret: Boolean(secret || source.hasSecret) };
          const putRow = row => onSourcesChange(current => upsertSource(current, row));
          putRow(saved);
          // 上传的图标由服务端转为资源路径，后续编辑使用该路径。
          if (publicConfig.icon?.startsWith('data:')) {
            const row = await adminApi.getAuthProviderConfig({ ...target, id }, options).catch(() => null);

            if (row?.configured && row.id === id && !options.abortController.signal.aborted) {
              putRow({ defaultIcon: source.defaultIcon, ...row });
            }
          }
        },
      },
    );
  };

  const move = (from, to) => {
    const index = sources.findIndex(s => s.id === from);
    const target = sources.findIndex(s => s.id === to);
    if (index < 0 || target < 0 || index === target) return;
    const next = sources.slice();
    next.splice(target, 0, ...next.splice(index, 1));
    submit(
      adminApi.setAuthProviderOrder,
      { body: { ids: next.map(row => row.id) } },
      {
        kind: 'admin.self-auth-order',
        message: _l('排序已保存'),
        onSuccess: () => onSourcesChange(() => next.map((row, sortOrder) => ({ ...row, sortOrder }))),
      },
    );
  };

  return (
    <Flex vertical gap={16}>
      {contextHolder}
      <Flex justify="space-between" align="center">
        <Flex vertical gap={6}>
          <strong className="Font17">{_l('登录方式')}</strong>
          <span className="textSecondary">{_l('访客可任选一种已启用的方式登录')}</span>
        </Flex>
        <Button type="primary" disabled={saving} icon={<Icon icon="add" />} onClick={() => setChoosing(true)}>
          {_l('添加')}
        </Button>
      </Flex>
      {auth.mode === 'public' && enabledCount > 0 && (
        <InlineNotice>{_l('当前为公开访问，已配置的登录方式暂不生效')}</InlineNotice>
      )}
      <div>
        {rows.map(source => {
          const { id, provider, enabled } = source;
          const item = getProvider(source);
          const name = source.name || item.name;
          const logo = sourceIcon(source.config?.icon, auth.siteUrl) || item.logo;
          const last = enabled && enabledCount === 1 && auth.mode === 'required';
          const protectedTip = last ? _l('登录访问至少需要一种已启用的登录方式') : undefined;
          return (
            <SourceRow
              key={id || provider}
              align="center"
              gap={12}
              data-drag-target={id === dragTarget || undefined}
              onDragOver={e => {
                if (!id || !e.dataTransfer.types.includes(SOURCE_DRAG_TYPE)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setDragTarget(id);
              }}
              onDragLeave={e => {
                if (!e.currentTarget.contains(e.relatedTarget)) setDragTarget(null);
              }}
              onDrop={e => {
                if (!id || !e.dataTransfer.types.includes(SOURCE_DRAG_TYPE)) return;
                e.preventDefault();
                setDragTarget(null);
                move(e.dataTransfer.getData(SOURCE_DRAG_TYPE), id);
              }}
            >
              {id && (
                <Button
                  type="text"
                  size="small"
                  className="dragHandle"
                  disabled={saving}
                  draggable={!saving}
                  aria-label={_l('调整%0顺序', name)}
                  icon={<Icon icon="drag_indicator" />}
                  onDragStart={e => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData(SOURCE_DRAG_TYPE, id);
                    e.dataTransfer.setDragImage(e.currentTarget.parentElement, 30, 30);
                    setDragTarget(id);
                  }}
                  onDragEnd={() => setDragTarget(null)}
                  onKeyDown={e => {
                    const delta = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];

                    if (delta) {
                      e.preventDefault();
                      move(id, sources[sources.indexOf(source) + delta]?.id);
                    }
                  }}
                />
              )}
              <Flex className="sourceLogo" align="center" justify="center">
                {logo ? (
                  <img alt="" draggable={false} src={logo} width={24} height={24} />
                ) : (
                  <Icon className="Font24" icon={item.icon} style={{ color: item.color }} />
                )}
              </Flex>
              <Flex vertical flex={1} className="minWidth0">
                <strong className="ellipsis">{name}</strong>
                {source.description && (
                  <span className="textSecondary ellipsis" title={source.description}>
                    {source.description}
                  </span>
                )}
              </Flex>
              {provider === 'mingdao' && (id || oauthAppId) && (
                <Button
                  type="link"
                  disabled={!projectId || (!oauthAppId && saving)}
                  onClick={() => {
                    if (oauthAppId) setOAuthOpen(true);
                    else onReadBinding(id, () => setOAuthOpen(true));
                  }}
                >
                  {_l('登录与访问设置')}
                </Button>
              )}
              <span className="textSecondary">
                {provider === 'mingdao' && binding.error
                  ? binding.error.message
                  : !id
                    ? binding.loading
                      ? _l('已启用')
                      : _l('未配置')
                    : enabled
                      ? _l('已启用')
                      : _l('未启用')}
              </span>
              {id ? (
                <>
                  <Tooltip title={protectedTip}>
                    <span>
                      <Switch
                        checked={enabled}
                        disabled={last || saving || typeof enabled !== 'boolean'}
                        aria-label={name}
                        onChange={checked =>
                          save({ ...source, enabled: checked }, checked ? _l('已启用') : _l('已停用'))
                        }
                      />
                    </span>
                  </Tooltip>
                  <Dropdown
                    trigger={['click']}
                    menu={{
                      items: [
                        {
                          key: 'edit',
                          disabled: saving || typeof enabled !== 'boolean' || !providers[provider],
                          label: _l('设置'),
                          onClick: () => setEditing(source),
                        },
                        ...(provider === 'mingdao'
                          ? []
                          : [
                              {
                                key: 'delete',
                                label: _l('删除'),
                                disabled: last || saving,
                                danger: true,
                                onClick: () =>
                                  modal.confirm({
                                    title: _l('删除登录源？'),
                                    content: name,
                                    okText: _l('删除'),
                                    cancelText: _l('取消'),
                                    okButtonProps: { danger: true },
                                    onOk: () =>
                                      submit(
                                        adminApi.deleteAuthProvider,
                                        { id },
                                        {
                                          kind: 'admin.self-auth-delete',
                                          message: _l('已删除'),
                                          onSuccess: () =>
                                            onSourcesChange(current => current.filter(item => item.id !== id)),
                                        },
                                      ),
                                  }),
                              },
                            ]),
                      ],
                    }}
                  >
                    <Button
                      type="text"
                      size="small"
                      aria-label={_l('%0 更多操作', name)}
                      icon={<Icon icon="more_horiz" className="Font20" />}
                    />
                  </Dropdown>
                </>
              ) : (
                <Button
                  loading={binding.loading}
                  disabled={!canEnableMingdao || saving}
                  onClick={
                    binding.error
                      ? () => onReadBinding()
                      : () =>
                          submit(
                            adminApi.enableMingdaoOrgLogin,
                            {},
                            {
                              kind: 'admin.self-auth-mingdao-enable',
                              match: true,
                              message: _l('已启用'),
                              onSuccess: () => onReadBinding(),
                            },
                          )
                  }
                >
                  {binding.error ? _l('重新读取') : _l('启用')}
                </Button>
              )}
            </SourceRow>
          );
        })}
      </div>
      {choosing && (
        <SourcePickerDialog
          providers={providers}
          onCancel={() => setChoosing(false)}
          onSelect={provider => {
            setChoosing(false);
            setEditing({ id: uuid(), provider, enabled: false });
          }}
        />
      )}
      {oauthOpen && oauthAppId && (
        <Suspense fallback={null}>
          <AppConfig
            computeOnly
            Layout={DrawerLayout}
            projectId={projectId}
            app={{ oAuthAppId: oauthAppId, sourceType: 2 }}
            onClose={() => setOAuthOpen(false)}
          />
        </Suspense>
      )}
      {editing && (
        <SourceDialog
          saving={saving}
          source={editing}
          provider={getProvider(editing)}
          auth={auth}
          onOpenNetwork={onOpenNetwork}
          onCancel={() => setEditing(null)}
          onSave={async source => {
            const ok = await save(source, _l('配置已保存'));
            if (ok) setEditing(null);
            return ok;
          }}
        />
      )}
    </Flex>
  );
};

export default Sources;
