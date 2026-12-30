import sessionNewMsgAudio from 'src/pages/chat/lib/mp3player/sessionNewMsgAudio.html';
import systemNewMsgAudio from 'src/pages/chat/lib/mp3player/systemNewMsgAudio.html';
import { navigateToLogin } from 'src/router/navigation/navigateTo';
import { getPssId } from 'src/utils/platform/auth/pssId';
import * as actions from '../redux/actions';
import { removeFlashTitle } from './index';

export const socketInitEvent = function () {
  $(sessionNewMsgAudio).appendTo('html > body');
  $(systemNewMsgAudio).appendTo('html > body');

  const cleanupSocketState = stateInit.call(this);

  userInit.call(this);

  groupInit.call(this);

  notifyInit.call(this);

  sync.call(this);

  IM.socket.on('logout message', ({ sessionId }) => {
    if ((getPssId() || '') === sessionId) {
      setTimeout(() => {
        if (!window.currentLeave) {
          navigateToLogin({ needSecondCheck: true });
        }
      }, 200);
    }
  });

  return cleanupSocketState;
};

export const groupInit = function () {
  // 创建群组
  IM.socket.on('new group', message => {
    this.props.dispatch(actions.newGroup(message));
  });

  // 新的群组信息
  IM.socket.on('new group message', message => {
    this.props.dispatch(actions.newGroupMessage(message));
  });

  // 群组收到 @ 消息
  IM.socket.on('group shake', message => {
    this.props.dispatch(actions.groupShake(message));
  });

  // 添加群组成员
  IM.socket.on('group member added', data => {
    const { id, users } = data;
    this.props.dispatch(actions.updateMember(id, users.length));
  });

  // 群组成员被移除
  IM.socket.on('group member removed', data => {
    const { id } = data;
    this.props.dispatch(actions.updateMember(id, -1));
  });

  // 自己被移除出群组 或者是关闭群组 解散群组
  IM.socket.on('removed from group', data => {
    this.props.dispatch(actions.removedFromGroup(data));
  });

  // 仅允许群主及管理员邀请新成员
  IM.socket.on('can add member', data => {
    const { gid, can } = data;
    this.props.dispatch(actions.updateForbIdInvite(gid, !can));
  });

  // 群组添加管理
  IM.socket.on('group admin added', data => {
    const { gid, addAid } = data;
    const { accountId } = md.global.Account;

    if (accountId === addAid) {
      this.props.dispatch(actions.updateAdmin(gid, true));
    }
  });

  // 群组移除管理
  IM.socket.on('group admin removed', data => {
    const { gid, removedAid } = data;
    const { accountId } = md.global.Account;

    if (accountId === removedAid) {
      this.props.dispatch(actions.updateAdmin(gid, false));
    }
  });

  // 收到群组撤回的消息
  IM.socket.on('new withdraw groupmessage', message => {
    this.props.dispatch(actions.newWithdrawGroupMessage(message));
  });

  // 同步设置群组消息免打扰
  IM.socket.on('set group notice', message => {
    const { isPush, gid } = message;
    this.props.dispatch(actions.updateGroupPushNotice(gid, isPush));
    isPush ? alert(_l('已关闭消息免打扰')) : alert(_l('已开启消息免打扰'));
  });
};

export const userInit = function () {
  // 新的个人信息
  IM.socket.on('new message', message => {
    this.props.dispatch(actions.newUserMessage(message));
  });

  // 个人收到抖动消息
  IM.socket.on('shake shake', message => {
    this.props.dispatch(actions.userShake(message));
  });

  // 收到个人撤回消息
  IM.socket.on('new withdraw usermessage', message => {
    const id = md.global.Account.accountId === message.from ? message.to : message.from;
    this.props.dispatch(actions.updateWithdrawMessage(id, message));
    this.props.dispatch(
      actions.updateSessionList({
        id,
        addMsg: message.msg.con,
      }),
    );
  });
};

