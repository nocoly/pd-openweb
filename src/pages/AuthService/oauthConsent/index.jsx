import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import DocumentTitle from 'react-document-title';
import _ from 'lodash';
import { LoadDiv } from 'ming-ui';
import userAuthorization from 'src/api/userAuthorization';
import preall from 'src/common/entries/preall';
import { getRequest } from 'src/utils/platform/browser/device';
import Consent from './Consent';
import { ACTION_RESULT, getAuthorizationError } from './constants';
import Result from './Result';
import { ResultWrap } from './style';

function OAuthConsentPage() {
  const [{ client_id: clientId, redirect_uri: redirectUri, scope, state, response_type: responseType }] = useState(
    () => getRequest() || {},
  );
  const invalidRequest = !clientId || clientId === 'error' || !redirectUri;
  const [status, setStatus] = useState(invalidRequest ? 'invalid' : 'querying');
  const [appInfo, setAppInfo] = useState(null);
  const mounted = useRef(false);
  const submitting = useRef(false);
  const userName = _.get(md, 'global.Account.fullname') || _l('当前用户');

  // 同步加锁，拦截 React 更新前的连续触发；所有响应都经过同一个收尾路径。
  const authorize = useCallback(
    async ({ automatic = false } = {}) => {
      if (submitting.current || !mounted.current) return;
      submitting.current = true;
      if (!automatic) setStatus('authorizing');
      try {
        const res = await userAuthorization.addUserAuthorization(
          { clientId, redirectUri, scope, state, responseType },
          { silent: true },
        );
        if (!mounted.current) return;
        if (res && [ACTION_RESULT.Success, ACTION_RESULT.ClientAlreadyAuthorized].includes(res.actionResult)) {
          if (!automatic) setStatus('success');
          const targetUri = res.redirectUri || redirectUri;
          if (targetUri) window.location.href = targetUri;
        } else {
          setStatus(getAuthorizationError(res?.actionResult));
        }
      } catch {
        if (mounted.current) setStatus('failure');
      } finally {
        submitting.current = false;
      }
    },
    [clientId, redirectUri, scope, state, responseType],
  );

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;

    if (!invalidRequest) {
      userAuthorization
        .getUserAuthorizationInfo(
          { clientId, redirectUri, scope, state, responseType, supportsAutoAuthorize: true },
          { silent: true },
        )
        .then(res => {
          if (cancelled) return;
          // 身份只取自接口；没有名称时不为结果页补造应用信息。
          setAppInfo(res || null);
          // 预检查可能已完成授权，优先消费正式结果，避免再次申请授权码。
          const authorizationResult = res?.authorizationResult;

          if (authorizationResult) {
            if (res.autoAuthorized === true && authorizationResult.redirectUri) {
              window.location.href = authorizationResult.redirectUri;
            } else {
              setStatus(getAuthorizationError(authorizationResult.actionResult));
            }

            return;
          }

          if (res?.actionResult === ACTION_RESULT.ClientAlreadyAuthorized) {
            return authorize({ automatic: true });
          }

          if ([ACTION_RESULT.Success, ACTION_RESULT.ClientScopeChanged].includes(res?.actionResult)) {
            setStatus('consent');
          } else {
            setStatus(getAuthorizationError(res?.actionResult));
          }
        })
        .catch(() => {
          if (!cancelled) setStatus('failure');
        });
    }

    return () => {
      cancelled = true;
      mounted.current = false;
    };
  }, [clientId, redirectUri, scope, state, responseType, invalidRequest, authorize]);

  const onCancel = () => {
    if (submitting.current) return;
    setStatus('cancelled');
    try {
      window.close();
    } catch {
      // 普通浏览器标签页可能不允许关窗，保留取消结果供用户确认。
    }
  };

  const appName = status === 'invalid' ? '' : appInfo?.name || '';
  return (
    <>
      <DocumentTitle
        title={
          appName
            ? window.platformENV.isHap
              ? _l('%0 请求授权 - 明道云', appName)
              : _l('%0 请求授权', appName)
            : _l('应用授权')
        }
      />
      {status === 'querying' ? (
        <ResultWrap align="center" justify="center" aria-label={_l('正在加载应用信息')}>
          <LoadDiv size="big" />
        </ResultWrap>
      ) : status === 'consent' ? (
        <Consent
          appName={appName}
          appLogo={appInfo?.iconUrl || ''}
          scopes={appInfo?.scopes}
          userName={userName}
          onAuthorize={() => authorize()}
          onCancel={onCancel}
        />
      ) : (
        <Result status={status} appInfo={appInfo} />
      )}
    </>
  );
}

const WrappedComp = preall(OAuthConsentPage, { allowNotLogin: false });
const root = createRoot(document.querySelector('#app'));
root.render(<WrappedComp />);
