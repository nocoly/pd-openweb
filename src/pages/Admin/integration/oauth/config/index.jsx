import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSetState } from 'react-use';
import { Button, Modal } from 'ming-ui/antd-components';
import openAuthorAjax from 'src/api/openAuthor';
import { SCOPE_LIST } from 'src/pages/Admin/components/ApiScopeList/enum';
import { PERMISSION_ENUM } from 'src/utils/domain/security/permission';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { getMyPermissions, hasPermission } from 'src/utils/services/security/permission';
import ConfigError from './components/ConfigError';
import { ConfigContent } from './components/ConfigLayout';
import { getMemberScopeChanges, normalizeMemberScope } from './memberScope';
import ApiPermissions from './tabs/ApiPermissions';
import AppAccessScope from './tabs/AppAccessScope';
import BaseInfo from './tabs/BaseInfo';
import DevConfig from './tabs/DevConfig';
import UserAccessScope from './tabs/UserAccessScope';

// 表单保留名称、头像等展示信息，真实接口只提交标识和范围变更。
const configApi = {
  ...openAuthorAjax,
  saveAppScope: ({ projectId, scope: { oAuthAppId, status, scopeType, appIds } }) =>
    openAuthorAjax.editAppConfigs({ projectId, oAuthAppId, status, scopeType, appIds }, { silent: true }),
  saveMemberScope: ({ projectId, oAuthAppId, changes }) =>
    openAuthorAjax.updateOAuthMemberScope({ projectId, oAuthAppId, ...changes }, { silent: true }),
};

// 新建沿用现有权限目录，创建成功后以后端返回的详情为准。
function createApp() {
  return {
    id: 'new',
    name: '',
    desc: '',
    icon: null,
    iconUrl: '',
    redirectUris: [],
    ipWhitelist: [],
    scopes: SCOPE_LIST,
    scopeCodes: SCOPE_LIST.flatMap(scope => [scope.code, ...scope.children.map(child => child.code)]),
  };
}