export const notifyInit = function () {
  // 新的系统消息
  IM.socket.on('new notify', message => {
    this.props.dispatch(actions.newNotifyMessage(message));
  });
};

export const stateInit = function () {
  const socket = IM.socket;
  const manager = socket.io;
  const reconnectDelayTime = 10000;
  let needsRefresh = false;
  let reconnectTime = null;

  const updateDisconnectedState = () => {
    // 鉴权拒绝或服务端主动断开时 active 为 false，不会自动重试。
    this.props.dispatch(actions.setSocketState(socket.active && navigator.onLine ? 1 : 2));
  };

  const handleOnline = () => {
    if (!socket.connected) {
      socket.connect();
      updateDisconnectedState();
    }
  };

  const handleConnectError = () => {
    needsRefresh = true;
    updateDisconnectedState();
  };

  const handleDisconnect = () => {
    needsRefresh = true;
    updateDisconnectedState();
    clearTimeout(reconnectTime);
    reconnectTime = setTimeout(() => removeFlashTitle('', []), reconnectDelayTime);
  };

  const handleReconnectAttempt = () => {
    needsRefresh = true;
    updateDisconnectedState();

    if (window.localStorage.getItem('websocket') === 'polling') {
      manager.opts.transports = ['polling'];
    }
  };

  const handleReconnectFailed = () => {
    this.props.dispatch(actions.setSocketState(2));
  };

  const handleConnect = () => {
    clearTimeout(reconnectTime);
    this.props.dispatch(actions.setSocketState(0));

    if (needsRefresh) {
      needsRefresh = false;
      this.props.dispatch(actions.refresh());
    }
  };

  window.addEventListener('online', handleOnline);
  socket.on('connect_error', handleConnectError);
  socket.on('disconnect', handleDisconnect);
  // 4.x 的重连事件属于 Manager；业务恢复须等待 Socket 完成鉴权。
  manager.on('reconnect_attempt', handleReconnectAttempt);
  manager.on('reconnect_failed', handleReconnectFailed);
  socket.on('connect', handleConnect);

  if (socket.connected) {
    this.props.dispatch(actions.setSocketState(0));
  } else {
    updateDisconnectedState();
  }

  return () => {
    clearTimeout(reconnectTime);
    window.removeEventListener('online', handleOnline);
    socket.off('connect_error', handleConnectError);
    socket.off('disconnect', handleDisconnect);
    socket.off('connect', handleConnect);
    manager.off('reconnect_attempt', handleReconnectAttempt);
    manager.off('reconnect_failed', handleReconnectFailed);
  };
};

export const sync = function () {
  // 清除单个会话 其他页面接收到推送
  IM.socket.on('session removed', message => {
    this.props.dispatch(actions.sessionRemoved(message));
  });

  // 清除会话（个人和群组）的未读消息计数
  IM.socket.on('clear unread', message => {
    this.props.dispatch(actions.clearUnread(message));
  });

  // 清除 inbox 的未读计数
  IM.socket.on('clear notification', message => {
    this.props.dispatch(actions.clearNotification(message));
  });

  // 操作状态更改时，在Chat上操作
  IM.socket.on('operate', status => {
    // 独立聊天页不跟随其他页面打开、切换或关闭会话。
    if (/\/windowChat\/?$/.test(location.pathname)) {
      return;
    }

    this.props.dispatch(actions.operate(status));
  });

  IM.socket.on('new sticky on top', status => {
    this.props.dispatch(actions.setTop(status));
  });

  IM.socket.on('clear all unread', () => {
    this.props.dispatch(actions.clearAllUnread());
  });

  IM.socket.on('new silence message', status => {
    const { isSilent } = status;
    this.props.dispatch(actions.setSlience(status));
    isSilent ? alert(_l('已开启消息免打扰')) : alert(_l('已关闭消息免打扰'));
  });
};
