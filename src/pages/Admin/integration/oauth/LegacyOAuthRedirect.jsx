import React from 'react';
import { Redirect } from 'react-router-dom';
import { addSubPathOfRoute } from 'src/utils/platform/navigation/path';

// 使用替换跳转保留历史链接的页签、查询参数和锚点，避免后退时再次进入旧路径。
export default function LegacyOAuthRedirect({ match, location }) {
  const { projectId } = match.params;
  const type = match.params.type === 'public' ? 'platform' : match.params.type;

  return (
    <Redirect
      to={{
        pathname: addSubPathOfRoute(`/admin/oauth/${projectId}${type ? `/${type}` : ''}`),
        search: location.search,
        hash: location.hash,
      }}
    />
  );
}
