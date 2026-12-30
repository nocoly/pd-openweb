import React, { useEffect, useRef } from 'react';
import { useSetState } from 'react-use';
import { Flex, Modal } from 'ming-ui/antd-components';
import openAuthorAjax from 'src/api/openAuthor';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import AppConfig from '../config';
import DrawerLayout from '../config/components/DrawerLayout';
import AppDescription from '../list/AppDescription.style';
import AppList from '../list/AppList';
import useOAuthApps from '../list/useOAuthApps';

export default function OrganizationApps({ projectId, refreshRef }) {
  const { dataSource, keyword, sourceType, loading, failed, onSearch, onSourceChange, reload, updateApp } =
    useOAuthApps(projectId, 2, refreshRef);
  const [{ currentApp, pendingIds }, setState] = useSetState({ currentApp: null, pendingIds: [] });
  const pendingRef = useRef(new Set());
  const mountedRef = useRef(false);
  const [modal, contextHolder] = Modal.useModal();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // 组织启停修改应用本身，删除仅限手动来源；成功后重新查询服务端合成状态。
  const changeApp = (app, remove, status) => {
    const { oAuthAppId } = app;
    if (pendingRef.current.has(oAuthAppId) || (remove && app.sourceType === 2)) return;
    if (!remove && app.status === status) return;

    pendingRef.current.add(oAuthAppId);
    setState({ pendingIds: [...pendingRef.current] });
    const request = remove
      ? openAuthorAjax.removeOAuthApp({ projectId, oAuthAppId }, { silent: true })
      : openAuthorAjax.changeOAuthAppStatus({ projectId, oAuthAppId, enabled: status === 1 }, { silent: true });

    return request
      .then(success => {
        if (!mountedRef.current) return;
        if (success !== true) {
          alert(_l('操作失败'), 2);
          return;
        }

        alert(remove ? _l('删除成功') : status ? _l('已开启，允许用户授权使用') : _l('已停用，应用已无法操作用户数据'));
        return reload();
      })
      .catch(error => {
        if (mountedRef.current) alertIfNotUnauthorized(error, error?.errorMessage || _l('操作失败'), 2);
      })
      .finally(() => {
        pendingRef.current.delete(oAuthAppId);
        if (mountedRef.current) setState({ pendingIds: [...pendingRef.current] });
      });
  };

  const deleteApp = app => {
    if (app.sourceType === 2 || pendingRef.current.has(app.oAuthAppId)) return;
    modal.confirm({
      width: 480,
      title: _l('删除 %0 集成应用', app.name),
      content: _l('删除后，该集成将无法继续访问任何数据，请确认操作。'),
      okText: _l('删除'),
      okButtonProps: { danger: true },
      onOk: () => changeApp(app, true),
    });
  };

  return (
    <Flex className="orgManagementContent" vertical>
      {contextHolder}
      <AppDescription>
        {_l(
          '组织级 OAuth 应用用于第三方系统与 HAP 对接，支持组织账号登录和接口授权。管理员可自建应用，统一管理授权人员范围和接口权限。Compute 创建时会自动生成对应应用，重命名时同步名称，销毁时自动删除；此类应用管理员可配置权限范围，相关授权请在 Compute 内配置。',
        )}
      </AppDescription>
      <AppList
        type="organization"
        projectId={projectId}
        dataSource={dataSource}
        loading={loading}
        failed={failed}
        keyword={keyword}
        sourceType={sourceType}
        onSearch={onSearch}
        onSourceChange={onSourceChange}
        onRetry={reload}
        pendingIds={pendingIds}
        onCreate={() => setState({ currentApp: { id: 'new' } })}
        onEdit={app => setState({ currentApp: app })}
        onDelete={deleteApp}
        onStatusChange={(app, status) => changeApp(app, false, status)}
      />
      {currentApp && (
        <AppConfig
          Layout={DrawerLayout}
          key={currentApp.oAuthAppId || 'new'}
          entityType={2}
          projectId={projectId}
          app={currentApp}
          onSaved={values => (values ? updateApp(values) : reload())}
          onClose={() => setState({ currentApp: null })}
        />
      )}
    </Flex>
  );
}
