import React, { Component, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Route, BrowserRouter as Router, Switch } from 'react-router-dom';
import { withRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { LoadDiv } from 'ming-ui';
import homeAppApi from 'src/api/homeApp';
import UnNormal from 'worksheet/views/components/UnNormal';
import preall from 'src/common/entries/preall';
import { useWorkflowPushRecordModal } from 'src/pages/workflow/socket/useWorkflowPushRecordModal';
import {
  useImportErrorModal,
  useWorkflowResultModal,
} from 'src/pages/worksheet/components/socket/useWorksheetNoticeModals';
import store from 'src/redux/configureStore';
import { navigateTo } from 'src/router/navigation/navigateTo';
import socketInit from 'src/socket';
import { addSubPathOfRoute, getPathWithoutSubPath } from 'src/utils/platform/navigation/path';
import Chatbot from './index';

const ChatbotWrap = withRouter(props => {
  const { open: openWorkflowPushRecordModal, holder: workflowPushRecordHolder } = useWorkflowPushRecordModal();
  const { open: openImportErrorModal, holder: importErrorHolder } = useImportErrorModal();
  const { open: openWorkflowResultModal, holder: workflowResultHolder } = useWorkflowResultModal();
  const { match, history } = props;
  const { appId, chatbotId, conversationId } = match.params;
  const [state, setState] = useState(false);
  const [loading, setLoading] = useState(true);

  // 「新页面打开」是独立入口，不经过 src/router/layouts/MainLayout，需要自己初始化 socket。
  // 左侧会话列表靠 workflow_chatbot 推送在 AI 回复途中就插入新会话（见 ConversationList 的
  // CHATBOT_SOCKET_UPDATE_CONVERSATION 监听），缺了它新对话要等流式下发 conversationId 后才补拉出来。
  // 单独成一个只跑一次的 effect：socketInit 会注册一批全局监听，重复调用会让同一事件被广播多次。
  useEffect(() => {
    if (window.isPublicApp) return;
    return socketInit({ openWorkflowPushRecordModal, openImportErrorModal, openWorkflowResultModal });
  }, [openWorkflowPushRecordModal, openImportErrorModal, openWorkflowResultModal]);

  useEffect(() => {
    homeAppApi
      .getPageInfo({
        appId,
        id: chatbotId,
      })
      .then(data => {
        if (data.resultCode === 1) {
          setState(true);
        }

        setLoading(false);
      });
    window.reactRouterHistory = history;
  }, [appId, chatbotId, history]);

  let content;

  if (loading) {
    content = (
      <div className="h100 flexRow alignItemsCenter justifyContentCenter">
        <LoadDiv />
      </div>
    );
  } else if (!state) {
    content = <UnNormal type="sheet" resultCode={-10000} />;
  } else {
    content = (
      <Chatbot
        data={{ appId, chatbotId, conversationId }}
        isEmbed={true}
        navigateToConversation={(conversationId, isReplace = false) => {
          const pathname = getPathWithoutSubPath(location.pathname);
          const basePathName = pathname.startsWith('/embed/chatbot/s') ? '/embed/chatbot/s' : '/embed/chatbot';
          navigateTo(`${basePathName}/${appId}/${chatbotId}/${conversationId || ''}`, isReplace);
        }}
      />
    );
  }

  return (
    <Provider store={store}>
      {workflowPushRecordHolder}
      {importErrorHolder}
      {workflowResultHolder}
      {content}
    </Provider>
  );
});

class LandChatbot extends Component {
  constructor(props) {
    super(props);
  }
  render() {
    return (
      <Router>
        <Switch>
          <Route
            path={addSubPathOfRoute('/embed/chatbot/:appId/:chatbotId/:conversationId?')}
            component={ChatbotWrap}
          />
          <Route
            path={addSubPathOfRoute('/embed/chatbot/s/:appId/:chatbotId/:conversationId?')}
            component={ChatbotWrap}
          />
          <Route component={null} />
        </Switch>
      </Router>
    );
  }
}

const Comp = preall(LandChatbot);
const root = createRoot(document.getElementById('app'));

root.render(<Comp />);
