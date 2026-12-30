import React, { useEffect, useRef } from 'react';
import { useSetState } from 'react-use';
import openAuthorAjax from 'src/api/openAuthor';
import AppConfig from '../config';
import DrawerLayout from '../config/components/DrawerLayout';
import AppDescription from '../list/AppDescription.style';
import AppList from '../list/AppList';
import useOAuthApps from '../list/useOAuthApps';

export default function PlatformApps({ projectId, refreshRef }) {
  const { dataSource, keyword, loading, failed, onSearch, reload, updateApp } = useOAuthApps(projectId, 1, refreshRef);
  const [{ currentItem, pendingIds }, setState] = useSetState({ currentItem: {}, pendingIds: [] });
  const pendingRef = useRef(new Set());
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const changeStatus = (item, status) => {
    return editAppConfigs(
      { oAuthAppId: item.oAuthAppId, status, scopeType: item.scopeType, appIds: item.appIds },
      success => {
        if (success) {
          alert(status ? _l('已开启，允许用户授权使用') : _l('已停用，应用已无法操作用户数据'));
        } else {
          alert(status ? _l('开启失败') : _l('停用失败'), 2);
        }
      },
    );
  };

  // 保留平台的完整配置保存协议，按应用隔离在途状态，允许其他行独立操作。
  const editAppConfigs = (params, callback) => {
    const { oAuthAppId } = params;

    if (pendingRef.current.has(oAuthAppId)) {
      callback(false);
      return Promise.resolve(false);
    }

    pendingRef.current.add(oAuthAppId);
    setState({ pendingIds: [...pendingRef.current] });

    return openAuthorAjax
      .editAppConfigs({ projectId, ...params })
      .then(res => {
        if (!mountedRef.current) return;
        const success = res.resultCode === 1;
        if (success) updateApp(params);
        callback(success);
      })
      .catch(() => {
        if (mountedRef.current) callback(false);
      })
      .finally(() => {
        pendingRef.current.delete(oAuthAppId);
        if (mountedRef.current) setState({ pendingIds: [...pendingRef.current] });
      });
  };

  return (
    <div className="orgManagementContent flexColumn">
      <AppDescription>
        <div>{_l('1、 公共应用由平台统一提供并维护，适用于通用的第三方集成场景')}</div>
        <div>{_l('2、 管理员可配置公共应用是否在本组织启用，并设置可授权的成员及可访问的数据范围')}</div>
        <div>{_l('3、 启用后，符合条件的成员可将应用授权为以个人权限访问和操作其可见数据')}</div>
      </AppDescription>
      <AppList
        type="platform"
        projectId={projectId}
        loading={loading}
        failed={failed}
        keyword={keyword}
        onRetry={reload}
        pendingIds={pendingIds}
        dataSource={dataSource}
        onSearch={onSearch}
        onStatusChange={changeStatus}
        onConfigure={item => setState({ currentItem: item })}
      />
      {currentItem?.oAuthAppId && (
        <AppConfig
          Layout={DrawerLayout}
          key={currentItem.oAuthAppId}
          entityType={1}
          projectId={projectId}
          app={currentItem}
          onSaved={updateApp}
          onClose={() => setState({ currentItem: {} })}
        />
      )}
    </div>
  );
}
