import React, { useCallback, useEffect, useRef } from 'react';
import { useSetState } from 'react-use';
import { Icon, LoadDiv } from 'ming-ui';
import { Button, Dropdown, Flex, Input } from 'ming-ui/antd-components';
import { useVerifyPasswordConfirm } from 'ming-ui/components/VerifyPasswordConfirm';
import openAuthorAjax from 'src/api/openAuthor';
import ScopeDrawer from 'src/pages/Admin/integration/oauth/config/ScopeDrawer';
import { getCurrentProjectId } from 'src/pages/globalSearch/utils';
import { formatProjectDate } from 'src/utils/services/projectDate';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import './index.less';

const getPrompt = record => {
  return record.oAuthAppStatus === 0 ? _l('集成应用已被停用') : record.scopeChanged ? _l('权限已变更，请重新授权') : '';
};

const AuthorizedAppCard = props => {
  const { record, setState, onTerminate, terminating } = props;
  const prompt = getPrompt(record);

  return (
    <div className="authorizedAppCard">
      <div className="authorizedAppIconWrap">
        {record.iconUrl ? (
          <img src={record.iconUrl} alt={record.name} className="appIcon" />
        ) : (
          <Icon icon="widgets" className="appIconFallback" />
        )}
      </div>
      <div className="authorizedAppInfo">
        <div className="authorizedAppName ellipsis">{record.name}</div>
        <div className="authorizedAppDesc ellipsis">{record.desc}</div>
        <div className="authorizedAppTime">
          {_l('%0 授权', formatProjectDate(record.grantedTime, getCurrentProjectId(), { timeFormat: 'HH:mm:ss' }))}
        </div>
        {!!prompt && <div className="authorizedAppError">{prompt}</div>}
      </div>
      <Dropdown
        trigger={['click']}
        placement="bottomRight"
        menu={{
          className: 'authorizedAppActionMenu',
          items: [
            {
              key: 'scope',
              label: _l('查看权限'),
              onClick: () => setState({ currentItem: record }),
            },
            {
              key: 'terminate',
              label: _l('终止授权'),
              className: 'Red',
              disabled: terminating,
              onClick: () => onTerminate(record),
            },
          ],
        }}
      >
        <Icon icon="more_horiz" className="authorizedAppActionIcon" onClick={e => e.stopPropagation()} />
      </Dropdown>
    </div>
  );
};

export default function AuthorizedApp() {
  const { open: openVerifyPasswordConfirm, holder: verifyPasswordHolder } = useVerifyPasswordConfirm();
  const [{ searchValue, appList, loading, failed, terminatingIds, currentItem }, setState] = useSetState({
    searchValue: '',
    appList: [],
    loading: true,
    failed: false,
    terminatingIds: [],
    currentItem: {},
  });

  const promiseRef = useRef(null);
  const mountedRef = useRef(false);
  const terminatingRef = useRef(new Set());

  // 获取数据
  const getDataSource = useCallback(() => {
    if (promiseRef.current && promiseRef.current.abort) {
      promiseRef.current.abort();
    }

    setState({ loading: true, failed: false });

    const request = openAuthorAjax.userGrantedList({});
    promiseRef.current = request;

    request
      .then(res => {
        if (mountedRef.current && promiseRef.current === request) setState({ appList: res, loading: false });
      })
      .catch(() => {
        if (mountedRef.current && promiseRef.current === request) setState({ loading: false, failed: true });
      });
  }, [setState]);

  // 验证用户密码成功后终止授权
  const handleTerminationAuth = record => {
    if (terminatingRef.current.has(record.id)) return;

    let submitted = false;
    openVerifyPasswordConfirm({
      title: <div className="textError">{_l('终止授权')}</div>,
      description: _l('终止授权后，该集成将无法继续访问你的任何数据。需要验证身份，请确认操作。'),
      isRequired: true,
      checkNeedAuth: false,
      ignoreAlert: false,
      customActionName: 'checkAccount',
      onOk: () => {
        if (submitted || !mountedRef.current || terminatingRef.current.has(record.id)) return;
        submitted = true;
        terminatingRef.current.add(record.id);
        setState(prev => ({ terminatingIds: prev.terminatingIds.concat(record.id) }));

        return openAuthorAjax
          .closeUserGranted({ id: record.id })
          .then(res => {
            if (!mountedRef.current) return;
            if (res) {
              alert(_l('授权已终止，该应用将无法继续访问数据'));
              setState(prev => ({ appList: prev.appList.filter(item => item.id !== record.id) }));
            } else {
              alert(_l('终止授权失败'), 2);
            }
          })
          .catch(_requestError => {
            if (mountedRef.current) alertIfNotUnauthorized(_requestError, _l('终止授权失败'), 2);
          })
          .finally(() => {
            terminatingRef.current.delete(record.id);
            if (mountedRef.current) {
              setState(prev => ({ terminatingIds: prev.terminatingIds.filter(id => id !== record.id) }));
            }
          });
      },
    });
  };

  useEffect(() => {
    mountedRef.current = true;
    const timer = setTimeout(getDataSource, 0);

    return () => {
      mountedRef.current = false;
      clearTimeout(timer);
      const request = promiseRef.current;
      promiseRef.current = null;
      request?.abort?.();
    };
  }, [getDataSource]);

  const authorizedApps = appList.filter(item => item.name.toLowerCase().includes(searchValue.trim().toLowerCase()));

  return (
    <div className="authorizedAppContainer">
      {verifyPasswordHolder}
      <div className="description">
        {_l('以下应用已获得访问你数据的授权，可随时查看或撤销授权，已终止的应用无法继续访问数据。')}
      </div>
      <Input
        allowClear
        className="authorizedAppSearch"
        prefix={<Icon icon="search" className="textSecondary Font16" />}
        value={searchValue}
        placeholder={_l('应用名称')}
        onChange={event => setState({ searchValue: event.target.value })}
      />

      <div className="authorizedAppCardList">
        {loading ? (
          <div className="authorizedAppLoading">
            <LoadDiv />
          </div>
        ) : failed ? (
          <Flex className="authorizedAppEmpty" vertical gap={12}>
            <span>{_l('授权列表加载失败')}</span>
            <Button onClick={getDataSource}>{_l('重试')}</Button>
          </Flex>
        ) : authorizedApps.length ? (
          authorizedApps.map(record => (
            <AuthorizedAppCard
              key={record.id || record.oAuthAppId}
              record={record}
              setState={setState}
              onTerminate={handleTerminationAuth}
              terminating={terminatingIds.includes(record.id)}
            />
          ))
        ) : (
          <div className="authorizedAppEmpty">
            {searchValue.trim() ? _l('没有找到匹配的应用') : _l('暂无已授权 OAuth 应用')}
          </div>
        )}
      </div>

      {currentItem?.oAuthAppId && (
        <ScopeDrawer
          isPersonalAuthorized={true}
          oAuthAppId={currentItem.oAuthAppId}
          scopeCodes={currentItem.scopeCodes}
          onClose={() => setState({ currentItem: {} })}
        />
      )}
    </div>
  );
}
