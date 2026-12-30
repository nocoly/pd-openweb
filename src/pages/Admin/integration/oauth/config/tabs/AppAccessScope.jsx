import React, { useState } from 'react';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Button, Flex, Radio } from 'ming-ui/antd-components';
import { useDialogSelectApp } from 'ming-ui/functions/dialogSelectApp';
import AuthAppList from 'src/pages/Admin/components/AuthAppList';
import { ScopeContent } from '../components/ConfigLayout';

// 组织和平台共用范围编辑，保存由各自调用方处理。
export default function AppAccessScope({
  projectId,
  app,
  appListApi = 'getAppsForProject',
  saving = false,
  onSave,
  onHasChangesChange,
}) {
  const [scopeType, setScopeType] = useState(app.scopeType);
  const [appIds, setAppIds] = useState(() => _.uniq(app.appIds));
  const [apps, setApps] = useState(app.apps);
  const hasChanges = scopeType !== app.scopeType || _.xor(appIds, app.appIds).length > 0;
  const { open: openSelectApp, holder } = useDialogSelectApp();

  // 名单以完整 ID 集合为准，展示详情缺失或切换全部范围都不能隐式移除条目。
  const change = (nextType, nextIds, nextApps = apps) => {
    if (saving) return;
    setScopeType(nextType);
    setAppIds(nextIds);
    setApps(nextApps);
    onHasChangesChange(nextType !== app.scopeType || _.xor(nextIds, app.appIds).length > 0, {
      scopeType: nextType,
      appIds: nextIds,
      apps: nextApps,
    });
  };

  return (
    <ScopeContent gap={16}>
      {holder}
      <Flex vertical gap={12} className="flex minHeight0">
        <div className="Font16 Bold">{_l('允许访问的应用')}</div>
        <Flex align="center" justify="space-between" gap={8} className="scopeToolbar">
          <Radio.Group
            disabled={saving}
            options={[
              { value: 1, label: _l('全部应用') },
              { value: 2, label: _l('指定应用') },
            ]}
            value={scopeType}
            onChange={event => change(event.target.value, appIds)}
          />
          {scopeType === 2 && (
            <Button
              type="link"
              disabled={saving || !appListApi}
              className="scopeAction"
              icon={<Icon icon="add" />}
              onClick={() =>
                openSelectApp({
                  projectId,
                  ajaxFun: appListApi,
                  ...(appListApi === 'getMyApp' && {
                    ajaxParam: { projectId },
                    filterFun: app => {
                      // 将本人应用字段映射为选择器使用的格式。
                      const { id, name, createTime, owner } = app;
                      Object.assign(app, { appId: id, appName: name, ctime: createTime, createAccountInfo: owner });
                      return true;
                    },
                  }),
                  useProjectDateFormat: true,
                  title: _l('添加应用'),
                  onOk: selectedApps => {
                    if (saving) return;
                    change(
                      scopeType,
                      _.uniq(appIds.concat(selectedApps.map(item => item.appId))),
                      _.uniqBy(
                        apps.concat(selectedApps.map(({ iconUrl, ...item }) => ({ ...item, icon: iconUrl }))),
                        'appId',
                      ),
                    );
                  },
                })
              }
            >
              {_l('添加应用')}
            </Button>
          )}
        </Flex>
        {scopeType === 2 && (
          <AuthAppList
            projectId={projectId}
            className="scopeList"
            authApps={appIds.map(id => {
              const app = apps.find(item => item.appId === id);
              return app ? { ...app, iconUrl: app.icon } : { appId: id, appName: id };
            })}
            onRemove={id =>
              change(
                scopeType,
                appIds.filter(item => item !== id),
              )
            }
          />
        )}
      </Flex>
      <Flex className="configActions">
        <Button
          type="primary"
          loading={saving}
          disabled={!hasChanges}
          onClick={() => !saving && hasChanges && onSave({ scopeType, appIds, apps })}
        >
          {saving ? _l('保存中...') : _l('保存')}
        </Button>
      </Flex>
    </ScopeContent>
  );
}
