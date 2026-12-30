import React, { useEffect, useState } from 'react';
import DocumentTitle from 'react-document-title';
import openAuthorAjax from 'src/api/openAuthor';
import AppConfig from '../config';
import ConfigError from '../config/components/ConfigError';
import LandingLayout from './Layout';

function PageContent({ projectId, oAuthAppId, onClose }) {
  const [status, setStatus] = useState('loading');
  const [revision, setRevision] = useState(0);

  // 先检查组织集成开关，管理权限由应用详情接口校验。
  useEffect(() => {
    let active = true;
    const request = openAuthorAjax.getSetting({ projectId });

    request
      .then(({ enabled }) => {
        if (active) setStatus(enabled ? 'ready' : 'disabled');
      })
      .catch(() => {
        if (active) setStatus('failed');
      });

    return () => {
      active = false;
      request.abort?.();
    };
  }, [projectId, revision]);

  if (status === 'ready') {
    return (
      <AppConfig
        projectId={projectId}
        app={{ oAuthAppId, sourceType: 2 }}
        entityType={2}
        computeOnly
        Layout={LandingLayout}
        onClose={onClose}
      />
    );
  }

  return (
    <LandingLayout onClose={onClose} loading={status === 'loading'}>
      <ConfigError
        status={status}
        onRetry={() => {
          setStatus('loading');
          setRevision(value => value + 1);
        }}
      />
    </LandingLayout>
  );
}

export default function OAuthConfigPage({ match, history }) {
  const { projectId, oAuthAppId } = match.params;
  return (
    <DocumentTitle title={_l('OAuth 配置')}>
      <PageContent
        key={`${projectId}:${oAuthAppId}`}
        projectId={projectId}
        oAuthAppId={oAuthAppId}
        onClose={() => {
          const host =
            window.parent !== window ? window.parent : window.opener && !window.opener.closed && window.opener;

          if (host) {
            try {
              // 关闭消息仅发送到系统配置的 Compute 地址，不接受页面参数指定接收方。
              host.postMessage({ type: 'oauth-config:close' }, new URL(md.global.Config.ComputeWebUrl).origin);
            } catch {
              alert(_l('无法返回，请联系管理员检查 Compute 地址配置'), 2);
            }
          } else if (window.history.length > 1) {
            history.goBack();
          }
        }}
      />
    </DocumentTitle>
  );
}
