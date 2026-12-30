import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SpinLoading } from 'antd-mobile';
import _ from 'lodash';
import styled, { createGlobalStyle } from 'styled-components';
import { Icon } from 'ming-ui';
import { PopupWrapper } from 'ming-ui/antd-mobile-components';
import homeAppApi from 'src/api/homeApp';
import processApi from 'src/pages/workflow/api/process';
import DocumentTitle from 'mobile/components/DocumentTitle';
import { createNavigationConfig } from 'mobile/Mingo/components/Header';
import WorkflowChatBot from 'src/components/Mingo/modules/WorkflowChatBot';
import ConversationList from 'src/components/Mingo/modules/WorkflowChatBot/ConversationList';
import { canEditApp } from 'src/utils/domain/permission/app';
import { getRequest } from 'src/utils/platform/browser/device';
import { emitter } from 'src/utils/platform/browser/dom';
import { compatibleMDJS } from 'src/utils/services/project';
import AppPermissions from '../components/AppPermissions';

const NAVIGATION_SESSION_ID = 'mobile-chatbot-navigation';

const AppChatbotBackground = createGlobalStyle`
  html:root,
  html:root body,
  html:root #app {
    background: var(--color-background-primary) !important;
  }
`;

const Wrap = styled.div`
  background: var(--color-background-primary);
  .header {
    justify-content: flex-end;
    padding: 8px 10px;

    .headerAction {
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-left: 16px;

      &:first-child {
        margin-left: 0;
      }

      .icon {
        font-size: 26px;
      }
    }
  }
`;

export const Chatbot = props => {
  const { match, isBottomNavigation = false } = props;
  const { page, openMode } = getRequest();
  const isAppTab = !!window.isMingDaoApp && openMode === 'tab';
  const showPageActions = !window.isMingDaoApp || isBottomNavigation || isAppTab;
  const { appId, groupId, chatbotId, conversationId } = match.params;
  const navigationHandlersRef = useRef({});
  const [chatbot, setChatbot] = useState({});
  const [chatbotConfig, setChatbotConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [historyVisible, setHistoryVisible] = useState(page === 'chatbotHistory');
  // 读取失败（已删除 / 无权访问）的会话 id：存 id 而不是布尔值，切到别的会话时判断自然失效
  const [unavailableConversationId, setUnavailableConversationId] = useState('');
  const conversationUnavailable = !!conversationId && unavailableConversationId === conversationId;
  const isCharge = canEditApp(_.get(window, 'appInfo.permissionType'), _.get(window, 'appInfo.isLock'));
  // 分享会话的可见范围要按应用所属组织提交，移动端没有 appPkg，从应用详情里取
  const projectId = _.get(window, 'appInfo.projectId');

  const navigateToConversation = useCallback(
    newConversationId => {
      const basePath = isBottomNavigation
        ? `/mobile/app/${appId}/${groupId}/${chatbotId}`
        : `/mobile/chatbot/${appId}/${groupId}/${chatbotId}`;

      window.mobileNavigateTo(`${basePath}/${newConversationId || ''}${isAppTab ? '?openMode=tab' : ''}`, true);
      setHistoryVisible(false);
    },
    [appId, chatbotId, groupId, isBottomNavigation, isAppTab],
  );

  const openHistory = useCallback(() => setHistoryVisible(true), []);
  const closeHistory = useCallback(() => setHistoryVisible(false), []);
  const startNewConversation = useCallback(() => {
    // AI 思考阶段会话 id 可能尚未同步到 URL，单纯跳转到空会话地址不会触发路由更新。
    // 主动通知对话区中断当前流并重置，确保「新对话」立即生效。
    emitter.emit('CHATBOT_NEW_CONVERSATION', { chatbotId });
    navigateToConversation('');
  }, [chatbotId, navigateToConversation]);

  useEffect(() => {
    navigationHandlersRef.current = { historyVisible, openHistory, closeHistory, startNewConversation };
  }, [historyVisible, openHistory, closeHistory, startNewConversation]);

  useEffect(() => {
    if (showPageActions || loading) return;

    compatibleMDJS('takeOverNavigationBarItems', {
      sessionId: NAVIGATION_SESSION_ID,
      ...createNavigationConfig(),
      onAction: event => {
        const handlers = navigationHandlersRef.current;

        if (event.slot === 'back') {
          if (handlers.historyVisible) {
            handlers.closeHistory();
            return;
          }

          compatibleMDJS('back', {});
          return;
        }

        if (event.slot === 'right' && event.action === 'tap') {
          if (event.index === 0) handlers.startNewConversation();
          if (event.index === 1) handlers.openHistory();
        }
      },
    });

    return () => {
      compatibleMDJS('handOverNavigationBarItems', { sessionId: NAVIGATION_SESSION_ID });
    };
  }, [showPageActions, loading]);

  useEffect(() => {
    Promise.all([
      homeAppApi.getItemDetailByAppId({
        appId,
        itemIds: [chatbotId],
      }),
      processApi.getChatbotConfig({ chatbotId }),
    ]).then(data => {
      const [appItme, config] = data;
      setChatbot(appItme[0]);
      setChatbotConfig(config);
      setLoading(false);
    });
  }, [appId, chatbotId]);

  if (loading) {
    return (
      <div className="flexRow justifyContentCenter alignItemsCenter w100 h100">
        <SpinLoading color="primary" />
      </div>
    );
  }

  if (_.isEmpty(chatbot)) {
    return (
      <div className="flexRow justifyContentCenter alignItemsCenter Font18 textTertiary w100 h100">
        {_l('对话机器人不存在或者被删除')}
      </div>
    );
  }

  return (
    <Wrap className="w100 h100 flexColumn minHeight0">
      {window.isMingDaoApp && <AppChatbotBackground />}
      {chatbot.workSheetName && <DocumentTitle title={chatbot.workSheetName} />}
      {showPageActions && (
        <div className="flexRow alignItemsCenter header">
          <div className="headerAction" onClick={openHistory}>
            <Icon icon="access_time" className="textTertiary" />
          </div>
          <div className="headerAction" onClick={startNewConversation}>
            <Icon icon="newchat" className="colorPrimary" />
          </div>
        </div>
      )}
      <div className="flex flexColumn minHeight0">
        {conversationUnavailable ? (
          // 会话读不出来时不渲染聊天区：既不给一个「像新对话」的空会话，也不留下能继续提问的输入框
          <div className="flexRow justifyContentCenter alignItemsCenter Font17 textTertiary w100 h100">
            {_l('会话不存在或已被删除')}
          </div>
        ) : (
          <WorkflowChatBot
            isMobile
            maxWidth={800}
            appId={appId}
            projectId={projectId}
            isCharge={isCharge}
            chatbotId={chatbotId}
            conversationId={conversationId}
            chatbotConfig={chatbotConfig}
            onGenerateConversation={navigateToConversation}
            onConversationUnavailable={(unavailableId = '') => setUnavailableConversationId(unavailableId)}
          />
        )}
      </div>
      {historyVisible && (
        <PopupWrapper
          visible
          title={_l('历史记录')}
          headerType="withIcon"
          headerTitleAlign="left"
          bodyClassName="heightPopupBody40"
          onClose={closeHistory}
        >
          <ConversationList
            isMobile
            isDark={false}
            allowShareChat={chatbotConfig.allowShare}
            chatbotId={chatbotId}
            currentConversationId={conversationId}
            appId={appId}
            projectId={projectId}
            onSelect={navigateToConversation}
          />
        </PopupWrapper>
      )}
    </Wrap>
  );
};

export default AppPermissions(Chatbot);