// 抽屉和落地页共用配置状态与操作，外层布局由调用方提供。
export default function AppConfig({
  projectId,
  app,
  entityType = 2,
  onSaved,
  onClose,
  Layout,
  computeOnly = false,
  api = configApi,
}) {
  const isOrganization = entityType === 2;
  // 组织后台展示应用详情，只有手动创建的应用可修改基础信息和开发配置。
  const showDetails = isOrganization && !computeOnly;
  const editable = showDetails && app.sourceType !== 2;
  const defaultTab = editable ? 'baseInfo' : isOrganization ? 'auth' : 'appScope';
  const [
    { detail, appConfig, memberScope, activeTab, loading, failed, saving, regenerating, uploading, revision },
    setState,
  ] = useSetState({
    detail: app.id === 'new' ? createApp() : null,
    appConfig: null,
    memberScope: null,
    activeTab: defaultTab,
    loading: app.id !== 'new',
    failed: false,
    saving: false,
    regenerating: false,
    uploading: false,
    revision: 0,
  });
  const inputRef = useRef(null);
  const formRef = useRef(null);
  const draftRef = useRef(null);
  const requestRef = useRef(null);
  const memberUncertainRef = useRef(false);
  const mountedRef = useRef(false);
  const hasChangesRef = useRef(false);
  const confirmingRef = useRef(false);
  const pendingRef = useRef({ saving: false, regenerating: false, uploading: false });
  const [modal, contextHolder] = Modal.useModal();
  const [appListApi, setAppListApi] = useState(null);

  // Compute 只在进入应用范围时读取组织权限，失败时使用本人已加入的应用。
  useEffect(() => {
    if (!computeOnly || activeTab !== 'appScope' || appListApi) return;

    let active = true;
    getMyPermissions(projectId, false)
      .catch(() => [])
      .then(ids => {
        if (active) {
          setAppListApi(hasPermission(ids, PERMISSION_ENUM.APP_RESOURCE_SERVICE) ? 'getAppsForProject' : 'getMyApp');
        }
      });

    return () => {
      active = false;
    };
  }, [activeTab, appListApi, computeOnly, projectId]);

  // 切换、关闭或重试后作废旧详情请求，避免旧响应重置当前表单。
  const loadDetail = useCallback(
    (id, tab) => {
      const previous = requestRef.current;
      requestRef.current = null;
      previous?.abort?.();
      setState({ loading: true, failed: false });
      const readConfig = !isOrganization || tab === 'appScope';
      const request =
        tab === 'userScope'
          ? api.getOAuthMemberScope({ projectId, oAuthAppId: id })
          : readConfig
            ? api.getAppConfig({ projectId, oAuthAppId: id })
            : api.getOAuthApp({ projectId, oAuthAppId: id });
      requestRef.current = request;
      return request
        .then(result => {
          if (!mountedRef.current || requestRef.current !== request) return;
          if (!result || (computeOnly && tab === 'auth' && !result.app)) {
            setState({ loading: false, failed: computeOnly ? 'notFound' : true });
            return;
          }

          const values =
            tab === 'userScope'
              ? { memberScope: normalizeMemberScope(result) }
              : readConfig
                ? { appConfig: result }
                : { detail: { ...result.app, clientSecret: result.clientSecret } };
          if (tab === 'userScope') memberUncertainRef.current = false;
          hasChangesRef.current = false;
          setState(prev => ({
            ...values,
            loading: false,
            failed: false,
            revision: prev.revision + 1,
          }));
        })
        .catch(() => {
          if (mountedRef.current && requestRef.current === request)
            setState({ loading: false, failed: computeOnly ? 'failed' : true });
        });
    },
    [api, computeOnly, isOrganization, projectId, setState],
  );

  useEffect(() => {
    mountedRef.current = true;
    if (app.oAuthAppId) loadDetail(app.oAuthAppId, defaultTab);
    return () => {
      mountedRef.current = false;
      const request = requestRef.current;
      requestRef.current = null;
      request?.abort?.();
    };
  }, [app.oAuthAppId, defaultTab, loadDetail]);

  // 前三个页签合并完整详情保存，避免遗漏其他页签的集合字段。
  const saveApp = async next => {
    const params = {
      projectId,
      name: next.name,
      description: next.desc || '',
      icon: next.icon ? { bucket: next.icon.bucket, key: next.icon.key } : null,
      redirectUris: next.redirectUris,
      ipWhitelist: next.ipWhitelist,
      scopeCodes: next.scopeCodes,
    };
    const isNew = detail.id === 'new';
    const result = await (isNew
      ? api.createOAuthApp(params, { silent: true })
      : api.editOAuthApp({ ...params, id: detail.id }, { silent: true }));
    if (!mountedRef.current) return;
    if (isNew ? !result : result !== true) {
      alert(_l('保存失败'), 2);
      return;
    }

    const id = isNew ? result : detail.id;
    hasChangesRef.current = false;
    setState(prev => ({
      detail: { ...next, id, icon: params.icon, iconUrl: next.icon?.url || next.iconUrl },
      ...(isNew ? { activeTab: 'devConfig' } : { revision: prev.revision + 1 }),
    }));
    alert(
      isNew
        ? _l('创建成功')
        : activeTab === 'auth'
          ? _l('接口权限保存成功，已授权用户需重新授权后才能使用')
          : _l('保存成功'),
    );
    if (isNew || activeTab === 'baseInfo') onSaved?.();
    // 新建凭据需要读取服务端生成值；普通编辑以提交值更新基准。
    if (isNew) await loadDetail(id, activeTab);
    return true;
  };

  // 应用范围完整保存状态和名单，成功后直接同步列表。
  const saveAppScope = async next => {
    const result = await api.saveAppScope({ projectId, scope: next });
    if (!mountedRef.current) return;
    if (result.resultCode !== 1) {
      alert(_l('保存失败'), 2);
      return;
    }

    hasChangesRef.current = false;
    setState(prev => ({ appConfig: next, revision: prev.revision + 1 }));
    alert(_l('应用范围保存成功'));
    onSaved?.({ oAuthAppId: appConfig.oAuthAppId, scopeType: next.scopeType, appIds: next.appIds });
    return true;
  };

  // 人员范围按差异统一保存，写结果不确定时先重查基准，保留当前草稿。
  const saveMemberScope = async next => {
    if (next.scopeType === 2 && !normalizeMemberScope(next).members.length) {
      alert(_l('指定人员范围不能为空'), 2);
      return;
    }

    const id = detail?.id || app.oAuthAppId;
    let baseline = memberScope;

    if (memberUncertainRef.current) {
      const request = api.getOAuthMemberScope({ projectId, oAuthAppId: id }, { silent: true });
      requestRef.current = request;
      baseline = normalizeMemberScope(await request);
      if (!mountedRef.current || requestRef.current !== request) return;
      memberUncertainRef.current = false;
      setState({ memberScope: baseline });
    }

    const changes = getMemberScopeChanges(baseline, next);

    try {
      const result = await api.saveMemberScope({ projectId, oAuthAppId: id, changes, scope: next });
      if (!mountedRef.current) return;
      if (result !== true) {
        alert(_l('保存失败'), 2);
        return;
      }

      hasChangesRef.current = false;
      setState({ memberScope: next });
      alert(_l('人员范围保存成功'));
      await loadDetail(id, 'userScope');
      return true;
    } catch (error) {
      memberUncertainRef.current = true;
      throw error;
    }
  };

  // 各保存分支共用操作保护、错误提示和状态释放。
  const save = async values => {
    if (Object.values(pendingRef.current).some(Boolean)) return;
    if (computeOnly && detail?.sourceType !== 2) return;
    const isScope = activeTab === 'appScope';
    const isMember = activeTab === 'userScope';
    if (isMember || activeTab === 'auth' ? !isOrganization : !isScope && !editable) return;
    const next = { ...(isMember ? memberScope : isScope ? appConfig : detail), ...values };

    if (isScope && next.scopeType === 2 && !next.appIds.length) {
      alert(_l('指定应用范围不能为空'), 2);
      return;
    }

    // Compute 的图标由来源维护，可为空；上传校验只针对手动应用。
    if (editable && !isScope && !isMember && !next.icon?.key) {
      alert(_l('请上传图标'), 2);
      return;
    }

    pendingRef.current.saving = true;
    setState({ saving: true });
    try {
      if (isScope) return await saveAppScope(next);
      if (isMember) return await saveMemberScope(next);
      return await saveApp(next);
    } catch (error) {
      if (mountedRef.current) {
        if (error.message === 'MEMBER_SCOPE_LIMIT') {
          alert(_l('单次添加、移除的范围对象分别不能超过1000个，请分批保存'), 2);
        } else if (error.message === 'INVALID_MEMBER_SCOPE') {
          alert(_l('人员范围中存在无效对象，请检查后重试'), 2);
        } else {
          alertIfNotUnauthorized(error, error?.errorMessage || _l('保存失败'), 2);
        }
      }
    } finally {
      pendingRef.current.saving = false;
      if (mountedRef.current) setState({ saving: false });
    }
  };

  // 重置密钥立即生效，单独更新凭据，不能重载详情而丢失当前开发配置输入。
  const regenerate = () => {
    if (!editable || Object.values(pendingRef.current).some(Boolean)) return;
    pendingRef.current.regenerating = true;
    setState({ regenerating: true });
    return api
      .refreshOAuthAppSecret({ projectId, oAuthAppId: detail.id }, { silent: true })
      .then(clientSecret => {
        if (!mountedRef.current) return;
        if (!clientSecret) {
          alert(_l('密钥重新生成失败'), 2);
          return;
        }

        setState(prev => ({ detail: { ...prev.detail, clientSecret } }));
        alert(_l('密钥已重新生成'));
      })
      .catch(error => {
        if (mountedRef.current) alertIfNotUnauthorized(error, error?.errorMessage || _l('密钥重新生成失败'), 2);
      })
      .finally(() => {
        pendingRef.current.regenerating = false;
        if (mountedRef.current) setState({ regenerating: false });
      });
  };

  // 确认框关闭后校验当前表单，只有保存成功才继续切换或关闭。
  const saveAndLeave = async action => {
    let values;

    if (activeTab === 'auth' || activeTab === 'appScope' || activeTab === 'userScope') {
      values = draftRef.current;
    } else {
      const form = formRef.current;

      try {
        values = await form.validateFields();
      } catch (error) {
        if (error.errorFields?.length) form.scrollToField(error.errorFields[0].name, { focus: true });
        return;
      }
    }

    if ((await save(values)) === true && mountedRef.current) action();
  };

  // 只处理当前页签的未保存内容，保存或上传中保持抽屉和页签不变。
  const leave = action => {
    if (Object.values(pendingRef.current).some(Boolean) || confirmingRef.current) return;
    if (!hasChangesRef.current) {
      action();
      return;
    }

    confirmingRef.current = true;
    const confirmation = modal.confirm({
      width: 480,
      title:
        activeTab === 'baseInfo'
          ? _l('是否保存基础信息的修改？')
          : activeTab === 'devConfig'
            ? _l('是否保存开发配置的修改？')
            : activeTab === 'auth'
              ? _l('是否保存接口权限的修改？')
              : activeTab === 'appScope'
                ? _l('是否保存应用范围的修改？')
                : _l('是否保存人员范围的修改？'),
      content: _l('当前有尚未保存的更改，你在离开页面前是否需要保存这些更改？'),
      okText: _l('是'),
      okButtonProps: { style: { minWidth: 96 } },
      closable: true,
      onOk: () => {
        saveAndLeave(action);
      },
      footer: (_, { OkBtn }) => (
        <>
          <Button
            type="text"
            className="textTertiary"
            style={{ minWidth: 96 }}
            onClick={() => {
              hasChangesRef.current = false;
              confirmation.destroy();
              action();
            }}
          >
            {_l('放弃修改')}
          </Button>
          <OkBtn />
        </>
      ),
      afterClose: () => {
        confirmingRef.current = false;
      },
    });
  };

  const busy = saving || regenerating || uploading;
  const invalidApp = computeOnly && detail && detail.sourceType !== 2;
  return (
    <Layout
      appName={computeOnly ? detail?.sourceName : detail?.name}
      tabs={[
        ...(showDetails
          ? [
              { key: 'baseInfo', label: _l('基础信息') },
              { key: 'devConfig', label: _l('开发配置') },
            ]
          : []),
        { key: 'auth', label: _l('接口权限') },
        { key: 'appScope', label: _l('应用范围') },
        ...(entityType === 2 ? [{ key: 'userScope', label: _l('人员范围') }] : []),
      ]
        .filter(item => !invalidApp && (detail?.id !== 'new' || item.key === 'baseInfo'))
        .map(item => ({ ...item, disabled: item.disabled || busy || (computeOnly && detail?.sourceType !== 2) }))}
      activeTab={activeTab}
      onTabChange={tab => {
        if (computeOnly && detail?.sourceType !== 2) return;
        if (tab !== activeTab)
          leave(() => {
            setState(prev => ({ activeTab: tab, revision: prev.revision + 1 }));
            if (tab === 'userScope' || (tab === 'appScope' || !isOrganization ? !appConfig : !detail)) {
              loadDetail(detail?.id || app.oAuthAppId, tab);
            } else {
              // 切回已加载页面也需作废在途查询，防止旧响应覆盖当前页面。
              const request = requestRef.current;
              requestRef.current = null;
              request?.abort?.();
              setState({ loading: false, failed: false });
            }
          });
      }}
      loading={loading}
      contextHolder={contextHolder}
      onClose={() => leave(onClose)}
      afterOpenChange={open => {
        if (open) inputRef.current?.focus({ cursor: 'end' });
      }}
    >
      {invalidApp ? (
        <ConfigContent align="center" justify="center">
          <ConfigError status="invalidSource" />
        </ConfigContent>
      ) : failed ? (
        <ConfigContent align="center" justify="center" gap={20}>
          {computeOnly ? (
            <ConfigError status={failed} onRetry={() => loadDetail(detail?.id || app.oAuthAppId, activeTab)} />
          ) : (
            <>
              <div>{_l('加载失败')}</div>
              <Button onClick={() => loadDetail(detail?.id || app.oAuthAppId, activeTab)}>{_l('重试')}</Button>
            </>
          )}
        </ConfigContent>
      ) : (
        <React.Fragment key={`${activeTab}:${revision}`}>
          {activeTab === 'baseInfo' && detail && (
            <BaseInfo
              app={detail}
              readOnly={!editable}
              onSave={save}
              inputRef={inputRef}
              formRef={formRef}
              saving={saving}
              uploading={uploading}
              onHasChangesChange={hasChanges => {
                hasChangesRef.current = hasChanges;
              }}
              onUploadingChange={value => {
                pendingRef.current.uploading = value;
                setState({ uploading: value });
              }}
            />
          )}
          {activeTab === 'devConfig' && detail && (
            <DevConfig
              app={detail}
              readOnly={!editable}
              formRef={formRef}
              onSave={save}
              onRegenerate={regenerate}
              saving={saving}
              regenerating={regenerating}
              onHasChangesChange={hasChanges => {
                hasChangesRef.current = hasChanges;
              }}
            />
          )}
          {activeTab === 'auth' && (isOrganization ? detail : appConfig) && (
            <ApiPermissions
              app={isOrganization ? detail : appConfig}
              readOnly={!isOrganization}
              onSave={save}
              saving={saving}
              onHasChangesChange={(hasChanges, codes) => {
                hasChangesRef.current = hasChanges;
                draftRef.current = { scopeCodes: codes };
              }}
            />
          )}
          {activeTab === 'appScope' && appConfig && (
            <AppAccessScope
              projectId={projectId}
              app={appConfig}
              appListApi={computeOnly ? appListApi : undefined}
              saving={saving}
              onSave={save}
              onHasChangesChange={(hasChanges, values) => {
                hasChangesRef.current = hasChanges;
                draftRef.current = values;
              }}
            />
          )}
          {activeTab === 'userScope' && memberScope && (
            <UserAccessScope
              projectId={projectId}
              app={memberScope}
              saving={saving}
              onSave={save}
              onHasChangesChange={(hasChanges, values) => {
                hasChangesRef.current = hasChanges;
                draftRef.current = values;
              }}
            />
          )}
        </React.Fragment>
      )}
    </Layout>
  );
}
