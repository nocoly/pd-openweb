import * as actions from 'src/pages/chat/redux/actions';
import store from 'src/redux/configureStore';
import { CHAT_EVENT } from 'src/utils/domain/chat/events';
import { emitter } from 'src/utils/platform/browser/dom';

const openChatSession = ({ id, type } = {}) => {
  if (!id) return;

  if (type === 1) {
    store.dispatch(actions.addUserSession(id));
  } else if (type === 2) {
    store.dispatch(actions.addGroupSession(id));
  }
};

const openBackgroundJobs = () => {
  // 通知中的“查看”始终打开后台作业，并关闭其他互斥的工具栏面板。
  store.dispatch(
    actions.setToolbarConfig({
      organizationDrawerVisible: false,
      mingoVisible: false,
      sessionListVisible: false,
      favoriteVisible: false,
      userDrawerVisible: false,
      settingDrawerVisible: false,
      backendJobsVisible: true,
    }),
  );
  localStorage.removeItem('toolBarOpenType');
};

export const registerChatEvents = () => {
  emitter.on(CHAT_EVENT.OPEN_SESSION, openChatSession);
  emitter.on(CHAT_EVENT.OPEN_BACKGROUND_JOBS, openBackgroundJobs);

  return () => {
    emitter.off(CHAT_EVENT.OPEN_SESSION, openChatSession);
    emitter.off(CHAT_EVENT.OPEN_BACKGROUND_JOBS, openBackgroundJobs);
  };
};
