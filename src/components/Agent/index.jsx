import React from 'react';
import { AgentBusProvider } from './agentBus';
import ChatPanel from './ChatPanel';

// scene：场景（见 scenes/index.js，必填）；runtime：本次实例参数（会话 id、组织、回调等），与场景配置合并
export default function Agent({ scene, runtime, isSingleMingoPlan = false, children }) {
  return (
    <AgentBusProvider>
      {children}
      <ChatPanel scene={scene} runtime={runtime} isSingleMingoPlan={isSingleMingoPlan} />
    </AgentBusProvider>
  );
}
