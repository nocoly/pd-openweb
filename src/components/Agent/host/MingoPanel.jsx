// 宿主挂载的会话面板：渲染 useMingoSession 取得的会话（与宿主共用同一会话）。
// 面板按需加载，只用宿主会话能力（角标、退出登录等）的页面不会打进整套对话界面。
import React, { lazy, Suspense } from 'react';
import PropTypes from 'prop-types';
import { LoadDiv } from 'ming-ui';

const Agent = lazy(() => import('../index'));

export default function MingoPanel({ session, isSingleMingoPlan = false, children }) {
  return (
    <Suspense fallback={<LoadDiv className="mTop10" />}>
      <Agent scene={session.scene} runtime={session.runtime} isSingleMingoPlan={isSingleMingoPlan}>
        {children}
      </Agent>
    </Suspense>
  );
}

MingoPanel.propTypes = {
  session: PropTypes.shape({ scene: PropTypes.string, runtime: PropTypes.object }).isRequired,
  isSingleMingoPlan: PropTypes.bool,
  children: PropTypes.node,
};
