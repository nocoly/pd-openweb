import React, { Fragment, useEffect, useState } from 'react';
import { subscribeExecutionRefresh } from './executionObjectRefresh';

// 只刷新当前应用项，Mingo 会话和应用导航不重新挂载。
export default function ExecutionRefresh({ appId, objectId, children }) {
  const [revision, setRevision] = useState(0);
  useEffect(
    () => subscribeExecutionRefresh({ appId, objectId }, () => setRevision(value => value + 1)),
    [appId, objectId],
  );
  return <Fragment key={`${objectId}:${revision}`}>{children}</Fragment>;
}
