import React, { Fragment, useEffect, useState } from 'react';
import { subscribeDeliveryRefresh } from '../ui/embed/deliveryRefresh';

export { DELIVERY_OPEN_EVENT } from '../ui/embed/deliveryRefresh';
export { EXECUTION_REFRESH_EVENT } from './executionObjectRefresh';

// 只重挂对应的设置内容，页面外的 Mingo 会话、导航和其他设置保持原状态。
export default function DeliveryRefresh({ appId, roleScope, worksheetId, settingType, children }) {
  const [revision, setRevision] = useState(0);
  useEffect(
    () =>
      subscribeDeliveryRefresh({ appId, roleScope, worksheetId, settingType }, () => setRevision(value => value + 1)),
    [appId, roleScope, worksheetId, settingType],
  );
  return <Fragment key={revision}>{children}</Fragment>;
}
